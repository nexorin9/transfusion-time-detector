/**
 * 报告生成器测试
 */

import { ReportGenerator } from '../generator.js';
import { DetectionResult, Alert, AlertType, AlertLevel } from '../../rules/types.js';
import { TransfusionEvent, LabResult } from '../../timeline/types.js';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe('ReportGenerator', () => {
  const templatePath = path.join(__dirname, '../templates/report.html');
  const outputDir = path.join(__dirname, '../../../../test-output');
  const outputPath = path.join(outputDir, 'test-report.html');

  // Mock detection result
  const mockAlerts: Alert[] = [
    {
      id: 'alert-001',
      type: 'specimen_before_transfusion' as AlertType,
      level: 'critical' as AlertLevel,
      title: '检验采样在输血前',
      description: '检验采样时间早于输血开始时间',
      patientId: 'P001',
      transfusionIds: ['TR001'],
      specimenIds: ['LB001'],
      detectedAt: new Date('2024-01-15T10:30:00'),
      referenceTime: new Date('2024-01-15T10:30:00')
    },
    {
      id: 'alert-002',
      type: 'specimen_time_window_too_short' as AlertType,
      level: 'warning' as AlertLevel,
      title: '采样时间窗过短',
      description: '输血结束后30分钟内进行采样',
      patientId: 'P002',
      transfusionIds: ['TR002'],
      specimenIds: ['LB002'],
      detectedAt: new Date('2024-01-15T11:00:00'),
      referenceTime: new Date('2024-01-15T11:00:00')
    }
  ];

  const mockDetectionResult: DetectionResult = {
    alerts: mockAlerts,
    criticalCount: 1,
    warningCount: 1,
    infoCount: 0,
    executionTimeMs: 125,
    transfusionEventCount: 10,
    labResultCount: 20
  };

  const mockTransfusions: TransfusionEvent[] = [
    {
      patientId: 'P001',
      transfusionId: 'TR001',
      startTime: new Date('2024-01-15T09:00:00'),
      endTime: new Date('2024-01-15T11:00:00'),
      bloodProduct: '红细胞悬液',
      volumeMl: 200,
      reactionRecorded: false
    },
    {
      patientId: 'P002',
      transfusionId: 'TR002',
      startTime: new Date('2024-01-15T08:00:00'),
      endTime: new Date('2024-01-15T10:00:00'),
      bloodProduct: '血浆',
      volumeMl: 150,
      reactionRecorded: true,
      reactionTime: new Date('2024-01-15T09:30:00'),
      reactionType: '轻度发热'
    }
  ];

  const mockLabs: LabResult[] = [
    {
      patientId: 'P001',
      specimenId: 'LB001',
      testItem: '血常规',
      specimenTime: new Date('2024-01-15T08:00:00'),
      resultTime: new Date('2024-01-15T10:00:00'),
      resultValue: '12.5',
      resultUnit: 'g/dL',
      abnormalFlag: false
    },
    {
      patientId: 'P002',
      specimenId: 'LB002',
      testItem: '肝功能',
      specimenTime: new Date('2024-01-15T10:20:00'),
      resultTime: new Date('2024-01-15T12:00:00'),
      resultValue: '45',
      resultUnit: 'U/L',
      abnormalFlag: true
    }
  ];

  describe('generateFullReport', () => {
    it('should generate HTML report file', async () => {
      const generator = new ReportGenerator(templatePath, outputDir);

      await generator.generateFullReport(
        mockDetectionResult,
        mockTransfusions,
        mockLabs,
        outputPath
      );

      // Check file exists
      expect(fs.existsSync(outputPath)).toBe(true);

      // Check file content
      const content = fs.readFileSync(outputPath, 'utf-8');
      expect(content).toContain('输血-检验时间序矛盾检测报告');
      expect(content).toContain('P001');
      expect(content).toContain('critical');
    });

    it('should include all alerts in report', async () => {
      const generator = new ReportGenerator(templatePath, outputDir);

      await generator.generateFullReport(
        mockDetectionResult,
        mockTransfusions,
        mockLabs,
        outputPath
      );

      const content = fs.readFileSync(outputPath, 'utf-8');
      expect(content).toContain('alert-001');
      expect(content).toContain('alert-002');
    });
  });

  describe('generateAlertsPage', () => {
    it('should generate alerts summary HTML', () => {
      const generator = new ReportGenerator(templatePath, outputDir);
      const html = generator.generateAlertsPage(mockDetectionResult);

      expect(html).toContain('严重告警');
      expect(html).toContain('1'); // critical count
      expect(html).toContain('警告告警');
      expect(html).toContain('1'); // warning count
    });
  });

  describe('generateSummaryPage', () => {
    it('should generate summary HTML', () => {
      const generator = new ReportGenerator(templatePath, outputDir);
      const html = generator.generateSummaryPage(mockDetectionResult);

      expect(html).toContain('检测统计');
      expect(html).toContain('10'); // transfusion events
      expect(html).toContain('20'); // lab results
    });
  });

  describe('generateTimelinePage', () => {
    it('should generate timeline HTML for patient', () => {
      const generator = new ReportGenerator(templatePath, outputDir);
      const html = generator.generateTimelinePage('P001', mockTransfusions, mockLabs);

      expect(html).toContain('P001');
      expect(html).toContain('timeline');
    });

    it('should include SVG timeline', () => {
      const generator = new ReportGenerator(templatePath, outputDir);
      const html = generator.generateTimelinePage('P001', mockTransfusions, mockLabs);

      expect(html).toContain('<svg');
      expect(html).toContain('</svg>');
    });
  });
});
