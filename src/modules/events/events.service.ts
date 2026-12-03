/**
 * Dịch vụ phát và lọc sự kiện nghiệp vụ theo vai trò/địa điểm qua SSE.
 *
 * Chỉ phát sau khi transaction đã commit thành công để client nhận thông báo
 * và tải lại danh sách sẽ thấy ngay dữ liệu mới nhất.
 */

import { Injectable, MessageEvent, OnModuleDestroy } from '@nestjs/common';
import { Observable, Subject, filter, interval, map, merge } from 'rxjs';
import { Role } from '../../common/enums/role.enum';
import { AuthUser } from '../../decorators/current-user.decorator';
import { DomainEvent } from './events.types';

const HEARTBEAT_INTERVAL_MS = 25_000;

@Injectable()
export class EventsService implements OnModuleDestroy {
  private readonly events$ = new Subject<DomainEvent>();

  emit(event: Omit<DomainEvent, 'timestamp'>) {
    this.events$.next({
      ...event,
      timestamp: new Date().toISOString(),
    });
  }

  streamFor(user: AuthUser): Observable<MessageEvent> {
    const domainStream$ = this.events$.pipe(
      filter((event) => this.canReceive(event, user)),
      map(
        (event): MessageEvent => ({
          type: 'domain-event',
          data: event,
        }),
      ),
    );

    const heartbeat$ = interval(HEARTBEAT_INTERVAL_MS).pipe(
      map(
        (): MessageEvent => ({
          type: 'heartbeat',
          data: { timestamp: new Date().toISOString() },
        }),
      ),
    );

    return merge(domainStream$, heartbeat$);
  }

  onModuleDestroy() {
    this.events$.complete();
  }

  private canReceive(event: DomainEvent, user: AuthUser): boolean {
    if (user.role === Role.ADMIN || user.role === Role.WAREHOUSE_MANAGER) {
      return true;
    }

    if (user.role === Role.STORE_MANAGER) {
      if (!user.locationId || event.module === 'stock-imports') {
        return false;
      }
      return event.storeId === user.locationId;
    }

    if (user.role === Role.STORE_STAFF) {
      return (
        Boolean(user.locationId) &&
        event.module === 'sales' &&
        event.storeId === user.locationId
      );
    }

    return false;
  }
}

