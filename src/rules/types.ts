/**
 * 矛盾检测规则引擎 - 类型定义
 * 定义告警级别、检测规则、告警结构
 */

/**
 * 告警级别
 */
export type AlertLevel = 'critical' | 'warning' | 'info';

/**
 * 告警类型
 */
export type AlertType =
  | 'specimen_before_transfusion'      // 规则1：检验采样在输血前
  | 'reaction_time_reversed'           // 规则2：输血反应时间倒置
  | 'specimen_time_window_too_short'   // 规则3：采样时间窗过短
  | 'severe_abnormal_no_reaction'       // 规则4：严重异常但无反应记录
  | 'transfusion_overlap'              // 规则5：输血事件重叠
  | 'specimen_time_exceeds_limit'       // 规则6：输血结束至检验采样超过上限
  | 'unknown';                          // 未知类型

/**
 * 告警严重程度映射
 */
export const AlertLevelWeight: Record<AlertLevel, number> = {
  critical: 3,
  warning: 2,
  info: 1,
};

/**
 * 告警信息
 */
export interface Alert {
  /** 告警唯一ID */
  id: string;
  /** 告警类型 */
  type: AlertType;
  /** 告警级别 */
  level: AlertLevel;
  /** 告警标题 */
  title: string;
  /** 告警描述 */
  description: string;
  /** 关联患者ID */
  patientId: string;
  /** 关联输血事件ID列表 */
  transfusionIds: string[];
  /** 关联检验记录ID列表 */
  specimenIds: string[];
  /** 告警发生时间 */
  detectedAt: Date;
  /** 关联的时间点（用于排序） */
  referenceTime: Date;
  /** 额外数据 */
  metadata?: Record<string, unknown>;
}

/**
 * 检测规则接口
 */
export interface DetectionRule {
  /** 规则ID */
  id: string;
  /** 规则名称 */
  name: string;
  /** 规则描述 */
  description: string;
  /** 告警级别 */
  level: AlertLevel;
  /** 执行检测 */
  detect(
    transfusionEvents: import('../timeline/types.js').TransfusionEvent[],
    labResults: import('../timeline/types.js').LabResult[],
    config?: RuleConfig
  ): Alert[];
}

/**
 * 规则配置
 */
export interface RuleConfig {
  /** 时间窗配置（毫秒） */
  timeWindows?: {
    /** 最短采样时间窗（输血结束到检验采样的最小间隔） */
    minSpecimenWindowMs?: number;
    /** 最长采样时间窗（输血结束到检验采样的最大间隔） */
    maxSpecimenWindowMs?: number;
  };
  /** 是否启用各规则 */
  rulesEnabled?: {
    specimenBeforeTransfusion?: boolean;
    reactionTimeReversed?: boolean;
    specimenTimeWindowTooShort?: boolean;
    severeAbnormalNoReaction?: boolean;
    transfusionOverlap?: boolean;
    specimenTimeExceedsLimit?: boolean;
  };
  /** 严重异常标志列表 */
  severeAbnormalFlags?: string[];
}

/**
 * 规则引擎配置
 */
export interface RuleEngineConfig {
  /** 规则配置 */
  ruleConfig: RuleConfig;
  /** 是否启用所有规则 */
  enableAll?: boolean;
}

/**
 * 检测结果汇总
 */
export interface DetectionResult {
  /** 所有告警 */
  alerts: Alert[];
  /** 关键告警数量 */
  criticalCount: number;
  /** 警告数量 */
  warningCount: number;
  /** 提示数量 */
  infoCount: number;
  /** 检测执行时间 */
  executionTimeMs: number;
  /** 涉及的输血事件数 */
  transfusionEventCount: number;
  /** 涉及的检验记录数 */
  labResultCount: number;
}
