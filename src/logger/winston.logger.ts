/**
 * Cấu hình Winston cho toàn ứng dụng.
 *
 * Log ra console theo định dạng nest-like và ghi song song hai file:
 * logs/combined.log (mọi mức) và logs/error.log (chỉ lỗi).
 */

import { mkdirSync } from 'fs';
import { utilities as nestWinstonUtilities } from 'nest-winston';
import * as winston from 'winston';

mkdirSync('logs', { recursive: true });

export const winstonConfig: winston.LoggerOptions = {
  level: 'info',
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.ms(),
        nestWinstonUtilities.format.nestLike('ERP', {
          colors: true,
          prettyPrint: true,
        }),
      ),
    }),
    new winston.transports.File({
      filename: 'logs/combined.log',
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json(),
      ),
    }),
    new winston.transports.File({
      filename: 'logs/error.log',
      level: 'error',
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json(),
      ),
    }),
  ],
};
