/**
 * HTML 报告生成器
 * 将检测结果输出为可读性高的可视化 HTML 报告
 */

import { Alert, DetectionResult } from '../rules/types.js';
import { TransfusionEvent, LabResult } from '../timeline/types.js';
import type { DataQualityReport } from '../validation/types.js';
import * as fs from 'fs';
import * as path from 'path';

export interface ReportData {
  generatedAt: string;
  version: string;
  stats: {
    totalEvents: number;
    totalLabs: number;
    criticalCount: number;
    warningCount: number;
    infoCount: number;
    totalAlerts: number;
  };
  dataQuality?: {
    overallScore: number;
    transfusionErrors: number;
    transfusionWarnings: number;
    labErrors: number;
    labWarnings: number;
    nursingErrors: number;
    nursingWarnings: number;
    totalErrors: number;
    totalWarnings: number;
  };
  alerts: SerializedAlert[];
  patients: PatientData[];
}

export interface SerializedAlert {
  id: string;
  type: string;
  level: string;
  title: string;
  description: string;
  patientId: string;
  transfusionIds: string[];
  specimenIds: string[];
  detectedAt: string;
  referenceTime: string;
  metadata?: Record<string, unknown>;
  llmSuggestion?: string;
}

export interface PatientData {
  patientId: string;
  transfusions: SerializedTransfusion[];
  labs: SerializedLab[];
  alertIds: string[];
}

export interface SerializedTransfusion {
  transfusionId: string;
  startTime: string;
  endTime: string;
  bloodProduct: string;
  volumeMl: number;
  reactionRecorded: boolean;
  reactionTime?: string;
  reactionType?: string;
}

export interface SerializedLab {
  specimenId: string;
  testItem: string;
  specimenTime: string;
  resultTime: string;
  resultValue: string;
  resultUnit: string;
  abnormalFlag: boolean;
}

export class ReportGenerator {
  private templatePath: string;
  private outputPath: string;

  constructor(templatePath: string, outputPath: string) {
    this.templatePath = templatePath;
    this.outputPath = outputPath;
  }

  /**
   * 生成完整 HTML 报告
   */
  async generateFullReport(
    detectionResult: DetectionResult,
    transfusionEvents: TransfusionEvent[],
    labResults: LabResult[],
    outputFile: string,
    dataQualityReport?: DataQualityReport,
    llmSuggestions?: Map<string, string>
  ): Promise<void> {
    // 序列化数据
    const reportData = this.serializeReportData(detectionResult, transfusionEvents, labResults, dataQualityReport, llmSuggestions);

    // 读取模板
    let template = await fs.promises.readFile(this.templatePath, 'utf-8');

    // 替换数据占位符
    template = template.replace('{{REPORT_DATA}}', JSON.stringify(reportData));

    // 确保输出目录存在
    const outputDir = path.dirname(outputFile);
    await fs.promises.mkdir(outputDir, { recursive: true });

    // 写入报告
    await fs.promises.writeFile(outputFile, template, 'utf-8');
  }

  /**
   * 生成告警摘要页面 HTML
   */
  generateAlertsPage(detectionResult: DetectionResult): string {
    const { alerts, criticalCount, warningCount, infoCount } = detectionResult;

    const html = `
<div class="section">
  <h2 class="section-title">告警摘要</h2>
  <div class="summary-cards">
    <div class="card critical">
      <div class="card-value">${criticalCount}</div>
      <div class="card-label">严重告警</div>
    </div>
    <div class="card warning">
      <div class="card-value">${warningCount}</div>
      <div class="card-label">警告告警</div>
    </div>
    <div class="card info">
      <div class="card-value">${infoCount}</div>
      <div class="card-label">提示告警</div>
    </div>
    <div class="card total">
      <div class="card-value">${alerts.length}</div>
      <div class="card-label">告警总数</div>
    </div>
  </div>
</div>
    `.trim();

    return html;
  }

