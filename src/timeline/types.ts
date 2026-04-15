/**
 * 时间轴建模模块 - 类型定义
 * 定义输血事件、检验结果、护理记录等核心数据模型
 */

/**
 * 输血事件类型
 */
export interface TransfusionEvent {
  patientId: string;
  transfusionId: string;
  startTime: Date;
  endTime: Date;
  bloodProduct: string;
  volumeMl: number;
  reactionRecorded: boolean;
  reactionTime?: Date;
  reactionType?: string;
}

/**
 * 检验结果类型
 */
export interface LabResult {
  patientId: string;
  specimenId: string;
  testItem: string;
  specimenTime: Date;
  resultTime: Date;
  resultValue: string;
  resultUnit: string;
  abnormalFlag: boolean;
}

/**
 * 护理事件类型
 */
export interface NursingEvent {
  patientId: string;
  recordId: string;
  eventType: string;
  eventTime: Date;
  description: string;
}

/**
 * 统一事件模型（用于时间轴构建）
 */
export interface TimelineEvent {
  patientId: string;
  eventId: string;
  eventType: 'transfusion' | 'lab' | 'nursing';
  eventTime: Date;
  endTime?: Date;
  data: TransfusionEvent | LabResult | NursingEvent;
  sourceFile?: string;
}

/**
 * 时间轴构建器配置
 */
export interface TimelineBuilderConfig {
  /** 是否自动排序 */
  autoSort: boolean;
  /** 时间容差（毫秒），用于判断事件是否重叠 */
  timeToleranceMs: number;
  /** 是否包含护理记录 */
  includeNursing: boolean;
}

/**
 * 时间解析结果
 */
export interface ParsedTime {
  date: Date;
  originalInput: string;
  format: string;
}

/**
 * 事件时间关系
 */
export type EventTimeRelation = 'before' | 'after' | 'overlap' | 'adjacent' | 'same';
