/**
 * 规则引擎单元测试
 */

import { RuleEngine } from '../engine.js';
import { DetectionResult, RuleConfig } from '../types.js';
import { TransfusionEvent, LabResult } from '../../timeline/types.js';

describe('RuleEngine', () => {
  let engine: RuleEngine;
  let config: RuleConfig;

  beforeEach(() => {
    config = {
      timeWindows: {
        minSpecimenWindowMs: 30 * 60 * 1000, // 30分钟
        maxSpecimenWindowMs: 24 * 60 * 60 * 1000, // 24小时
      },
      rulesEnabled: {
        specimenBeforeTransfusion: true,
        reactionTimeReversed: true,
        specimenTimeWindowTooShort: true,
        severeAbnormalNoReaction: true,
        transfusionOverlap: true,
        specimenTimeExceedsLimit: true,
      },
    };
    engine = new RuleEngine({ ruleConfig: config, enableAll: true });
  });

  describe('规则1: 检验采样时间早于输血开始', () => {
    it('应检测到检验采样在输血前的情况', () => {
      const transfusionEvents: TransfusionEvent[] = [
        {
          patientId: 'P001',
          transfusionId: 'T001',
          startTime: new Date('2024-01-01T10:00:00Z'),
          endTime: new Date('2024-01-01T12:00:00Z'),
          bloodProduct: '红细胞悬液',
          volumeMl: 200,
          reactionRecorded: false,
        },
      ];

      const labResults: LabResult[] = [
        {
          patientId: 'P001',
          specimenId: 'L001',
          testItem: '血常规',
          specimenTime: new Date('2024-01-01T08:00:00Z'), // 输血前2小时
          resultTime: new Date('2024-01-01T09:00:00Z'),
          resultValue: '正常',
          resultUnit: '',
          abnormalFlag: false,
        },
      ];

      const result = engine.detect(transfusionEvents, labResults);
      const specimenAlerts = result.alerts.filter(a => a.type === 'specimen_before_transfusion');

      expect(specimenAlerts.length).toBe(1);
      expect(specimenAlerts[0].level).toBe('critical');
      expect(specimenAlerts[0].patientId).toBe('P001');
    });

    it('不应对正常时间序的记录告警', () => {
      const transfusionEvents: TransfusionEvent[] = [
        {
          patientId: 'P001',
          transfusionId: 'T001',
          startTime: new Date('2024-01-01T10:00:00Z'),
          endTime: new Date('2024-01-01T12:00:00Z'),
          bloodProduct: '红细胞悬液',
          volumeMl: 200,
          reactionRecorded: false,
        },
      ];

      const labResults: LabResult[] = [
        {
          patientId: 'P001',
          specimenId: 'L001',
          testItem: '血常规',
          specimenTime: new Date('2024-01-01T14:00:00Z'), // 输血后2小时
          resultTime: new Date('2024-01-01T15:00:00Z'),
          resultValue: '正常',
          resultUnit: '',
          abnormalFlag: false,
        },
      ];

      const result = engine.detect(transfusionEvents, labResults);
      const specimenAlerts = result.alerts.filter(a => a.type === 'specimen_before_transfusion');

      expect(specimenAlerts.length).toBe(0);
    });
  });

  describe('规则2: 输血反应时间倒置', () => {
    it('应检测到反应时间早于输血开始的情况', () => {
      const transfusionEvents: TransfusionEvent[] = [
        {
          patientId: 'P001',
          transfusionId: 'T001',
          startTime: new Date('2024-01-01T10:00:00Z'),
          endTime: new Date('2024-01-01T12:00:00Z'),
          bloodProduct: '红细胞悬液',
          volumeMl: 200,
          reactionRecorded: true,
          reactionTime: new Date('2024-01-01T08:00:00Z'), // 早于开始时间
          reactionType: '发热',
        },
      ];

      const labResults: LabResult[] = [];

      const result = engine.detect(transfusionEvents, labResults);
      const reversedAlerts = result.alerts.filter(a => a.type === 'reaction_time_reversed');

      expect(reversedAlerts.length).toBe(1);
      expect(reversedAlerts[0].level).toBe('critical');
    });

    it('不应对正常反应时间告警', () => {
      const transfusionEvents: TransfusionEvent[] = [
        {
          patientId: 'P001',
          transfusionId: 'T001',
          startTime: new Date('2024-01-01T10:00:00Z'),
          endTime: new Date('2024-01-01T12:00:00Z'),
          bloodProduct: '红细胞悬液',
          volumeMl: 200,
          reactionRecorded: true,
          reactionTime: new Date('2024-01-01T11:00:00Z'), // 输血期间
          reactionType: '发热',
        },
      ];

      const labResults: LabResult[] = [];

      const result = engine.detect(transfusionEvents, labResults);
      const reversedAlerts = result.alerts.filter(a => a.type === 'reaction_time_reversed');

      expect(reversedAlerts.length).toBe(0);
    });
  });

  describe('规则3: 采样时间窗过短', () => {
    it('应检测到输血结束后30分钟内采样', () => {
      const transfusionEvents: TransfusionEvent[] = [
        {
          patientId: 'P001',
          transfusionId: 'T001',
          startTime: new Date('2024-01-01T10:00:00Z'),
          endTime: new Date('2024-01-01T12:00:00Z'),
          bloodProduct: '红细胞悬液',
          volumeMl: 200,
          reactionRecorded: false,
        },
      ];

      const labResults: LabResult[] = [
        {
          patientId: 'P001',
          specimenId: 'L001',
          testItem: '血常规',
          specimenTime: new Date('2024-01-01T12:15:00Z'), // 输血结束后15分钟
          resultTime: new Date('2024-01-01T12:30:00Z'),
          resultValue: '正常',
          resultUnit: '',
          abnormalFlag: false,
        },
      ];

      const result = engine.detect(transfusionEvents, labResults);
      const windowAlerts = result.alerts.filter(a => a.type === 'specimen_time_window_too_short');

      expect(windowAlerts.length).toBe(1);
      expect(windowAlerts[0].level).toBe('warning');
    });

    it('不应对30分钟后的采样告警', () => {
      const transfusionEvents: TransfusionEvent[] = [
        {
          patientId: 'P001',
          transfusionId: 'T001',
          startTime: new Date('2024-01-01T10:00:00Z'),
          endTime: new Date('2024-01-01T12:00:00Z'),
          bloodProduct: '红细胞悬液',
          volumeMl: 200,
          reactionRecorded: false,
        },
      ];

      const labResults: LabResult[] = [
        {
          patientId: 'P001',
          specimenId: 'L001',
          testItem: '血常规',
          specimenTime: new Date('2024-01-01T12:45:00Z'), // 输血结束后45分钟
          resultTime: new Date('2024-01-01T13:00:00Z'),
          resultValue: '正常',
          resultUnit: '',
          abnormalFlag: false,
        },
      ];

      const result = engine.detect(transfusionEvents, labResults);
      const windowAlerts = result.alerts.filter(a => a.type === 'specimen_time_window_too_short');

      expect(windowAlerts.length).toBe(0);
    });
  });

  describe('规则5: 输血事件重叠', () => {
    it('应检测到时间重叠的输血事件', () => {
      const transfusionEvents: TransfusionEvent[] = [
        {
          patientId: 'P001',
          transfusionId: 'T001',
          startTime: new Date('2024-01-01T10:00:00Z'),
          endTime: new Date('2024-01-01T12:00:00Z'),
          bloodProduct: '红细胞悬液',
          volumeMl: 200,
          reactionRecorded: false,
        },
        {
          patientId: 'P001',
          transfusionId: 'T002',
          startTime: new Date('2024-01-01T11:30:00Z'), // 与T001重叠30分钟
          endTime: new Date('2024-01-01T13:00:00Z'),
          bloodProduct: '血浆',
          volumeMl: 150,
          reactionRecorded: false,
        },
      ];

      const labResults: LabResult[] = [];

      const result = engine.detect(transfusionEvents, labResults);
      const overlapAlerts = result.alerts.filter(a => a.type === 'transfusion_overlap');

      expect(overlapAlerts.length).toBe(1);
      expect(overlapAlerts[0].level).toBe('critical');
      expect(overlapAlerts[0].transfusionIds).toContain('T001');
      expect(overlapAlerts[0].transfusionIds).toContain('T002');
    });

    it('不应对时间不重叠的输血事件告警', () => {
      const transfusionEvents: TransfusionEvent[] = [
        {
          patientId: 'P001',
          transfusionId: 'T001',
          startTime: new Date('2024-01-01T10:00:00Z'),
          endTime: new Date('2024-01-01T12:00:00Z'),
          bloodProduct: '红细胞悬液',
          volumeMl: 200,
          reactionRecorded: false,
        },
        {
          patientId: 'P001',
          transfusionId: 'T002',
          startTime: new Date('2024-01-01T14:00:00Z'), // T001结束后2小时开始
          endTime: new Date('2024-01-01T15:00:00Z'),
          bloodProduct: '血浆',
          volumeMl: 150,
          reactionRecorded: false,
        },
      ];

      const labResults: LabResult[] = [];

      const result = engine.detect(transfusionEvents, labResults);
      const overlapAlerts = result.alerts.filter(a => a.type === 'transfusion_overlap');

      expect(overlapAlerts.length).toBe(0);
    });
  });

  describe('规则6: 输血后采样间隔超限', () => {
    it('应检测到输血结束后超过24小时的采样', () => {
      const transfusionEvents: TransfusionEvent[] = [
        {
          patientId: 'P001',
          transfusionId: 'T001',
          startTime: new Date('2024-01-01T10:00:00Z'),
          endTime: new Date('2024-01-01T12:00:00Z'),
          bloodProduct: '红细胞悬液',
          volumeMl: 200,
          reactionRecorded: false,
        },
      ];

      const labResults: LabResult[] = [
        {
          patientId: 'P001',
          specimenId: 'L001',
          testItem: '血常规',
          specimenTime: new Date('2024-01-02T14:00:00Z'), // 输血结束后26小时
          resultTime: new Date('2024-01-02T15:00:00Z'),
          resultValue: '正常',
          resultUnit: '',
          abnormalFlag: false,
        },
      ];

      const result = engine.detect(transfusionEvents, labResults);
      const exceedsAlerts = result.alerts.filter(a => a.type === 'specimen_time_exceeds_limit');

      expect(exceedsAlerts.length).toBe(1);
      expect(exceedsAlerts[0].level).toBe('warning');
    });

    it('不应对24小时内的采样告警', () => {
      const transfusionEvents: TransfusionEvent[] = [
        {
          patientId: 'P001',
          transfusionId: 'T001',
          startTime: new Date('2024-01-01T10:00:00Z'),
          endTime: new Date('2024-01-01T12:00:00Z'),
          bloodProduct: '红细胞悬液',
          volumeMl: 200,
          reactionRecorded: false,
        },
      ];

      const labResults: LabResult[] = [
        {
          patientId: 'P001',
          specimenId: 'L001',
          testItem: '血常规',
          specimenTime: new Date('2024-01-02T08:00:00Z'), // 输血结束后20小时
          resultTime: new Date('2024-01-02T09:00:00Z'),
          resultValue: '正常',
          resultUnit: '',
          abnormalFlag: false,
        },
      ];

      const result = engine.detect(transfusionEvents, labResults);
      const exceedsAlerts = result.alerts.filter(a => a.type === 'specimen_time_exceeds_limit');

      expect(exceedsAlerts.length).toBe(0);
    });
  });

  describe('检测结果汇总', () => {
    it('应正确统计各类告警数量', () => {
      const transfusionEvents: TransfusionEvent[] = [
        {
          patientId: 'P001',
          transfusionId: 'T001',
          startTime: new Date('2024-01-01T10:00:00Z'),
          endTime: new Date('2024-01-01T12:00:00Z'),
          bloodProduct: '红细胞悬液',
          volumeMl: 200,
          reactionRecorded: true,
          reactionTime: new Date('2024-01-01T08:00:00Z'), // 反应时间倒置
          reactionType: '发热',
        },
        {
          patientId: 'P001',
          transfusionId: 'T002',
          startTime: new Date('2024-01-01T11:30:00Z'),
          endTime: new Date('2024-01-01T13:00:00Z'),
          bloodProduct: '血浆',
          volumeMl: 150,
          reactionRecorded: false,
        },
      ];

      const labResults: LabResult[] = [
        {
          patientId: 'P001',
          specimenId: 'L001',
          testItem: '血常规',
          specimenTime: new Date('2024-01-01T08:00:00Z'), // 输血前采样
          resultTime: new Date('2024-01-01T09:00:00Z'),
          resultValue: '正常',
          resultUnit: '',
          abnormalFlag: false,
        },
      ];

      const result = engine.detect(transfusionEvents, labResults);

      expect(result.criticalCount).toBeGreaterThanOrEqual(2); // 反应时间倒置 + 重叠
      expect(result.transfusionEventCount).toBe(2);
      expect(result.labResultCount).toBe(1);
      expect(result.executionTimeMs).toBeGreaterThanOrEqual(0);
    });
  });
});
