/**
 * 日志模块
 * 使用 winston 实现日志记录，支持控制台和文件输出，按日期轮转
 */

import winston from 'winston';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { LoggingConfig } from '../config/types.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * 需要过滤的敏感字段（不会写入日志）
 */
const SENSITIVE_FIELDS = [
  'password',
  'token',
  'secret',
  'apiKey',
  'api_key',
  'accessToken',
  'access_token',
  'authorization',
  'ssn',
  'idNumber',
  'id_number',
  'patientName',
  'patient_name',
  'patientId',
  'patient_id',
];

/**
 * 递归过滤对象中的敏感字段
 */
function filterSensitiveData(obj: unknown): unknown {
  if (obj === null || obj === undefined) {
    return obj;
  }

  if (Array.isArray(obj)) {
    return obj.map(filterSensitiveData);
  }

  if (typeof obj === 'object') {
    const filtered: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
      const lowerKey = key.toLowerCase();
      if (SENSITIVE_FIELDS.some(f => lowerKey.includes(f))) {
        filtered[key] = '[REDACTED]';
      } else if (typeof value === 'object') {
        filtered[key] = filterSensitiveData(value);
      } else {
        filtered[key] = value;
      }
    }
    return filtered;
  }

  return obj;
}

/**
 * 自定义格式化器，过滤敏感数据
 */
function formatWithFilter(info: winston.Logform.TransformableInfo): string {
  const filteredObj = filterSensitiveData(info);
  return JSON.stringify(filteredObj);
}

/**
 * 创建日志实例
 * @param config 日志配置
 * @returns winston Logger 实例
 */
export function createLogger(config?: Partial<LoggingConfig>): winston.Logger {
  const loggingConfig: LoggingConfig = {
    level: config?.level ?? 'info',
    logDir: config?.logDir ?? './logs',
    consoleEnabled: config?.consoleEnabled ?? true,
    fileEnabled: config?.fileEnabled ?? true,
    filePattern: config?.filePattern ?? 'transfusion-detector-{date}.log',
    retentionDays: config?.retentionDays ?? 30,
  };

  const transports: winston.transport[] = [];

  // 控制台输出
  if (loggingConfig.consoleEnabled) {
    transports.push(
      new winston.transports.Console({
        level: loggingConfig.level,
        format: winston.format.combine(
          winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
          winston.format.colorize({ all: true }),
          winston.format.printf(({ level, message, timestamp, ...meta }) => {
            const metaStr = Object.keys(meta).length > 0 ? ` ${JSON.stringify(filterSensitiveData(meta))}` : '';
            return `${String(timestamp)} [${level}]: ${String(message)}${metaStr}`;
          })
        ),
      })
    );
  }

  // 文件输出（按日期轮转）
  if (loggingConfig.fileEnabled) {
    // 确保日志目录存在
    const logDir = loggingConfig.logDir;
    if (!fs.existsSync(logDir)) {
      fs.mkdirSync(logDir, { recursive: true });
    }

    // 计算保留日期边界
    const maxDate = new Date();
    maxDate.setDate(maxDate.getDate() - loggingConfig.retentionDays);
    const maxDateStr = maxDate.toISOString().split('T')[0];

    // 清理过期日志文件
    try {
      const files = fs.readdirSync(logDir);
      for (const file of files) {
        if (file.endsWith('.log')) {
          const fileDateMatch = file.match(/(\d{4}-\d{2}-\d{2})/);
          if (fileDateMatch && fileDateMatch[1] < maxDateStr) {
            fs.unlinkSync(path.join(logDir, file));
          }
        }
      }
    } catch (err) {
      // 忽略清理错误
    }

    // 当前日期的文件
    const today = new Date().toISOString().split('T')[0];
    const fileName = loggingConfig.filePattern.replace('{date}', today);
    const filePath = path.join(logDir, fileName);

    transports.push(
      new winston.transports.File({
        filename: filePath,
        level: loggingConfig.level,
        format: winston.format.combine(
          winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
          winston.format.json()
        ),
        maxsize: 10 * 1024 * 1024, // 10MB
        maxFiles: 5,
      })
    );
  }

  const logger = winston.createLogger({
    level: loggingConfig.level,
    transports,
  });

  return logger;
}

/**
 * 默认日志实例（单例）
 */
let defaultLogger: winston.Logger | null = null;

/**
 * 获取默认日志实例
 */
export function getLogger(): winston.Logger {
  if (!defaultLogger) {
    defaultLogger = createLogger();
  }
  return defaultLogger;
}

/**
 * 重新初始化日志实例（用于测试或配置变更）
 */
export function resetLogger(config?: Partial<LoggingConfig>): winston.Logger {
  defaultLogger = createLogger(config);
  return defaultLogger;
}

// 导出常用日志方法
export const logger = {
  error: (message: string, ...meta: unknown[]) => getLogger().error(message, ...meta),
  warn: (message: string, ...meta: unknown[]) => getLogger().warn(message, ...meta),
  info: (message: string, ...meta: unknown[]) => getLogger().info(message, ...meta),
  debug: (message: string, ...meta: unknown[]) => getLogger().debug(message, ...meta),
};