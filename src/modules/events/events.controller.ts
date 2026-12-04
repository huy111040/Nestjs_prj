/**
 * Endpoint SSE phát sự kiện cập nhật chứng từ theo thời gian thực cho giao diện.
 */

import { Controller, MessageEvent, Sse } from '@nestjs/common';
import { Observable } from 'rxjs';
import { ALL_STAFF } from '../../common/constants/role-groups';
import { AuthUser, CurrentUser } from '../../decorators/current-user.decorator';
import { Roles } from '../../decorators/roles.decorator';
import { SkipTransform } from '../../decorators/skip-transform.decorator';
import { EventsService } from './events.service';

@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Sse()
  @Roles(...ALL_STAFF)
  @SkipTransform()
  stream(@CurrentUser() user: AuthUser): Observable<MessageEvent> {
    return this.eventsService.streamFor(user);
  }
}

