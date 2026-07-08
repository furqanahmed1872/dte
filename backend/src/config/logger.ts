import fs from 'fs';
import path from 'path';
import winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';
import { env } from './env';

const logDir = path.resolve(process.cwd(), env.LOG_DIR);

if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true });
}

const jsonFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
  winston.format.errors({ stack: true }),
  winston.format((info) => {
    info.service = 'admin-ael-backend';
    return info;
  })(),
  winston.format.json(),
);

const consoleFormat = winston.format.combine(
  winston.format.colorize(),
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.printf(({ timestamp, level, message, ...meta }) => {
    const metaString = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
    return `${timestamp} [${level}]: ${message}${metaString}`;
  }),
);

const rotateTransport = new DailyRotateFile({
  dirname: logDir,
  filename: 'application-%DATE%.log',
  datePattern: 'YYYY-MM-DD',
  maxFiles: env.LOG_MAX_FILES,
  maxSize: env.LOG_MAX_SIZE,
  format: jsonFormat,
  zippedArchive: true,
});

const errorRotateTransport = new DailyRotateFile({
  dirname: logDir,
  filename: 'error-%DATE%.log',
  datePattern: 'YYYY-MM-DD',
  level: 'error',
  maxFiles: env.LOG_MAX_FILES,
  maxSize: env.LOG_MAX_SIZE,
  format: jsonFormat,
  zippedArchive: true,
});

export const logger = winston.createLogger({
  level: env.LOG_LEVEL,
  defaultMeta: { service: 'admin-ael-backend' },
  transports: [
    rotateTransport,
    errorRotateTransport,
    new winston.transports.Console({
      format: env.NODE_ENV === 'production' ? jsonFormat : consoleFormat,
    }),
  ],
  exceptionHandlers: [errorRotateTransport],
  rejectionHandlers: [errorRotateTransport],
});

export const morganStream = {
  write: (message: string): void => {
    logger.http(message.trim());
  },
};
