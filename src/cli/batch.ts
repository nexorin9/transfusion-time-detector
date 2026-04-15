/**
 * 批量处理模块
 * 支持处理多个数据文件目录，生成合并报告
 */

import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { loadDataFiles } from '../loaders/index.js';
import { TimelineBuilder } from '../timeline/index.js';
import { RuleEngine } from '../rules/engine.js';
import { getDefaultConfig } from '../config/defaults.js';
import { exportAlerts } from '../exports/index.js';
import { ReportGenerator } from '../reports/generator.js';
import { logger } from '../logging/index.js';
import { loadJsonConfig } from '../config/loader.js';
import { CustomRulesConfig } from '../config/types.js';
import { validateAllData } from '../validation/index.js';
import { RawTransfusionRecord, RawLabRecord, RawNursingRecord, DataQualityReport } from '../validation/types.js';
import type { DetectionResult } from '../rules/types.js';
import type { TransfusionEvent, LabResult } from '../timeline/types.js';

export interface BatchResult {
  batchId: string;
  batchName: string;
  dataDir: string;
  detectionResult: DetectionResult;
  transfusionEvents: TransfusionEvent[];
  labResults: LabResult[];
  dataQualityReport?: DataQualityReport;
  outputDir: string;
  reportPath?: string;
  alertPaths?: {
    csv?: string;
    json?: string;
  };
}

export interface BatchProcessingOptions {
  directories: string[];
  outputRoot: string;
  config?: object;
  formats?: ('csv' | 'json' | 'excel')[];
  generateHtml?: boolean;
  templatePath?: string;
  strict?: boolean;
  skipValidation?: boolean;
  batchNames?: string[];
  /** 快速模式：使用流式加载和优化引擎 */
  fastMode?: boolean;
}

export interface BatchReportData {
  generatedAt: string;
  version: string;
  totalBatches: number;
  overallStats: {
    totalTransfusionEvents: number;
    totalLabResults: number;
    totalCritical: number;
    totalWarning: number;
    totalInfo: number;
    totalAlerts: number;
  };
  batches: BatchSummary[];
}

export interface BatchSummary {
  batchId: string;
  batchName: string;
  dataDir: string;
  transfusionCount: number;
  labCount: number;
  criticalCount: number;
  warningCount: number;
  infoCount: number;
  totalAlerts: number;
  dataQualityScore?: number;
  reportPath?: string;
}

/**
 * 批量处理器
 * 处理多个数据文件目录，生成合并报告
 */
export class BatchProcessor {
  private results: Map<string, BatchResult> = new Map();

  /**
   * 处理多个数据目录
   */
  async processBatch(options: BatchProcessingOptions): Promise<BatchReportData> {
    const {
      directories,
      outputRoot,
      formats = ['csv', 'json'],
      generateHtml = true,
      templatePath,
      strict = false,
      skipValidation = false,
      batchNames = [],
      fastMode = false,
    } = options;

    console.log('='.repeat(60));
    console.log('批量处理模式');
    console.log('='.repeat(60));
    console.log(`待处理目录数: ${directories.length}`);
    console.log(`输出根目录: ${outputRoot}`);
    console.log('');

    // 创建输出根目录
    const outputRootResolved = path.resolve(outputRoot);
    fs.mkdirSync(outputRootResolved, { recursive: true });

    // 并行处理每个目录（但限制并发数）
    const concurrencyLimit = 3;
    const batches: BatchSummary[] = [];
    let overallStats = {
      totalTransfusionEvents: 0,
      totalLabResults: 0,
      totalCritical: 0,
      totalWarning: 0,
      totalInfo: 0,
      totalAlerts: 0,
    };

    for (let i = 0; i < directories.length; i += concurrencyLimit) {
      const chunk = directories.slice(i, i + concurrencyLimit);
      const chunkPromises = chunk.map(async (dataDir, index) => {
        const batchIndex = i + index;
        const batchId = `batch_${batchIndex + 1}`;
        const batchName = batchNames[batchIndex] || path.basename(dataDir) || `批次${batchIndex + 1}`;

        console.log(`\n[${batchIndex + 1}/${directories.length}] 处理: ${batchName}`);
        console.log(`  数据目录: ${dataDir}`);

        const result = await this.processSingleBatch(
          batchId,
          batchName,
          dataDir,
          outputRootResolved,
          {
            formats,
            generateHtml,
            templatePath,
            strict,
            skipValidation,
            fastMode,
          }
        );

        this.results.set(batchId, result);
        return result;
      });

      const chunkResults = await Promise.all(chunkPromises);

      for (const result of chunkResults) {
        overallStats.totalTransfusionEvents += result.detectionResult.transfusionEventCount;
        overallStats.totalLabResults += result.detectionResult.labResultCount;
        overallStats.totalCritical += result.detectionResult.criticalCount;
        overallStats.totalWarning += result.detectionResult.warningCount;
        overallStats.totalInfo += result.detectionResult.infoCount;
        overallStats.totalAlerts += result.detectionResult.alerts.length;

        batches.push({
          batchId: result.batchId,
          batchName: result.batchName,
          dataDir: result.dataDir,
          transfusionCount: result.detectionResult.transfusionEventCount,
          labCount: result.detectionResult.labResultCount,
          criticalCount: result.detectionResult.criticalCount,
          warningCount: result.detectionResult.warningCount,
          infoCount: result.detectionResult.infoCount,
          totalAlerts: result.detectionResult.alerts.length,
          dataQualityScore: result.dataQualityReport?.overallScore,
          reportPath: result.reportPath,
        });
      }
    }

    // 生成合并报告
    const batchReportData: BatchReportData = {
      generatedAt: new Date().toISOString(),
      version: '1.0.0',
      totalBatches: directories.length,
      overallStats,
      batches,
    };

    // 保存合并报告数据
    const mergedReportPath = path.join(outputRootResolved, 'batch_report.json');
    fs.writeFileSync(mergedReportPath, JSON.stringify(batchReportData, null, 2));

    console.log('\n' + '='.repeat(60));
    console.log('批量处理完成');
    console.log('='.repeat(60));
    console.log(`总输血事件: ${overallStats.totalTransfusionEvents}`);
    console.log(`总检验记录: ${overallStats.totalLabResults}`);
    console.log(`Critical: ${overallStats.totalCritical}`);
    console.log(`Warning: ${overallStats.totalWarning}`);
    console.log(`Info: ${overallStats.totalInfo}`);
    console.log(`总告警数: ${overallStats.totalAlerts}`);
    console.log(`\n合并报告: ${mergedReportPath}`);
    console.log('='.repeat(60));

    return batchReportData;
  }