  /**
   * 生成统计概览页面 HTML
   */
  generateSummaryPage(detectionResult: DetectionResult): string {
    const stats = {
      totalEvents: detectionResult.transfusionEventCount,
      totalLabs: detectionResult.labResultCount,
      criticalCount: detectionResult.criticalCount,
      warningCount: detectionResult.warningCount,
      infoCount: detectionResult.infoCount,
      executionTimeMs: detectionResult.executionTimeMs
    };

    const html = `
<div class="section">
  <h2 class="section-title">检测统计</h2>
  <div class="stats-grid">
    <div class="stat-item">
      <span class="stat-label">输血事件</span>
      <span class="stat-value">${stats.totalEvents}</span>
    </div>
    <div class="stat-item">
      <span class="stat-label">检验记录</span>
      <span class="stat-value">${stats.totalLabs}</span>
    </div>
    <div class="stat-item">
      <span class="stat-label">检测耗时</span>
      <span class="stat-value">${stats.executionTimeMs}ms</span>
    </div>
  </div>
</div>
    `.trim();

    return html;
  }

  /**
   * 生成时间线页面 HTML
   */
  generateTimelinePage(patientId: string, transfusionEvents: TransfusionEvent[], labResults: LabResult[]): string {
    const patientTransfusions = transfusionEvents.filter(e => e.patientId === patientId);
    const patientLabs = labResults.filter(r => r.patientId === patientId);

    // Sort by time
    patientTransfusions.sort((a, b) => a.startTime.getTime() - b.startTime.getTime());
    patientLabs.sort((a, b) => a.specimenTime.getTime() - b.specimenTime.getTime());

    // Generate SVG timeline
    const svg = this.generateSVGTimeline(patientTransfusions, patientLabs);

    const html = `
<div class="section">
  <h2 class="section-title">患者 ${patientId} 时间线</h2>
  <div class="timeline-container">
    ${svg}
  </div>
</div>
    `.trim();

    return html;
  }

  /**
   * 生成 SVG 时间线图
   */
  private generateSVGTimeline(
    transfusions: TransfusionEvent[],
    labs: LabResult[]
  ): string {
    if (transfusions.length === 0 && labs.length === 0) {
      return '<p class="empty-state">无事件数据</p>';
    }

    // Calculate time range
    const allTimes: Date[] = [];
    transfusions.forEach(t => {
      allTimes.push(t.startTime, t.endTime);
    });
    labs.forEach(l => {
      allTimes.push(l.specimenTime, l.resultTime);
    });

    if (allTimes.length === 0) {
      return '<p class="empty-state">无时间数据</p>';
    }

    const minTime = Math.min(...allTimes.map(d => d.getTime()));
    const maxTime = Math.max(...allTimes.map(d => d.getTime()));
    const timeRange = maxTime - minTime || 1;

    const width = 1000;
    const height = 300;
    const padding = 50;
    const timelineY = 150;
    const scale = (width - 2 * padding) / timeRange;

    const timeToX = (time: Date) => padding + (time.getTime() - minTime) * scale;

    let svg = `<svg class="timeline-svg" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">`;

    // Background
    svg += `<rect x="0" y="0" width="${width}" height="${height}" fill="#fafafa"/>`;

    // Timeline axis
    svg += `<line x1="${padding}" y1="${timelineY}" x2="${width - padding}" y2="${timelineY}" stroke="#333" stroke-width="2"/>`;

    // Time labels
    const numLabels = 5;
    for (let i = 0; i <= numLabels; i++) {
      const t = minTime + (timeRange * i) / numLabels;
      const x = timeToX(new Date(t));
      svg += `<line x1="${x}" y1="${timelineY - 5}" x2="${x}" y2="${timelineY + 5}" stroke="#333"/>`;
      svg += `<text x="${x}" y="${timelineY + 20}" text-anchor="middle" font-size="11" fill="#666">${this.formatTime(new Date(t))}</text>`;
    }

    // Transfusion events (bars)
    transfusions.forEach((t, idx) => {
      const x1 = timeToX(t.startTime);
      const x2 = timeToX(t.endTime);
      const barHeight = 30;
      const y = padding + idx * 40;

      svg += `<rect x="${x1}" y="${y}" width="${Math.max(x2 - x1, 10)}" height="${barHeight}" fill="#e74c3c" rx="4"/>`;
      svg += `<text x="${x1 + 5}" y="${y + 20}" font-size="11" fill="white" font-weight="bold">${t.bloodProduct}</text>`;
    });

    // Lab results (circles)
    labs.forEach((l, idx) => {
      const x = timeToX(l.specimenTime);
      const y = padding + (transfusions.length + idx) * 40;

      const fillColor = l.abnormalFlag ? '#f39c12' : '#27ae60';
      svg += `<circle cx="${x}" cy="${y + 15}" r="12" fill="${fillColor}" stroke="#fff" stroke-width="2"/>`;
      svg += `<text x="${x}" y="${y + 35}" text-anchor="middle" font-size="10" fill="#333">${l.testItem}</text>`;
    });

    svg += '</svg>';
    return svg;
  }

