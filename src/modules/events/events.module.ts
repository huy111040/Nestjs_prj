/**
 * Module toàn cục cung cấp kênh SSE cho toàn bộ module nghiệp vụ và frontend.
 */

import { Global, Module } from '@nestjs/common';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';

@Global()
@Module({
  controllers: [EventsController],
  providers: [EventsService],
  exports: [EventsService],
})
export class EventsModule {}

