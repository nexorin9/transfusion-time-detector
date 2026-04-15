/**
 * 默认配置值
 * 定义所有配置项的默认值
 */

import {
  SystemConfig,
  TimeWindowConfig,
  RulesEnabledConfig,
  SevereAbnormalConfig,
  RuleConfig,
  DataSourceConfig,
  OutputConfig,
  LoggingConfig,
  ConfigValidationResult,
  ConfigValidationError,
} from './types.js';

/**
 * 默认时间窗配置（毫秒）
 * - 最短采样时间窗：30分钟（输血结束后至少30分钟才能采样）
 * - 最长采样时间窗：24小时（输血结束后24小时内应完成采样）
 * - 输血反应容差：5分钟（反应时间比输血开始早5分钟内可接受）
 */
export const DEFAULT_TIME_WINDOWS: TimeWindowConfig = {
  minSpecimenWindowMs: 30 * 60 * 1000, // 30 minutes
  maxSpecimenWindowMs: 24 * 60 * 60 * 1000, // 24 hours
  reactionToleranceMs: 5 * 60 * 1000, // 5 minutes
};

/**
 * 默认规则启用配置（所有规则默认启用）
 */
export const DEFAULT_RULES_ENABLED: RulesEnabledConfig = {
  specimenBeforeTransfusion: true,
  reactionTimeReversed: true,
  specimenTimeWindowTooShort: true,
  severeAbnormalNoReaction: true,
  transfusionOverlap: true,
  specimenTimeExceedsLimit: true,
};

/**
 * 默认严重异常配置
 */
export const DEFAULT_SEVERE_ABNORMAL: SevereAbnormalConfig = {
  flags: ['H', 'L', 'HH', 'LL', 'CRITICAL', 'PANIC'],
  caseSensitive: false,
};

/**
 * 默认规则配置
 */
export const DEFAULT_RULE_CONFIG: RuleConfig = {
  timeWindows: DEFAULT_TIME_WINDOWS,
  rulesEnabled: DEFAULT_RULES_ENABLED,
  severeAbnormal: DEFAULT_SEVERE_ABNORMAL,
};

/**
 * 默认数据源配置
 */
export const DEFAULT_DATA_SOURCE: DataSourceConfig = {
  transfusionRecordsPath: './data/transfusion_records.csv',
  labResultsPath: './data/lab_results.csv',
  nursingRecordsPath: './data/nursing_records.csv',
  supportedFormats: ['csv', 'json', 'xlsx'],
};

/**
 * 默认输出配置
 */
export const DEFAULT_OUTPUT: OutputConfig = {
  htmlReportDir: './output/html',
  csvAlertDir: './output/csv',
  jsonAlertDir: './output/json',
  svgTimelineDir: './output/svg',
  generateSummary: true,
  generateAlertDetails: true,
};

/**
 * 默认日志配置
 */
export const DEFAULT_LOGGING: LoggingConfig = {
  level: 'info',
  logDir: './logs',
  consoleEnabled: true,
  fileEnabled: true,
  filePattern: 'transfusion-detector-{date}.log',
  retentionDays: 30,
};

/**
 * 获取默认系统配置
 */
export function getDefaultConfig(): SystemConfig {
  return {
    dataSource: { ...DEFAULT_DATA_SOURCE },
    output: { ...DEFAULT_OUTPUT },
    logging: { ...DEFAULT_LOGGING },
    rules: {
      timeWindows: { ...DEFAULT_TIME_WINDOWS },
      rulesEnabled: { ...DEFAULT_RULES_ENABLED },
      severeAbnormal: { ...DEFAULT_SEVERE_ABNORMAL },
    },
    alertLevelThresholds: {
      criticalCountThreshold: 10,
      warningCountThreshold: 50,
    },
  };
}

/**
 * 验证配置
 */
export function validateConfig(config: SystemConfig): ConfigValidationResult {
  const errors: ConfigValidationError[] = [];

  // 验证时间窗配置
  if (config.rules.timeWindows.minSpecimenWindowMs < 0) {
    errors.push({
      field: 'rules.timeWindows.minSpecimenWindowMs',
      message: '最短采样时间窗不能为负数',
      value: config.rules.timeWindows.minSpecimenWindowMs,
    });
  }

  if (config.rules.timeWindows.maxSpecimenWindowMs <= 0) {
    errors.push({
      field: 'rules.timeWindows.maxSpecimenWindowMs',
      message: '最长采样时间窗必须大于0',
      value: config.rules.timeWindows.maxSpecimenWindowMs,
    });
  }

  if (
    config.rules.timeWindows.maxSpecimenWindowMs <
    config.rules.timeWindows.minSpecimenWindowMs
  ) {
    errors.push({
      field: 'rules.timeWindows',
      message: '最长采样时间窗必须大于最短采样时间窗',
    });
  }

  if (config.rules.timeWindows.reactionToleranceMs < 0) {
    errors.push({
      field: 'rules.timeWindows.reactionToleranceMs',
      message: '输血反应容差时间不能为负数',
      value: config.rules.timeWindows.reactionToleranceMs,
    });
  }

  // 验证告警阈值
  if (config.alertLevelThresholds.criticalCountThreshold < 0) {
    errors.push({
      field: 'alertLevelThresholds.criticalCountThreshold',
      message: 'critical告警阈值不能为负数',
      value: config.alertLevelThresholds.criticalCountThreshold,
    });
  }

  if (config.alertLevelThresholds.warningCountThreshold < 0) {
    errors.push({
      field: 'alertLevelThresholds.warningCountThreshold',
      message: 'warning告警阈值不能为负数',
      value: config.alertLevelThresholds.warningCountThreshold,
    });
  }

  // 验证日志级别
  const validLogLevels = ['error', 'warn', 'info', 'debug'];
  if (!validLogLevels.includes(config.logging.level)) {
    errors.push({
      field: 'logging.level',
      message: `无效的日志级别，有效值为: ${validLogLevels.join(', ')}`,
      value: config.logging.level,
    });
  }

  // 验证日志保留天数
  if (config.logging.retentionDays < 1) {
    errors.push({
      field: 'logging.retentionDays',
      message: '日志保留天数必须至少为1',
      value: config.logging.retentionDays,
    });
  }

  // 验证严重异常标志
  if (
    !config.rules.severeAbnormal.flags ||
    config.rules.severeAbnormal.flags.length === 0
  ) {
    errors.push({
      field: 'rules.severeAbnormal.flags',
      message: '严重异常标志列表不能为空',
    });
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * 验证配置并抛出错误（如果无效）
 */
export function validateConfigOrThrow(config: SystemConfig): void {
  const result = validateConfig(config);
  if (!result.valid) {
    const errorMessages = result.errors
      .map((e) => `${e.field}: ${e.message}`)
      .join('; ');
    throw new Error(`配置验证失败: ${errorMessages}`);
  }
}