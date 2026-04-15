/**
 * 配置管理模块 - 类型定义
 * 定义规则配置、系统配置、告警配置等接口
 */

import { AlertLevel } from '../rules/types.js';

/**
 * 时间窗配置（毫秒）
 */
export interface TimeWindowConfig {
  /** 最短采样时间窗（输血结束到检验采样的最小间隔） */
  minSpecimenWindowMs: number;
  /** 最长采样时间窗（输血结束到检验采样的最大间隔） */
  maxSpecimenWindowMs: number;
  /** 输血反应记录容差时间（毫秒）*/
  reactionToleranceMs: number;
}

/**
 * 规则启用配置
 */
export interface RulesEnabledConfig {
  /** 规则1：检验采样在输血前 */
  specimenBeforeTransfusion: boolean;
  /** 规则2：输血反应时间倒置 */
  reactionTimeReversed: boolean;
  /** 规则3：采样时间窗过短 */
  specimenTimeWindowTooShort: boolean;
  /** 规则4：严重异常但无输血反应记录 */
  severeAbnormalNoReaction: boolean;
  /** 规则5：输血事件重叠 */
  transfusionOverlap: boolean;
  /** 规则6：输血结束至检验采样超过上限 */
  specimenTimeExceedsLimit: boolean;
}

/**
 * 严重异常标志配置
 */
export interface SevereAbnormalConfig {
  /** 严重异常标志列表 */
  flags: string[];
  /** 是否区分大小写 */
  caseSensitive: boolean;
}

/**
 * 规则配置
 */
export interface RuleConfig {
  /** 时间窗配置 */
  timeWindows: TimeWindowConfig;
  /** 规则启用状态 */
  rulesEnabled: RulesEnabledConfig;
  /** 严重异常配置 */
  severeAbnormal: SevereAbnormalConfig;
}

/**
 * 数据源配置
 */
export interface DataSourceConfig {
  /** 输血记录路径 */
  transfusionRecordsPath: string;
  /** 检验结果路径 */
  labResultsPath: string;
  /** 护理记录路径（可选） */
  nursingRecordsPath?: string;
  /** 支持的文件格式 */
  supportedFormats: ('csv' | 'json' | 'xlsx')[];
}

/**
 * 输出配置
 */
export interface OutputConfig {
  /** HTML 报告输出目录 */
  htmlReportDir: string;
  /** CSV 告警明细输出目录 */
  csvAlertDir: string;
  /** JSON 告警明细输出目录 */
  jsonAlertDir: string;
  /** SVG 时间线输出目录 */
  svgTimelineDir: string;
  /** 是否生成汇总报告 */
  generateSummary: boolean;
  /** 是否生成详细告警页 */
  generateAlertDetails: boolean;
}

/**
 * 日志配置
 */
export interface LoggingConfig {
  /** 日志级别 */
  level: 'error' | 'warn' | 'info' | 'debug';
  /** 日志输出目录 */
  logDir: string;
  /** 是否输出到控制台 */
  consoleEnabled: boolean;
  /** 是否输出到文件 */
  fileEnabled: boolean;
  /** 日志文件名模式 */
  filePattern: string;
  /** 日志保留天数 */
  retentionDays: number;
}

/**
 * 系统配置
 */
export interface SystemConfig {
  /** 数据源配置 */
  dataSource: DataSourceConfig;
  /** 输出配置 */
  output: OutputConfig;
  /** 日志配置 */
  logging: LoggingConfig;
  /** 规则配置 */
  rules: RuleConfig;
  /** 告警级别阈值 */
  alertLevelThresholds: {
    /** 超过此数量的 critical 告警时发送警告 */
    criticalCountThreshold: number;
    /** 超过此数量的 warning 告警时发送警告 */
    warningCountThreshold: number;
  };
}

/**
 * 自定义规则接口（用于用户自定义规则）
 */
export interface CustomRule {
  /** 规则ID */
  id: string;
  /** 规则名称 */
  name: string;
  /** 规则描述 */
  description: string;
  /** 告警级别 */
  level: AlertLevel;
  /** 规则表达式（简单比较表达式） */
  expression: string;
  /** 是否启用 */
  enabled: boolean;
}

/**
 * 自定义规则配置
 */
export interface CustomRulesConfig {
  /** 自定义规则列表 */
  rules: CustomRule[];
}

/**
 * 配置验证错误
 */
export interface ConfigValidationError {
  field: string;
  message: string;
  value?: unknown;
}

/**
 * 配置验证结果
 */
export interface ConfigValidationResult {
  valid: boolean;
  errors: ConfigValidationError[];
}