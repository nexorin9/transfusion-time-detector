/**
 * 输血-检验时间序矛盾检测引擎
 * 主程序入口
 *
 * 提供核心模块导出和 CLI 入口
 */

import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

// 导入类型
import type { TransfusionEvent, LabResult, NursingEvent, TimelineEvent } from './timeline/types.js';
import type { Alert, AlertLevel, DetectionResult, DetectionRule } from './rules/types.js';
import type { ReportData, SerializedAlert, PatientData } from './reports/generator.js';
import type { ExportOptions, ExportResult } from './exports/index.js';
import type { SystemConfig } from './config/types.js';
import type { DataQualityReport, RawTransfusionRecord, RawLabRecord, RawNursingRecord } from './validation/types.js';

// 重新导出所有核心模块
export { loadDataFiles } from './loaders/index.js';
export { TimelineBuilder } from './timeline/index.js';
export type { TransfusionEvent, LabResult, NursingEvent, TimelineEvent };
export { RuleEngine } from './rules/engine.js';
export type { Alert, AlertLevel, DetectionResult, DetectionRule };
export { ReportGenerator } from './reports/generator.js';
export type { ReportData, SerializedAlert, PatientData };
export { exportAlerts } from './exports/index.js';
export type { ExportOptions, ExportResult };
export { getDefaultConfig, validateConfig } from './config/defaults.js';
import { getDefaultConfig } from './config/defaults.js';
export type { SystemConfig };

// 数据验证模块
export { validateAllData } from './validation/index.js';
export type { DataQualityReport } from './validation/types.js';

// 导入CLI
import { Command } from 'commander';
import { detectCommand } from './cli/commands/detect.js';
import { reportCommand } from './cli/commands/report.js';
import { configCommand } from './cli/commands/config.js';

/**
 * 加载数据文件
 * @param dataDir 数据目录路径
 * @returns 包含输血记录、检验记录、护理记录的对象
 */
export async function loadData(dataDir: string): Promise<{
  transfusion: Record<string, string>[];
  lab: Record<string, string>[];
  nursing: Record<string, string>[];
}> {
  const { loadDataFiles } = await import('./loaders/index.js');
  return loadDataFiles(dataDir);
}

/**
 * 构建时间轴
 * @param transfusionRecords 输血记录数组
 * @param labResults 检验记录数组
 * @param nursingRecords 护理记录数组
 * @returns TimelineBuilder 实例
 */
export async function buildTimeline(
  transfusionRecords: Record<string, string>[],
  labResults: Record<string, string>[],
  nursingRecords: Record<string, string>[] = []
): Promise<import('./timeline/index.js').TimelineBuilder> {
  const { TimelineBuilder } = await import('./timeline/index.js');
  const builder = new TimelineBuilder();
  builder.addTransfusionRecords(transfusionRecords);
  builder.addLabResults(labResults);
  if (nursingRecords.length > 0) {
    builder.addNursingRecords(nursingRecords);
  }
  return builder;
}

/**
 * 执行矛盾检测
 * @param transfusionEvents 输血事件数组
 * @param labResults 检验结果数组
 * @param config 系统配置
 * @returns 检测结果
 */
export async function runDetection(
  transfusionEvents: TransfusionEvent[],
  labResults: LabResult[],
  config?: SystemConfig
): Promise<DetectionResult> {
  const { RuleEngine } = await import('./rules/engine.js');
  const defaultConfig = getDefaultConfig();

  const ruleEngine = new RuleEngine({
    ruleConfig: {
      rulesEnabled: config?.rules?.rulesEnabled ?? defaultConfig.rules?.rulesEnabled,
      timeWindows: config?.rules?.timeWindows ?? defaultConfig.rules?.timeWindows,
      severeAbnormalFlags: config?.rules?.severeAbnormal?.flags,
    },
    enableAll: true,
  });

  return ruleEngine.detect(transfusionEvents, labResults);
}

/**
 * 生成报告
 * @param detectionResult 检测结果
 * @param transfusionEvents 输血事件数组
 * @param labResults 检验结果数组
 * @param outputPath 输出文件路径
 * @param templatePath HTML模板路径
 * @param dataQualityReport 数据质量报告（可选）
 */
export async function generateReports(
  detectionResult: DetectionResult,
  transfusionEvents: TransfusionEvent[],
  labResults: LabResult[],
  outputPath: string,
  templatePath?: string,
  dataQualityReport?: DataQualityReport
): Promise<void> {
  const { ReportGenerator } = await import('./reports/generator.js');

  // 获取模板路径
  const defaultTemplatePath = templatePath || path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    'reports/templates/report.html'
  );

  const reportGenerator = new ReportGenerator(defaultTemplatePath, path.dirname(outputPath));
  await reportGenerator.generateFullReport(
    detectionResult,
    transfusionEvents,
    labResults,
    outputPath,
    dataQualityReport
  );
}