  /**
   * 格式化时间
   */
  private formatTime(date: Date): string {
    return date.toLocaleString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  /**
   * 序列化报告数据
   */
  private serializeReportData(
    detectionResult: DetectionResult,
    transfusionEvents: TransfusionEvent[],
    labResults: LabResult[],
    dataQualityReport?: DataQualityReport,
    llmSuggestions?: Map<string, string>
  ): ReportData {
    // Serialize alerts
    const serializedAlerts: SerializedAlert[] = detectionResult.alerts.map(alert => ({
      id: alert.id,
      type: alert.type,
      level: alert.level,
      title: alert.title,
      description: alert.description,
      patientId: alert.patientId,
      transfusionIds: alert.transfusionIds,
      specimenIds: alert.specimenIds,
      detectedAt: alert.detectedAt.toISOString(),
      referenceTime: alert.referenceTime.toISOString(),
      metadata: alert.metadata,
      llmSuggestion: llmSuggestions?.get(alert.id)
    }));

    // Group by patient
    const patientMap = new Map<string, PatientData>();

    // Add patient data
    const allPatientIds = new Set([
      ...transfusionEvents.map(e => e.patientId),
      ...labResults.map(r => r.patientId)
    ]);

    for (const patientId of allPatientIds) {
      const patientTransfusions = transfusionEvents.filter(e => e.patientId === patientId);
      const patientLabs = labResults.filter(r => r.patientId === patientId);
      const patientAlerts = serializedAlerts.filter(a => a.patientId === patientId);

      patientMap.set(patientId, {
        patientId,
        transfusions: patientTransfusions.map(t => ({
          transfusionId: t.transfusionId,
          startTime: t.startTime.toISOString(),
          endTime: t.endTime.toISOString(),
          bloodProduct: t.bloodProduct,
          volumeMl: t.volumeMl,
          reactionRecorded: t.reactionRecorded,
          reactionTime: t.reactionTime?.toISOString(),
          reactionType: t.reactionType
        })),
        labs: patientLabs.map(l => ({
          specimenId: l.specimenId,
          testItem: l.testItem,
          specimenTime: l.specimenTime.toISOString(),
          resultTime: l.resultTime.toISOString(),
          resultValue: l.resultValue,
          resultUnit: l.resultUnit,
          abnormalFlag: l.abnormalFlag
        })),
        alertIds: patientAlerts.map(a => a.id)
      });
    }

    // Serialize data quality report if present
    let dataQuality: ReportData['dataQuality'];
    if (dataQualityReport) {
      const totalErrors = dataQualityReport.transfusionSummary.errorCount +
        dataQualityReport.labSummary.errorCount +
        dataQualityReport.nursingSummary.errorCount;
      const totalWarnings = dataQualityReport.transfusionSummary.warningCount +
        dataQualityReport.labSummary.warningCount +
        dataQualityReport.nursingSummary.warningCount;

      dataQuality = {
        overallScore: dataQualityReport.overallScore,
        transfusionErrors: dataQualityReport.transfusionSummary.errorCount,
        transfusionWarnings: dataQualityReport.transfusionSummary.warningCount,
        labErrors: dataQualityReport.labSummary.errorCount,
        labWarnings: dataQualityReport.labSummary.warningCount,
        nursingErrors: dataQualityReport.nursingSummary.errorCount,
        nursingWarnings: dataQualityReport.nursingSummary.warningCount,
        totalErrors,
        totalWarnings
      };
    }

    return {
      generatedAt: new Date().toISOString(),
      version: '1.0.0',
      stats: {
        totalEvents: detectionResult.transfusionEventCount,
        totalLabs: detectionResult.labResultCount,
        criticalCount: detectionResult.criticalCount,
        warningCount: detectionResult.warningCount,
        infoCount: detectionResult.infoCount,
        totalAlerts: detectionResult.alerts.length
      },
      dataQuality,
      alerts: serializedAlerts,
      patients: Array.from(patientMap.values())
    };
  }
}
