/**
 * SVG 时间线可视化测试
 */

import { generateTimelineSvg, PatientTimelineData } from '../timeline_svg.js';
import { Alert } from '../../rules/types.js';

describe('SVG Timeline Visualization', () => {
  const mockTransfusionEvent = {
    patientId: 'P001',
    transfusionId: 'TR001',
    startTime: new Date('2024-01-15T10:00:00'),
    endTime: new Date('2024-01-15T12:00:00'),
    bloodProduct: '红细胞悬液',
    volumeMl: 200,
    reactionRecorded: false,
  };

  const mockLabResult = {
    patientId: 'P001',
    specimenId: 'LB001',
    testItem: '血红蛋白',
    specimenTime: new Date('2024-01-15T14:00:00'),
    resultTime: new Date('2024-01-15T15:00:00'),
    resultValue: '120',
    resultUnit: 'g/L',
    abnormalFlag: false,
  };

  const mockAlert: Alert = {
    id: 'ALERT001',
    type: 'specimen_before_transfusion',
    level: 'critical',
    title: '检验采样在输血前',
    description: '检验采样时间早于输血开始时间',
    patientId: 'P001',
    transfusionIds: ['TR001'],
    specimenIds: ['LB001'],
    detectedAt: new Date(),
    referenceTime: new Date('2024-01-15T08:00:00'),
  };

  describe('generateTimelineSvg', () => {
    it('should generate SVG content for patient with transfusion events', () => {
      const data: PatientTimelineData = {
        patientId: 'P001',
        transfusionEvents: [mockTransfusionEvent],
        labResults: [],
        alerts: [],
      };

      const svg = generateTimelineSvg({ data });

      expect(svg).toContain('<?xml version="1.0" encoding="UTF-8"?>');
      expect(svg).toContain('<svg xmlns="http://www.w3.org/2000/svg"');
      expect(svg).toContain('P001');
      expect(svg).toContain('红细胞悬液');
    });

    it('should generate SVG content for patient with lab results', () => {
      const data: PatientTimelineData = {
        patientId: 'P002',
        transfusionEvents: [],
        labResults: [mockLabResult],
        alerts: [],
      };

      const svg = generateTimelineSvg({ data });

      expect(svg).toContain('P002');
      expect(svg).toContain('血红蛋白');
      expect(svg).toContain('<circle');
    });

    it('should include alert markers when alerts present', () => {
      const data: PatientTimelineData = {
        patientId: 'P001',
        transfusionEvents: [mockTransfusionEvent],
        labResults: [mockLabResult],
        alerts: [mockAlert],
      };

      const svg = generateTimelineSvg({ data });

      expect(svg).toContain('specimen_before_transfusion');
      // Alert is rendered with critical color
      expect(svg).toContain('#F44336');
    });

    it('should handle empty data gracefully', () => {
      const data: PatientTimelineData = {
        patientId: 'P003',
        transfusionEvents: [],
        labResults: [],
        alerts: [],
      };

      const svg = generateTimelineSvg({ data });

      expect(svg).toContain('P003');
      expect(svg).toContain('暂无时间线数据');
    });

    it('should apply custom config', () => {
      const data: PatientTimelineData = {
        patientId: 'P001',
        transfusionEvents: [mockTransfusionEvent],
        labResults: [],
        alerts: [],
      };

      const svg = generateTimelineSvg({
        data,
        config: { width: 1200, height: 400 },
      });

      expect(svg).toContain('width="1200"');
      expect(svg).toContain('height="400"');
    });

    it('should mark abnormal lab results with warning color', () => {
      const abnormalLab = {
        ...mockLabResult,
        abnormalFlag: true,
      };

      const data: PatientTimelineData = {
        patientId: 'P004',
        transfusionEvents: [],
        labResults: [abnormalLab],
        alerts: [],
      };

      const svg = generateTimelineSvg({ data });

      expect(svg).toContain('!'); // Abnormal marker
    });

    it('should include reaction markers when reaction recorded', () => {
      const transfusionWithReaction = {
        ...mockTransfusionEvent,
        reactionRecorded: true,
        reactionTime: new Date('2024-01-15T11:00:00'),
        reactionType: '发热',
      };

      const data: PatientTimelineData = {
        patientId: 'P005',
        transfusionEvents: [transfusionWithReaction],
        labResults: [],
        alerts: [],
      };

      const svg = generateTimelineSvg({ data });

      expect(svg).toContain('发热');
      expect(svg).toContain('<polygon'); // Reaction marker
    });

    it('should include correct SVG structure with all required elements', () => {
      const data: PatientTimelineData = {
        patientId: 'P001',
        transfusionEvents: [mockTransfusionEvent],
        labResults: [mockLabResult],
        alerts: [],
      };

      const svg = generateTimelineSvg({ data });

      // Check for essential SVG elements
      expect(svg).toContain('<rect'); // Transfusion bar
      expect(svg).toContain('<circle'); // Lab marker
      expect(svg).toContain('<line'); // Axis line
      expect(svg).toContain('<text'); // Labels
      expect(svg).toContain('viewBox');
    });
  });
});