/**
 * 完整检测流程
 * 加载数据 → 数据验证 → 构建时间轴 → 执行检测 → 生成报告
 */
export async function runFullPipeline(
  dataDir: string,
  outputDir: string,
  options: {
    config?: SystemConfig;
    formats?: ('csv' | 'json' | 'excel')[];
    generateHtml?: boolean;
    templatePath?: string;
    strict?: boolean;  // 严格模式：数据质量问题强制阻断
    skipValidation?: boolean;  // 跳过数据验证
  } = {}
): Promise<{
  detectionResult: DetectionResult;
  transfusionEvents: TransfusionEvent[];
  labResults: LabResult[];
  dataQualityReport?: DataQualityReport;
}> {
  const {
    formats = ['csv', 'json'],
    generateHtml = true,
    templatePath,
    strict = false,
    skipValidation = false,
  } = options;

  // 1. 加载数据
  const loadedData = await loadData(dataDir);

  if (loadedData.transfusion.length === 0 && loadedData.lab.length === 0) {
    throw new Error('未找到任何输血或检验记录');
  }

  // 1.5 数据验证（可选）
  let dataQualityReport: DataQualityReport | undefined;
  if (!skipValidation) {
    const { validateAllData } = await import('./validation/index.js');
    dataQualityReport = await validateAllData(
      loadedData.transfusion as unknown as RawTransfusionRecord[],
      loadedData.lab as unknown as RawLabRecord[],
      loadedData.nursing as unknown as RawNursingRecord[]
    );

    // 检查数据质量
    const errorCount = dataQualityReport.transfusionSummary.errorCount +
      dataQualityReport.labSummary.errorCount +
      dataQualityReport.nursingSummary.errorCount;

    if (errorCount > 0) {
      const errorMsg = `数据质量问题: ${errorCount} 个错误（输血: ${dataQualityReport.transfusionSummary.errorCount}, 检验: ${dataQualityReport.labSummary.errorCount}, 护理: ${dataQualityReport.nursingSummary.errorCount}）`;
      if (strict) {
        throw new Error(`[STRICT模式] ${errorMsg}，检测终止。请先修复数据问题。`);
      } else {
        console.warn(`警告: ${errorMsg}，但继续检测...`);
      }
    }

    const totalIssues = dataQualityReport.transfusionSummary.warningCount +
      dataQualityReport.labSummary.warningCount +
      dataQualityReport.nursingSummary.warningCount;
    if (totalIssues > 0 && !strict) {
      console.warn(`数据质量问题: ${totalIssues} 个警告（可通过 --strict 模式阻断）`);
    }
  }

  // 2. 构建时间轴
  const timelineBuilder = new (await import('./timeline/index.js')).TimelineBuilder();
  timelineBuilder.addTransfusionRecords(loadedData.transfusion);
  timelineBuilder.addLabResults(loadedData.lab);
  timelineBuilder.addNursingRecords(loadedData.nursing);

  const transfusionEvents = timelineBuilder
    .getEventsByType('transfusion')
    .map(e => e.data as any);
  const labResults = timelineBuilder
    .getEventsByType('lab')
    .map(e => e.data as any);

  // 3. 执行检测
  const detectionResult = await runDetection(transfusionEvents, labResults, options.config);

  // 4. 生成报告
  const outputPath = path.join(outputDir, 'html', 'index.html');
  await fs.promises.mkdir(path.dirname(outputPath), { recursive: true });

  if (generateHtml) {
    await generateReports(detectionResult, transfusionEvents, labResults, outputPath, templatePath, dataQualityReport);
  }

  // 5. 导出告警
  if (formats.length > 0) {
    const { exportAlerts } = await import('./exports/index.js');
    await exportAlerts(detectionResult.alerts, {
      outputDir: path.join(outputDir, 'alerts'),
      formats: formats.filter(f => f !== 'excel') as ('csv' | 'json')[],
    });
  }

  return { detectionResult, transfusionEvents, labResults, dataQualityReport };
}

/**
 * CLI 程序入口
 * 当直接运行 node dist/index.js 时触发
 */
function main(): void {
  const program = new Command();

  program
    .name('transfusion-detector')
    .description('输血-检验时间序矛盾检测引擎\n将输血事件时间轴与检验结果时间点对齐，检测时间序矛盾')
    .version('1.0.0');

  // 注册命令
  detectCommand(program);
  reportCommand(program);
  configCommand(program);

  program.parse(process.argv);
}

// 如果是直接运行此文件
const isMainModule = process.argv[1] && (
  fileURLToPath(import.meta.url).endsWith(process.argv[1].replace(/^file:\/\//, '')) ||
  process.argv[1].endsWith('index.js')
);

if (isMainModule || process.argv[1]?.includes('index.js')) {
  main();
}

// 导出 main 函数供外部调用
export { main };