  /**
   * 处理单个数据目录
   */
  private async processSingleBatch(
    batchId: string,
    batchName: string,
    dataDir: string,
    outputRoot: string,
    options: {
      formats?: ('csv' | 'json' | 'excel')[];
      generateHtml?: boolean;
      templatePath?: string;
      strict?: boolean;
      skipValidation?: boolean;
      fastMode?: boolean;
    }
  ): Promise<BatchResult> {
    const { formats = ['csv', 'json'], generateHtml = true, templatePath, strict = false, skipValidation = false, fastMode = false } = options;

    // 验证数据目录
    if (!fs.existsSync(dataDir)) {
      throw new Error(`数据目录不存在: ${dataDir}`);
    }

    // 创建批次输出目录
    const batchOutputDir = path.join(outputRoot, batchId);
    fs.mkdirSync(batchOutputDir, { recursive: true });

    // 加载数据（快速模式下使用流式加载优化大文件处理）
    const loadedData = await loadDataFiles(dataDir, { fastMode });

    if (loadedData.transfusion.length === 0 && loadedData.lab.length === 0) {
      logger.warn(`批次 ${batchId} 未找到任何输血或检验记录，跳过`);
      return {
        batchId,
        batchName,
        dataDir,
        detectionResult: {
          alerts: [],
          transfusionEventCount: 0,
          labResultCount: 0,
          criticalCount: 0,
          warningCount: 0,
          infoCount: 0,
          executionTimeMs: 0,
        },
        transfusionEvents: [],
        labResults: [],
        outputDir: batchOutputDir,
      };
    }

    // 数据验证
    let dataQualityReport: DataQualityReport | undefined;
    if (!skipValidation) {
      dataQualityReport = await validateAllData(
        loadedData.transfusion as unknown as RawTransfusionRecord[],
        loadedData.lab as unknown as RawLabRecord[],
        loadedData.nursing as unknown as RawNursingRecord[]
      );

      const errorCount = dataQualityReport.transfusionSummary.errorCount +
        dataQualityReport.labSummary.errorCount +
        dataQualityReport.nursingSummary.errorCount;

      if (strict && errorCount > 0) {
        throw new Error(`[STRICT模式] 批次 ${batchId} 发现 ${errorCount} 个数据错误，检测终止`);
      }
    }

    // 构建时间轴
    const timelineBuilder = new TimelineBuilder();
    timelineBuilder.addTransfusionRecords(loadedData.transfusion);
    timelineBuilder.addLabResults(loadedData.lab);
    timelineBuilder.addNursingRecords(loadedData.nursing);

    const transfusionEvents = timelineBuilder
      .getEventsByType('transfusion')
      .map(e => e.data as any);

    const labResults = timelineBuilder
      .getEventsByType('lab')
      .map(e => e.data as any);

    // 执行检测
    const ruleEngine = new RuleEngine({
      ruleConfig: {
        rulesEnabled: undefined,
        timeWindows: undefined,
      },
      enableAll: true,
    });

    const detectionResult = ruleEngine.detect(transfusionEvents, labResults);

    // 导出告警
    let alertPaths: { csv?: string; json?: string } = {};
    const exportFormats = formats.filter(f => f !== 'excel');
    if (exportFormats.length > 0) {
      const exportResult = await exportAlerts(detectionResult.alerts, {
        outputDir: path.join(batchOutputDir, 'alerts'),
        formats: exportFormats,
      });
      alertPaths = {
        csv: exportResult.csvPath,
        json: exportResult.jsonPath,
      };
    }

    // 生成 HTML 报告
    let reportPath: string | undefined;
    if (generateHtml) {
      const defaultTemplatePath = templatePath || path.resolve(
        path.dirname(fileURLToPath(import.meta.url)),
        '../reports/templates/report.html'
      );

      const reportGenerator = new ReportGenerator(defaultTemplatePath, path.join(batchOutputDir, 'html'));
      const htmlOutputPath = path.join(batchOutputDir, 'html', 'index.html');

      await reportGenerator.generateFullReport(
        detectionResult,
        transfusionEvents,
        labResults,
        htmlOutputPath,
        dataQualityReport
      );

      reportPath = htmlOutputPath;
    }

    logger.info(`批次 ${batchId} 处理完成`, {
      transfusionEvents: detectionResult.transfusionEventCount,
      labResults: detectionResult.labResultCount,
      alerts: detectionResult.alerts.length,
    });

    return {
      batchId,
      batchName,
      dataDir,
      detectionResult,
      transfusionEvents,
      labResults,
      dataQualityReport,
      outputDir: batchOutputDir,
      reportPath,
      alertPaths,
    };
  }

