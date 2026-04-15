/**
 * 时间轴建模模块 - 时间解析器
 * 支持多种日期时间格式解析
 */

import { ParsedTime } from './types.js';

/**
 * 时间格式模式
 */
const TIME_PATTERNS = [
  // ISO 8601 格式
  {
    pattern: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?(Z|[+-]\d{2}:?\d{2})?$/,
    format: 'ISO8601',
    parse: (str: string) => new Date(str),
  },
  // yyyy-MM-dd HH:mm:ss
  {
    pattern: /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}$/,
    format: 'yyyy-MM-dd HH:mm:ss',
    parse: (str: string) => {
      const [datePart, timePart] = str.split(/\s+/);
      const [year, month, day] = datePart.split('-').map(Number);
      const [hour, minute, second] = timePart.split(':').map(Number);
      return new Date(year, month - 1, day, hour, minute, second);
    },
  },
  // yyyy/MM/dd HH:mm:ss
  {
    pattern: /^\d{4}\/\d{2}\/\d{2}\s+\d{2}:\d{2}:\d{2}$/,
    format: 'yyyy/MM/dd HH:mm:ss',
    parse: (str: string) => {
      const [datePart, timePart] = str.split(/\s+/);
      const [year, month, day] = datePart.split('/').map(Number);
      const [hour, minute, second] = timePart.split(':').map(Number);
      return new Date(year, month - 1, day, hour, minute, second);
    },
  },
  // yyyy-MM-dd HH:mm
  {
    pattern: /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}$/,
    format: 'yyyy-MM-dd HH:mm',
    parse: (str: string) => {
      const [datePart, timePart] = str.split(/\s+/);
      const [year, month, day] = datePart.split('-').map(Number);
      const [hour, minute] = timePart.split(':').map(Number);
      return new Date(year, month - 1, day, hour, minute);
    },
  },
  // yyyy/MM/dd HH:mm
  {
    pattern: /^\d{4}\/\d{2}\/\d{2}\s+\d{2}:\d{2}$/,
    format: 'yyyy/MM/dd HH:mm',
    parse: (str: string) => {
      const [datePart, timePart] = str.split(/\s+/);
      const [year, month, day] = datePart.split('/').map(Number);
      const [hour, minute] = timePart.split(':').map(Number);
      return new Date(year, month - 1, day, hour, minute);
    },
  },
  // yyyy-MM-dd
  {
    pattern: /^\d{4}-\d{2}-\d{2}$/,
    format: 'yyyy-MM-dd',
    parse: (str: string) => {
      const [year, month, day] = str.split('-').map(Number);
      return new Date(year, month - 1, day);
    },
  },
  // yyyy/MM/dd
  {
    pattern: /^\d{4}\/\d{2}\/\d{2}$/,
    format: 'yyyy/MM/dd',
    parse: (str: string) => {
      const [year, month, day] = str.split('/').map(Number);
      return new Date(year, month - 1, day);
    },
  },
  // Unix timestamp (毫秒)
  {
    pattern: /^\d{13}$/,
    format: 'unix_timestamp_ms',
    parse: (str: string) => new Date(Number(str)),
  },
  // Unix timestamp (秒)
  {
    pattern: /^\d{10}$/,
    format: 'unix_timestamp_s',
    parse: (str: string) => new Date(Number(str) * 1000),
  },
  // Chinese date format: yyyy年MM月dd日 HH:mm:ss
  {
    pattern: /^\d{4}年\d{1,2}月\d{1,2}日\s+\d{2}:\d{2}:\d{2}$/,
    format: 'yyyy年MM月dd日 HH:mm:ss',
    parse: (str: string) => {
      const match = str.match(/(\d{4})年(\d{1,2})月(\d{1,2})日\s+(\d{2}):(\d{2}):(\d{2})/);
      if (match) {
        return new Date(
          Number(match[1]),
          Number(match[2]) - 1,
          Number(match[3]),
          Number(match[4]),
          Number(match[5]),
          Number(match[6])
        );
      }
      throw new Error(`无法解析日期: ${str}`);
    },
  },
  // Chinese date format: yyyy年MM月dd日 HH:mm
  {
    pattern: /^\d{4}年\d{1,2}月\d{1,2}日\s+\d{2}:\d{2}$/,
    format: 'yyyy年MM月dd日 HH:mm',
    parse: (str: string) => {
      const match = str.match(/(\d{4})年(\d{1,2})月(\d{1,2})日\s+(\d{2}):(\d{2})/);
      if (match) {
        return new Date(
          Number(match[1]),
          Number(match[2]) - 1,
          Number(match[3]),
          Number(match[4]),
          Number(match[5])
        );
      }
      throw new Error(`无法解析日期: ${str}`);
    },
  },
];

