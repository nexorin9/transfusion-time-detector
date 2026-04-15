/**
 * 时间轴建模模块 - 导出
 */

export * from './types.js';
export * from './time_parser.js';
export * from './event_normalizer.js';

import {
  TimelineEvent,
  TimelineBuilderConfig,
  TransfusionEvent,
  LabResult,
  NursingEvent,
} from './types.js';
import { normalizeRecords, normalizeToTimelineEvent } from './event_normalizer.js';
import { EventTimeRelation } from './types.js';

/**
 * 时间轴构建器
 * 将各类事件统一建模为时间轴
 */
export class TimelineBuilder {
  private events: TimelineEvent[] = [];
  private config: TimelineBuilderConfig;

  constructor(config: Partial<TimelineBuilderConfig> = {}) {
    this.config = {
      autoSort: config.autoSort ?? true,
      timeToleranceMs: config.timeToleranceMs ?? 1000, // 1秒容差
      includeNursing: config.includeNursing ?? true,
    };
  }

  /**
   * 添加输血记录
   */
  addTransfusionRecords(
    records: Record<string, string>[],
    sourceFile?: string
  ): void {
    const events = normalizeRecords(records, 'transfusion', sourceFile);
    this.events.push(...events);
  }

  /**
   * 添加检验记录
   */
  addLabResults(
    records: Record<string, string>[],
    sourceFile?: string
  ): void {
    const events = normalizeRecords(records, 'lab', sourceFile);
    this.events.push(...events);
  }

  /**
   * 添加护理记录
   */
  addNursingRecords(
    records: Record<string, string>[],
    sourceFile?: string
  ): void {
    if (!this.config.includeNursing) {
      return;
    }
    const events = normalizeRecords(records, 'nursing', sourceFile);
    this.events.push(...events);
  }

  /**
   * 添加已标准化的单个事件
   */
  addEvent(event: TimelineEvent): void {
    this.events.push(event);
  }

  /**
   * 添加多个事件
   */
  addEvents(events: TimelineEvent[]): void {
    this.events.push(...events);
  }

  /**
   * 获取所有事件
   */
  getEvents(): TimelineEvent[] {
    if (this.config.autoSort) {
      return this.sortEvents([...this.events]);
    }
    return [...this.events];
  }

  /**
   * 按患者ID获取事件
   */
  getEventsByPatient(patientId: string): TimelineEvent[] {
    return this.getEvents().filter((e) => e.patientId === patientId);
  }

  /**
   * 按事件类型获取事件
   */
  getEventsByType(eventType: 'transfusion' | 'lab' | 'nursing'): TimelineEvent[] {
    return this.getEvents().filter((e) => e.eventType === eventType);
  }

  /**
   * 获取时间范围内的所有事件
   */
  getEventsInRange(startTime: Date, endTime: Date): TimelineEvent[] {
    return this.getEvents().filter((e) => {
      return e.eventTime >= startTime && e.eventTime <= endTime;
    });
  }

  /**
   * 获取某个时间点之后的事件
   */
  getEventsAfter(time: Date): TimelineEvent[] {
    return this.getEvents().filter((e) => e.eventTime > time);
  }

  /**
   * 获取某个时间点之前的事件
   */
  getEventsBefore(time: Date): TimelineEvent[] {
    return this.getEvents().filter((e) => e.eventTime < time);
  }

  /**
   * 获取事件总数
   */
  getEventCount(): number {
    return this.events.length;
  }

  /**
   * 获取各类型事件数量
   */
  getEventCountByType(): { transfusion: number; lab: number; nursing: number } {
    const counts = { transfusion: 0, lab: 0, nursing: 0 };
    for (const event of this.events) {
      counts[event.eventType]++;
    }
    return counts;
  }

  /**
   * 获取患者ID列表
   */
  getPatientIds(): string[] {
    const patientIds = new Set<string>();
    for (const event of this.events) {
      if (event.patientId) {
        patientIds.add(event.patientId);
      }
    }
    return Array.from(patientIds);
  }

  /**
   * 清空所有事件
   */
  clear(): void {
    this.events = [];
  }

  /**
   * 排序事件（按时间顺序）
   */
  private sortEvents(events: TimelineEvent[]): TimelineEvent[] {
    return events.sort((a, b) => {
      const timeDiff = a.eventTime.getTime() - b.eventTime.getTime();
      if (timeDiff !== 0) {
        return timeDiff;
      }
      // 同时间按类型排序
      const typeOrder = { transfusion: 0, lab: 1, nursing: 2 };
      return typeOrder[a.eventType] - typeOrder[b.eventType];
    });
  }

  /**
   * 判断两个事件的时间关系
   */
  getEventRelation(event1: TimelineEvent, event2: TimelineEvent): EventTimeRelation {
    const time1 = event1.eventTime.getTime();
    const time2 = event2.eventTime.getTime();
    const tolerance = this.config.timeToleranceMs;

    if (event1.endTime && event2.endTime) {
      // 两个都是区间事件
      const end1 = event1.endTime.getTime();
      const end2 = event2.endTime.getTime();

      if (end1 < time2 - tolerance) {
        return 'before';
      }
      if (end2 < time1 - tolerance) {
        return 'after';
      }
      if (Math.abs(time1 - time2) <= tolerance && Math.abs(end1 - end2) <= tolerance) {
        return 'same';
      }
      return 'overlap';
    } else if (event1.endTime) {
      // event1 是区间，event2 是点
      const end1 = event1.endTime.getTime();
      if (end1 < time2 - tolerance) {
        return 'before';
      }
      if (time1 > time2 + tolerance) {
        return 'after';
      }
      return 'overlap';
    } else if (event2.endTime) {
      // event2 是区间，event1 是点
      const end2 = event2.endTime.getTime();
      if (end2 < time1 - tolerance) {
        return 'before';
      }
      if (time2 > time1 + tolerance) {
        return 'after';
      }
      return 'overlap';
    } else {
      // 两个都是点事件
      if (Math.abs(time1 - time2) <= tolerance) {
        return 'same';
      }
      return time1 < time2 ? 'before' : 'after';
    }
  }
}
