/**
 * 配置加载模块
 * 从 JSON 文件和环境变量加载配置
 */

import * as fs from 'fs';
import * as path from 'path';
import { SystemConfig, CustomRulesConfig, ConfigValidationResult } from './types.js';
import { getDefaultConfig } from './defaults.js';
import { validateConfig } from './defaults.js';

/**
 * 从文件加载 JSON 配置
 */
export function loadJsonConfig<T>(filePath: string): T {
  if (!fs.existsSync(filePath)) {
    throw new Error(`配置文件不存在: ${filePath}`);
  }

  const content = fs.readFileSync(filePath, 'utf-8');
  try {
    return JSON.parse(content) as T;
  } catch (error) {
    throw new Error(`配置文件解析失败: ${filePath}, 错误: ${error}`);
  }
}

/**
 * 从环境变量加载配置
 */
export function loadFromEnv(): Partial<SystemConfig> {
  const envConfig: Partial<SystemConfig> = {};

  // 数据源配置
  if (process.env.DATA_DIR) {
    envConfig.dataSource = {
      transfusionRecordsPath: path.join(process.env.DATA_DIR, 'transfusion_records.csv'),
      labResultsPath: path.join(process.env.DATA_DIR, 'lab_results.csv'),
      nursingRecordsPath: process.env.NURSING_RECORDS_PATH,
      supportedFormats: ['csv', 'json', 'xlsx'],
    };
  }

  // 输出配置
  if (process.env.OUTPUT_DIR) {
    envConfig.output = {
      htmlReportDir: path.join(process.env.OUTPUT_DIR, 'html'),
      csvAlertDir: path.join(process.env.OUTPUT_DIR, 'csv'),
      jsonAlertDir: path.join(process.env.OUTPUT_DIR, 'json'),
      svgTimelineDir: path.join(process.env.OUTPUT_DIR, 'svg'),
      generateSummary: true,
      generateAlertDetails: true,
    };
  }

  // 日志配置
  if (process.env.LOG_LEVEL) {
    envConfig.logging = {
      level: process.env.LOG_LEVEL as 'error' | 'warn' | 'info' | 'debug',
      logDir: process.env.LOG_DIR || 'logs',
      consoleEnabled: process.env.LOG_CONSOLE !== 'false',
      fileEnabled: process.env.LOG_FILE !== 'false',
      filePattern: 'transfusion-detector-{date}.log',
      retentionDays: 30,
    };
  }

  return envConfig;
}

/**
 * 合并配置（环境变量优先级高于文件）
 */
export function mergeConfig(
  baseConfig: SystemConfig,
  envConfig: Partial<SystemConfig>
): SystemConfig {
  return {
    ...baseConfig,
    ...envConfig,
    dataSource: envConfig.dataSource
      ? { ...baseConfig.dataSource, ...envConfig.dataSource }
      : baseConfig.dataSource,
    output: envConfig.output
      ? { ...baseConfig.output, ...envConfig.output }
      : baseConfig.output,
    logging: envConfig.logging
      ? { ...baseConfig.logging, ...envConfig.logging }
      : baseConfig.logging,
    rules: envConfig.rules
      ? {
          ...baseConfig.rules,
          timeWindows: envConfig.rules.timeWindows
            ? { ...baseConfig.rules.timeWindows, ...envConfig.rules.timeWindows }
            : baseConfig.rules.timeWindows,
          rulesEnabled: envConfig.rules.rulesEnabled
            ? { ...baseConfig.rules.rulesEnabled, ...envConfig.rules.rulesEnabled }
            : baseConfig.rules.rulesEnabled,
          severeAbnormal: envConfig.rules.severeAbnormal
            ? { ...baseConfig.rules.severeAbnormal, ...envConfig.rules.severeAbnormal }
            : baseConfig.rules.severeAbnormal,
        }
      : baseConfig.rules,
  };
}

/**
 * 加载配置文件
 */
export function loadConfig(
  configPath?: string,
  customRulesPath?: string
): {
  config: SystemConfig;
  customRules?: CustomRulesConfig;
  validation: ConfigValidationResult;
} {
  // 获取默认配置
  const defaultConfig = getDefaultConfig();

  // 加载文件配置（如果指定）
  let fileConfig: Partial<SystemConfig> = {};
  if (configPath) {
    fileConfig = loadJsonConfig<Partial<SystemConfig>>(configPath);
  }

  // 加载环境变量配置
  const envConfig = loadFromEnv();

  // 合并配置
  let config = mergeConfig(defaultConfig, fileConfig);
  config = mergeConfig(config, envConfig);

  // 加载自定义规则（如果指定）
  let customRules: CustomRulesConfig | undefined;
  if (customRulesPath) {
    customRules = loadJsonConfig<CustomRulesConfig>(customRulesPath);
  }

  // 验证配置
  const validation = validateConfig(config);

  return { config, customRules, validation };
}

/**
 * 保存配置到文件
 */
export function saveConfig(config: SystemConfig, outputPath: string): void {
  const content = JSON.stringify(config, null, 2);
  fs.writeFileSync(outputPath, content, 'utf-8');
}

/**
 * 创建默认配置文件
 */
export function createDefaultConfigFile(outputPath: string): void {
  const defaultConfig = getDefaultConfig();
  saveConfig(defaultConfig, outputPath);
}

/**
 * 从现有配置创建 .env.example
 */
export function createEnvExample(): string {
  return `# 数据目录
DATA_DIR=./data

# 护理记录（可选）
NURSING_RECORDS_PATH=./data/nursing_records.csv

# 输出目录
OUTPUT_DIR=./output

# 日志配置
LOG_LEVEL=info
LOG_DIR=./logs
LOG_CONSOLE=true
LOG_FILE=true
`;
}