  /**
   * 获取所有批次结果
   */
  getResults(): Map<string, BatchResult> {
    return this.results;
  }

  /**
   * 获取指定批次结果
   */
  getResult(batchId: string): BatchResult | undefined {
    return this.results.get(batchId);
  }
}

/**
 * 生成批量处理概览 HTML 报告
 */
export async function generateBatchOverviewReport(
  batchReportData: BatchReportData,
  outputPath: string
): Promise<void> {
  const template = `
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>批量检测报告概览</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      background: #f5f7fa;
      color: #333;
      padding: 20px;
    }
    .header {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      padding: 30px;
      border-radius: 12px;
      margin-bottom: 30px;
    }
    .header h1 { font-size: 28px; margin-bottom: 10px; }
    .header .meta { opacity: 0.9; font-size: 14px; }
    .stats-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 20px;
      margin-bottom: 30px;
    }
    .stat-card {
      background: white;
      padding: 24px;
      border-radius: 12px;
      box-shadow: 0 2px 12px rgba(0,0,0,0.08);
    }
    .stat-card.critical { border-left: 4px solid #e74c3c; }
    .stat-card.warning { border-left: 4px solid #f39c12; }
    .stat-card.info { border-left: 4px solid #3498db; }
    .stat-card.total { border-left: 4px solid #27ae60; }
    .stat-card .value { font-size: 36px; font-weight: bold; color: #2c3e50; }
    .stat-card .label { font-size: 14px; color: #7f8c8d; margin-top: 8px; }
    .batch-list {
      background: white;
      border-radius: 12px;
      box-shadow: 0 2px 12px rgba(0,0,0,0.08);
      overflow: hidden;
    }
    .batch-item {
      padding: 20px 24px;
      border-bottom: 1px solid #ecf0f1;
      display: flex;
      justify-content: space-between;
      align-items: center;
      transition: background 0.2s;
    }
    .batch-item:last-child { border-bottom: none; }
    .batch-item:hover { background: #f8f9fa; }
    .batch-info h3 { font-size: 18px; margin-bottom: 4px; }
    .batch-info .path { font-size: 12px; color: #7f8c8d; }
    .batch-stats {
      display: flex;
      gap: 24px;
      font-size: 14px;
    }
    .batch-stat { text-align: center; }
    .batch-stat .num { font-size: 20px; font-weight: bold; }
    .batch-stat .num.critical { color: #e74c3c; }
    .batch-stat .num.warning { color: #f39c12; }
    .batch-stat .num.info { color: #3498db; }
    .batch-stat .lbl { color: #7f8c8d; font-size: 12px; }
    .view-link {
      background: #667eea;
      color: white;
      padding: 8px 16px;
      border-radius: 6px;
      text-decoration: none;
      font-size: 14px;
      transition: background 0.2s;
    }
    .view-link:hover { background: #764ba2; }
    .batch-selector {
      background: white;
      padding: 20px;
      border-radius: 12px;
      margin-bottom: 20px;
      box-shadow: 0 2px 12px rgba(0,0,0,0.08);
    }
    .batch-selector select {
      width: 100%;
      padding: 12px;
      font-size: 16px;
      border: 2px solid #ecf0f1;
      border-radius: 8px;
      background: white;
      cursor: pointer;
    }
    .batch-selector select:focus {
      outline: none;
      border-color: #667eea;
    }
    .iframe-container {
      background: white;
      border-radius: 12px;
      box-shadow: 0 2px 12px rgba(0,0,0,0.08);
      overflow: hidden;
      margin-top: 20px;
    }
    .iframe-container iframe {
      width: 100%;
      height: 800px;
      border: none;
    }
    .no-report {
      text-align: center;
      padding: 60px;
      color: #7f8c8d;
    }
  </style>
</head>
<body>
  <div class="header">
    <h1>批量检测报告概览</h1>
    <div class="meta">生成时间: ${batchReportData.generatedAt} | 批次总数: ${batchReportData.totalBatches}</div>
  </div>

  <div class="stats-grid">
    <div class="stat-card critical">
      <div class="value">${batchReportData.overallStats.totalCritical}</div>
      <div class="label">严重告警 Critical</div>
    </div>
    <div class="stat-card warning">
      <div class="value">${batchReportData.overallStats.totalWarning}</div>
      <div class="label">警告告警 Warning</div>
    </div>
    <div class="stat-card info">
      <div class="value">${batchReportData.overallStats.totalInfo}</div>
      <div class="label">提示告警 Info</div>
    </div>
    <div class="stat-card total">
      <div class="value">${batchReportData.overallStats.totalAlerts}</div>
      <div class="label">告警总数</div>
    </div>
  </div>

  <div class="batch-selector">
    <select id="batchSelect" onchange="showBatchReport(this.value)">
      <option value="">-- 选择批次查看详情 --</option>
      ${batchReportData.batches.map((b, i) => `
        <option value="${b.batchId}">${i + 1}. ${b.batchName} (${b.dataDir})</option>
      `).join('')}
    </select>
  </div>

  <div class="iframe-container" id="reportContainer">
    <div class="no-report">请从上方选择一个批次查看详细报告</div>
  </div>

  <div class="batch-list">
    <div class="batch-item" style="background: #f8f9fa; font-weight: bold;">
      <div class="batch-info">
        <h3>批次名称</h3>
        <div class="path">数据目录</div>
      </div>
      <div class="batch-stats">
        <div class="batch-stat"><div class="num">输血</div><div class="lbl">事件数</div></div>
        <div class="batch-stat"><div class="num">检验</div><div class="lbl">记录数</div></div>
        <div class="batch-stat"><div class="num critical">严重</div><div class="lbl">Critical</div></div>
        <div class="batch-stat"><div class="num warning">警告</div><div class="lbl">Warning</div></div>
        <div class="batch-stat"><div class="num info">提示</div><div class="lbl">Info</div></div>
        <div class="batch-stat" style="min-width: 80px;"></div>
      </div>
    </div>
    ${batchReportData.batches.map((b, i) => `
      <div class="batch-item">
        <div class="batch-info">
          <h3>${i + 1}. ${b.batchName}</h3>
          <div class="path">${b.dataDir}</div>
        </div>
        <div class="batch-stats">
          <div class="batch-stat"><div class="num">${b.transfusionCount}</div><div class="lbl">输血</div></div>
          <div class="batch-stat"><div class="num">${b.labCount}</div><div class="lbl">检验</div></div>
          <div class="batch-stat"><div class="num critical">${b.criticalCount}</div><div class="lbl">严重</div></div>
          <div class="batch-stat"><div class="num warning">${b.warningCount}</div><div class="lbl">警告</div></div>
          <div class="batch-stat"><div class="num info">${b.infoCount}</div><div class="lbl">提示</div></div>
          <div>
            ${b.reportPath ? `<a href="${b.batchId}/html/index.html" class="view-link" target="_blank">查看报告</a>` : '<span style="color:#999">无报告</span>'}
          </div>
        </div>
      </div>
    `).join('')}
  </div>

  <script>
    const batchData = ${JSON.stringify(batchReportData)};

    function showBatchReport(batchId) {
      const container = document.getElementById('reportContainer');
      if (!batchId) {
        container.innerHTML = '<div class="no-report">请从上方选择一个批次查看详细报告</div>';
        return;
      }

      const batch = batchData.batches.find(b => b.batchId === batchId);
      if (batch && batch.reportPath) {
        container.innerHTML = '<iframe src="' + batch.batchId + '/html/index.html"></iframe>';
      } else {
        container.innerHTML = '<div class="no-report">该批次暂无详细报告</div>';
      }
    }
  </script>
</body>
</html>
  `;

  const outputDir = path.dirname(outputPath);
  await fs.promises.mkdir(outputDir, { recursive: true });
  await fs.promises.writeFile(outputPath, template, 'utf-8');
}