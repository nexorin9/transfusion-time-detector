/**
 * 时间解析器单元测试
 */

import {
  parseTime,
  detectTimeFormat,
  formatTime,
  timeDifferenceMinutes,
  timeDifferenceHours,
  isValidTimeRange,
  parseTimeField,
} from '../time_parser';

describe('parseTime', () => {
  test('解析 ISO8601 格式', () => {
    const result = parseTime('2024-01-15T10:30:00');
    expect(result.date.getFullYear()).toBe(2024);
    expect(result.date.getMonth()).toBe(0); // January is 0
    expect(result.date.getDate()).toBe(15);
    expect(result.format).toBe('ISO8601');
  });

  test('解析 ISO8601 带毫秒', () => {
    const result = parseTime('2024-01-15T10:30:00.123');
    expect(result.date.getMilliseconds()).toBe(123);
  });

  test('解析 yyyy-MM-dd HH:mm:ss 格式', () => {
    const result = parseTime('2024-03-20 14:25:30');
    expect(result.date.getFullYear()).toBe(2024);
    expect(result.date.getMonth()).toBe(2); // March is 2
    expect(result.date.getDate()).toBe(20);
    expect(result.date.getHours()).toBe(14);
    expect(result.format).toBe('yyyy-MM-dd HH:mm:ss');
  });

  test('解析 yyyy/MM/dd HH:mm:ss 格式', () => {
    const result = parseTime('2024/03/20 14:25:30');
    expect(result.format).toBe('yyyy/MM/dd HH:mm:ss');
  });

  test('解析 yyyy-MM-dd HH:mm 格式', () => {
    const result = parseTime('2024-03-20 14:25');
    expect(result.format).toBe('yyyy-MM-dd HH:mm');
  });

  test('解析 yyyy-MM-dd 格式', () => {
    const result = parseTime('2024-03-20');
    expect(result.date.getFullYear()).toBe(2024);
    expect(result.date.getMonth()).toBe(2);
    expect(result.date.getDate()).toBe(20);
  });

  test('解析 Unix timestamp (毫秒)', () => {
    const timestamp = 1705312200000;
    const result = parseTime(String(timestamp));
    expect(result.date.getTime()).toBe(timestamp);
    expect(result.format).toBe('unix_timestamp_ms');
  });

  test('解析 Unix timestamp (秒)', () => {
    const timestamp = 1705312200;
    const result = parseTime(String(timestamp));
    expect(result.date.getTime()).toBe(timestamp * 1000);
    expect(result.format).toBe('unix_timestamp_s');
  });

  test('解析中文格式 yyyy年MM月dd日 HH:mm:ss', () => {
    const result = parseTime('2024年03月20日 14:25:30');
    expect(result.format).toBe('yyyy年MM月dd日 HH:mm:ss');
    expect(result.date.getFullYear()).toBe(2024);
    expect(result.date.getMonth()).toBe(2);
  });

  test('解析中文格式 yyyy年MM月dd日 HH:mm', () => {
    const result = parseTime('2024年03月20日 14:25');
    expect(result.format).toBe('yyyy年MM月dd日 HH:mm');
  });

  test('抛出无效时间字符串错误', () => {
    expect(() => parseTime('invalid-date')).toThrow('无法解析时间字符串');
  });

  test('处理带空格的输入', () => {
    const result = parseTime('  2024-03-20 14:25:30  ');
    expect(result.date.getDate()).toBe(20);
  });
});

describe('detectTimeFormat', () => {
  test('检测 ISO8601', () => {
    expect(detectTimeFormat('2024-01-15T10:30:00')).toBe('ISO8601');
  });

  test('检测 yyyy-MM-dd HH:mm:ss', () => {
    expect(detectTimeFormat('2024-03-20 14:25:30')).toBe('yyyy-MM-dd HH:mm:ss');
  });

  test('检测 yyyy/MM/dd HH:mm:ss', () => {
    expect(detectTimeFormat('2024/03/20 14:25:30')).toBe('yyyy/MM/dd HH:mm:ss');
  });

  test('检测 unknown', () => {
    expect(detectTimeFormat('not-a-date')).toBe('unknown');
  });
});

describe('formatTime', () => {
  const testDate = new Date(2024, 2, 20, 14, 25, 30); // 2024-03-20 14:25:30

  test('full 格式', () => {
    expect(formatTime(testDate, 'full')).toBe('2024-03-20 14:25:30');
  });

  test('date 格式', () => {
    expect(formatTime(testDate, 'date')).toBe('2024-03-20');
  });

  test('time 格式', () => {
    expect(formatTime(testDate, 'time')).toBe('14:25:30');
  });

  test('compact 格式', () => {
    expect(formatTime(testDate, 'compact')).toBe('20240320142530');
  });
});

describe('timeDifferenceMinutes', () => {
  test('计算分钟差异', () => {
    const date1 = new Date('2024-03-20 10:00:00');
    const date2 = new Date('2024-03-20 10:05:00');
    expect(timeDifferenceMinutes(date1, date2)).toBe(5);
  });

  test('计算分钟差异（反向）', () => {
    const date1 = new Date('2024-03-20 10:05:00');
    const date2 = new Date('2024-03-20 10:00:00');
    expect(timeDifferenceMinutes(date1, date2)).toBe(5);
  });
});

describe('timeDifferenceHours', () => {
  test('计算小时差异', () => {
    const date1 = new Date('2024-03-20 10:00:00');
    const date2 = new Date('2024-03-20 12:00:00');
    expect(timeDifferenceHours(date1, date2)).toBe(2);
  });
});

describe('isValidTimeRange', () => {
  test('有效时间范围', () => {
    expect(isValidTimeRange(new Date('2024-03-20'))).toBe(true);
  });

  test('过旧的时间', () => {
    expect(isValidTimeRange(new Date('1800-01-01'))).toBe(false);
  });

  test('过新的时间', () => {
    expect(isValidTimeRange(new Date('2099-12-31'))).toBe(false);
  });
});

describe('parseTimeField', () => {
  const record = {
    start_time: '2024-03-20 10:00:00',
    end_time: '2024-03-20 12:00:00',
  };

  test('解析存在的字段', () => {
    const result = parseTimeField(record, ['start_time']);
    expect(result).toBeInstanceOf(Date);
    expect(result?.getHours()).toBe(10);
  });

  test('尝试多个字段名', () => {
    const result = parseTimeField(record, ['nonexistent', 'start_time']);
    expect(result).toBeInstanceOf(Date);
  });

  test('字段不存在返回 null', () => {
    const result = parseTimeField(record, ['nonexistent']);
    expect(result).toBeNull();
  });
});