/**
 * 检测时间字符串格式
 */
export function detectTimeFormat(input: string): string {
  const trimmed = input.trim();
  for (const tp of TIME_PATTERNS) {
    if (tp.pattern.test(trimmed)) {
      return tp.format;
    }
  }
  return 'unknown';
}

/**
 * 解析时间字符串为 Date 对象
 * @param input 时间字符串
 * @returns 解析结果
 */
export function parseTime(input: string): ParsedTime {
  const trimmed = input.trim();

  // 尝试直接解析为 Date（处理大多数 ISO8601 和标准格式）
  const directDate = new Date(trimmed);
  if (!isNaN(directDate.getTime()) && directDate.getFullYear() > 1900) {
    return {
      date: directDate,
      originalInput: input,
      format: detectTimeFormat(trimmed),
    };
  }

  // 尝试各模式
  for (const tp of TIME_PATTERNS) {
    if (tp.pattern.test(trimmed)) {
      try {
        const parsedDate = tp.parse(trimmed);
        if (!isNaN(parsedDate.getTime())) {
          return {
            date: parsedDate,
            originalInput: input,
            format: tp.format,
          };
        }
      } catch {
        // 继续尝试下一个模式
      }
    }
  }

  throw new Error(`无法解析时间字符串: "${input}"`);
}

/**
 * 解析可能的时间字段（支持多种字段名）
 */
export function parseTimeField(
  record: Record<string, string>,
  fieldNames: string[]
): Date | null {
  for (const fieldName of fieldNames) {
    if (fieldName in record && record[fieldName]) {
      try {
        const parsed = parseTime(record[fieldName]);
        return parsed.date;
      } catch {
        // 尝试下一个字段名
      }
    }
  }
  return null;
}

/**
 * 验证时间是否合理（在合理范围内）
 */
export function isValidTimeRange(date: Date): boolean {
  const now = new Date();
  const minDate = new Date(1900, 0, 1);
  const maxDate = new Date(now.getFullYear() + 1, 11, 31);

  return date >= minDate && date <= maxDate;
}

/**
 * 计算两个时间的差异（毫秒）
 */
export function timeDifferenceMs(date1: Date, date2: Date): number {
  return Math.abs(date1.getTime() - date2.getTime());
}

/**
 * 计算两个时间的差异（分钟）
 */
export function timeDifferenceMinutes(date1: Date, date2: Date): number {
  return timeDifferenceMs(date1, date2) / (1000 * 60);
}

/**
 * 计算两个时间的差异（小时）
 */
export function timeDifferenceHours(date1: Date, date2: Date): number {
  return timeDifferenceMs(date1, date2) / (1000 * 60 * 60);
}

/**
 * 计算两个时间的差异（天）
 */
export function timeDifferenceDays(date1: Date, date2: Date): number {
  return timeDifferenceMs(date1, date2) / (1000 * 60 * 60 * 24);
}

/**
 * 格式化时间输出
 */
export function formatTime(date: Date, format: 'full' | 'date' | 'time' | 'compact' = 'full'): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');

  switch (format) {
    case 'full':
      return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
    case 'date':
      return `${year}-${month}-${day}`;
    case 'time':
      return `${hours}:${minutes}:${seconds}`;
    case 'compact':
      return `${year}${month}${day}${hours}${minutes}${seconds}`;
    default:
      return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
  }
}
