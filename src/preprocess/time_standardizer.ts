/**
 * 时间格式标准化模块
 * 将各种时间格式统一转换为 ISO8601 格式
 */

import { ParsedTime } from '../timeline/types.js';

/**
 * 支持的时间格式模式
 */
const TIME_FORMATS = [
  // ISO8601
  { pattern: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?(Z|[+-]\d{2}:?\d{2})?$/, name: 'ISO8601' },
  // yyyy-MM-dd HH:mm:ss
  { pattern: /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}$/, name: 'yyyy-MM-dd HH:mm:ss' },
  // yyyy/MM/dd HH:mm:ss
  { pattern: /^\d{4}\/\d{2}\/\d{2}\s+\d{2}:\d{2}:\d{2}$/, name: 'yyyy/MM/dd HH:mm:ss' },
  // yyyy-MM-dd HH:mm
  { pattern: /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}$/, name: 'yyyy-MM-dd HH:mm' },
  // yyyy/MM/dd HH:mm
  { pattern: /^\d{4}\/\d{2}\/\d{2}\s+\d{2}:\d{2}$/, name: 'yyyy/MM/dd HH:mm' },
  // yyyy-MM-dd
  { pattern: /^\d{4}-\d{2}-\d{2}$/, name: 'yyyy-MM-dd' },
  // yyyy/MM/dd
  { pattern: /^\d{4}\/\d{2}\/\d{2}$/, name: 'yyyy/MM/dd' },
  // HH:mm:ss
  { pattern: /^\d{2}:\d{2}:\d{2}$/, name: 'HH:mm:ss' },
  // HH:mm
  { pattern: /^\d{2}:\d{2}$/, name: 'HH:mm' },
  // Unix timestamp (毫秒)
  { pattern: /^\d{13}$/, name: 'Unix timestamp (ms)' },
  // Unix timestamp (秒)
  { pattern: /^\d{10}$/, name: 'Unix timestamp (s)' },
] as const;

/**
 * 检测时间格式
 */
export function detectTimeFormat(input: string): string | null {
  const trimmed = input.trim();
  for (const fmt of TIME_FORMATS) {
    if (fmt.pattern.test(trimmed)) {
      return fmt.name;
    }
  }
  return null;
}

/**
 * 解析时间字符串为 Date 对象
 * @param input 时间字符串
 * @param baseDate 如果时间不包含日期部分，使用此日期作为基准
 * @returns 解析结果
 */
export function parseTime(input: string, baseDate?: Date): ParsedTime | null {
  if (!input || typeof input !== 'string') {
    return null;
  }

  const trimmed = input.trim();

  // 尝试直接解析
  try {
    // Unix timestamp (毫秒)
    if (/^\d{13}$/.test(trimmed)) {
      const date = new Date(parseInt(trimmed, 10));
      if (!isNaN(date.getTime())) {
        return { date, originalInput: trimmed, format: 'Unix timestamp (ms)' };
      }
    }

    // Unix timestamp (秒)
    if (/^\d{10}$/.test(trimmed)) {
      const date = new Date(parseInt(trimmed, 10) * 1000);
      if (!isNaN(date.getTime())) {
        return { date, originalInput: trimmed, format: 'Unix timestamp (s)' };
      }
    }

    // 标准日期时间格式
    const date = new Date(trimmed);
    if (!isNaN(date.getTime())) {
      const detectedFormat = detectTimeFormat(trimmed);
      return { date, originalInput: trimmed, format: detectedFormat ?? 'auto-detected' };
    }
  } catch {
    // 忽略解析错误
  }

  // 尝试手动解析各种格式
  // yyyy-MM-dd HH:mm:ss
  let match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2}):(\d{2})$/);
  if (match) {
    const [, y, mo, d, h, mi, s] = match;
    const date = new Date(parseInt(y), parseInt(mo) - 1, parseInt(d), parseInt(h), parseInt(mi), parseInt(s));
    if (!isNaN(date.getTime())) {
      return { date, originalInput: trimmed, format: 'yyyy-MM-dd HH:mm:ss' };
    }
  }

  // yyyy/MM/dd HH:mm:ss
  match = trimmed.match(/^(\d{4})\/(\d{2})\/(\d{2})\s+(\d{2}):(\d{2}):(\d{2})$/);
  if (match) {
    const [, y, mo, d, h, mi, s] = match;
    const date = new Date(parseInt(y), parseInt(mo) - 1, parseInt(d), parseInt(h), parseInt(mi), parseInt(s));
    if (!isNaN(date.getTime())) {
      return { date, originalInput: trimmed, format: 'yyyy/MM/dd HH:mm:ss' };
    }
  }

  // yyyy-MM-dd HH:mm
  match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})$/);
  if (match) {
    const [, y, mo, d, h, mi] = match;
    const date = new Date(parseInt(y), parseInt(mo) - 1, parseInt(d), parseInt(h), parseInt(mi));
    if (!isNaN(date.getTime())) {
      return { date, originalInput: trimmed, format: 'yyyy-MM-dd HH:mm' };
    }
  }

  // yyyy/MM/dd HH:mm
  match = trimmed.match(/^(\d{4})\/(\d{2})\/(\d{2})\s+(\d{2}):(\d{2})$/);
  if (match) {
    const [, y, mo, d, h, mi] = match;
    const date = new Date(parseInt(y), parseInt(mo) - 1, parseInt(d), parseInt(h), parseInt(mi));
    if (!isNaN(date.getTime())) {
      return { date, originalInput: trimmed, format: 'yyyy/MM/dd HH:mm' };
    }
  }

  // yyyy-MM-dd
  match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) {
    const [, y, mo, d] = match;
    const date = new Date(parseInt(y), parseInt(mo) - 1, parseInt(d));
    if (!isNaN(date.getTime())) {
      return { date, originalInput: trimmed, format: 'yyyy-MM-dd' };
    }
  }

  // yyyy/MM/dd
  match = trimmed.match(/^(\d{4})\/(\d{2})\/(\d{2})$/);
  if (match) {
    const [, y, mo, d] = match;
    const date = new Date(parseInt(y), parseInt(mo) - 1, parseInt(d));
    if (!isNaN(date.getTime())) {
      return { date, originalInput: trimmed, format: 'yyyy/MM/dd' };
    }
  }

  // HH:mm:ss（需要基准日期）
  match = trimmed.match(/^(\d{2}):(\d{2}):(\d{2})$/);
  if (match && baseDate) {
    const [, h, mi, s] = match;
    const date = new Date(baseDate);
    date.setHours(parseInt(h), parseInt(mi), parseInt(s), 0);
    if (!isNaN(date.getTime())) {
      return { date, originalInput: trimmed, format: 'HH:mm:ss' };
    }
  }

  // HH:mm（需要基准日期）
  match = trimmed.match(/^(\d{2}):(\d{2})$/);
  if (match && baseDate) {
    const [, h, mi] = match;
    const date = new Date(baseDate);
    date.setHours(parseInt(h), parseInt(mi), 0, 0);
    if (!isNaN(date.getTime())) {
      return { date, originalInput: trimmed, format: 'HH:mm' };
    }
  }

  return null;
}

/**
 * 将时间转换为 ISO8601 字符串
 */
export function toISO8601(date: Date): string {
  return date.toISOString();
}

/**
 * 将时间转换为标准格式字符串（yyyy-MM-dd HH:mm:ss）
 */
export function toStandardFormat(date: Date): string {
  const y = date.getFullYear();
  const mo = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const h = String(date.getHours()).padStart(2, '0');
  const mi = String(date.getMinutes()).padStart(2, '0');
  const s = String(date.getSeconds()).padStart(2, '0');
  return `${y}-${mo}-${d} ${h}:${mi}:${s}`;
}

/**
 * 标准化时间字段
 * @param record 记录对象
 * @param timeFields 需要标准化的时间字段名列表
 * @returns 标准化后的记录
 */
export function standardizeTimeFields<T extends Record<string, unknown>>(
  record: T,
  timeFields: (keyof T)[]
): T {
  const result = { ...record };
  for (const field of timeFields) {
    const value = record[field];
    if (typeof value === 'string') {
      const parsed = parseTime(value);
      if (parsed) {
        (result as Record<string, unknown>)[field as string] = parsed.date;
      }
    }
  }
  return result;
}

/**
 * 批量标准化时间字段
 */
export function standardizeTimeFieldsBatch<T extends Record<string, unknown>>(
  records: T[],
  timeFields: (keyof T)[]
): T[] {
  return records.map(record => standardizeTimeFields(record, timeFields));
}
