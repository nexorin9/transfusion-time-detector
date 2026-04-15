/**
 * 数据验证模块单元测试
 */

import {
  validateTransfusionRecord,
  validateLabRecord,
  validateNursingRecord,
  calculateSummary,
  generateDataQualityReport,
  generateTextReport,
} from '../index.js';
import { RawTransfusionRecord, RawLabRecord, RawNursingRecord } from '../types.js';

describe('输血记录验证', () => {
  test('验证有效输血记录', () => {
    const record: RawTransfusionRecord = {
      patient_id: 'P001',
      transfusion_id: 'TX001',
      start_time: '2024-01-15 09:00:00',
      end_time: '2024-01-15 11:00:00',
      blood_product: '红细胞悬液',
      volume_ml: '300',
      reaction_recorded: '否',
    };

    const result = validateTransfusionRecord(record, 0);
    expect(result.isValid).toBe(true);
    expect(result.issues.length).toBe(0);
  });

  test('验证必填字段缺失', () => {
    const record: RawTransfusionRecord = {
      patient_id: 'P001',
      transfusion_id: '',
      start_time: '2024-01-15 09:00:00',
      end_time: '2024-01-15 11:00:00',
      blood_product: '红细胞悬液',
      volume_ml: '300',
      reaction_recorded: '否',
    };

    const result = validateTransfusionRecord(record, 0);
    expect(result.isValid).toBe(false);
    expect(result.issues.some((i) => i.type === 'missing_field')).toBe(true);
  });

  test('验证时间矛盾 - 结束时间早于开始时间', () => {
    const record: RawTransfusionRecord = {
      patient_id: 'P001',
      transfusion_id: 'TX001',
      start_time: '2024-01-15 11:00:00',
      end_time: '2024-01-15 09:00:00',
      blood_product: '红细胞悬液',
      volume_ml: '300',
      reaction_recorded: '否',
    };

    const result = validateTransfusionRecord(record, 0);
    expect(result.isValid).toBe(false);
    expect(result.issues.some((i) => i.type === 'time_inconsistency')).toBe(true);
  });

  test('验证输血量异常', () => {
    const record: RawTransfusionRecord = {
      patient_id: 'P001',
      transfusion_id: 'TX001',
      start_time: '2024-01-15 09:00:00',
      end_time: '2024-01-15 11:00:00',
      blood_product: '红细胞悬液',
      volume_ml: '-100',
      reaction_recorded: '否',
    };

    const result = validateTransfusionRecord(record, 0);
    expect(result.isValid).toBe(false);
    expect(result.issues.some((i) => i.field === 'volume_ml')).toBe(true);
  });

  test('验证有反应但无反应时间', () => {
    const record: RawTransfusionRecord = {
      patient_id: 'P001',
      transfusion_id: 'TX001',
      start_time: '2024-01-15 09:00:00',
      end_time: '2024-01-15 11:00:00',
      blood_product: '红细胞悬液',
      volume_ml: '300',
      reaction_recorded: '是',
      reaction_time: '',
      reaction_type: '发热',
    };

    const result = validateTransfusionRecord(record, 0);
    expect(result.issues.some((i) => i.field === 'reaction_time')).toBe(true);
  });
});

describe('检验记录验证', () => {
  test('验证有效检验记录', () => {
    const record: RawLabRecord = {
      patient_id: 'P001',
      specimen_id: 'LB001',
      test_item: '血红蛋白',
      specimen_time: '2024-01-15 08:00:00',
      result_time: '2024-01-15 10:00:00',
      result_value: '120',
      result_unit: 'g/L',
      abnormal_flag: '否',
    };

    const result = validateLabRecord(record, 0);
    expect(result.isValid).toBe(true);
  });

  test('验证必填字段缺失', () => {
    const record: RawLabRecord = {
      patient_id: 'P001',
      specimen_id: '',
      test_item: '血红蛋白',
      specimen_time: '2024-01-15 08:00:00',
      result_time: '2024-01-15 10:00:00',
      result_value: '120',
      result_unit: 'g/L',
      abnormal_flag: '否',
    };

    const result = validateLabRecord(record, 0);
    expect(result.isValid).toBe(false);
    expect(result.issues.some((i) => i.type === 'missing_field')).toBe(true);
  });

  test('验证时间矛盾 - 结果时间早于采样时间', () => {
    const record: RawLabRecord = {
      patient_id: 'P001',
      specimen_id: 'LB001',
      test_item: '血红蛋白',
      specimen_time: '2024-01-15 10:00:00',
      result_time: '2024-01-15 08:00:00',
      result_value: '120',
      result_unit: 'g/L',
      abnormal_flag: '否',
    };

    const result = validateLabRecord(record, 0);
    expect(result.isValid).toBe(false);
    expect(result.issues.some((i) => i.type === 'time_inconsistency')).toBe(true);
  });
});

describe('护理记录验证', () => {
  test('验证有效护理记录', () => {
    const record: RawNursingRecord = {
      patient_id: 'P001',
      record_id: 'NR001',
      event_type: '输液巡视',
      event_time: '2024-01-15 09:00:00',
      description: '患者无不适',
    };

    const result = validateNursingRecord(record, 0);
    expect(result.isValid).toBe(true);
  });

  test('验证必填字段缺失', () => {
    const record: RawNursingRecord = {
      patient_id: 'P001',
      record_id: '',
      event_type: '输液巡视',
      event_time: '2024-01-15 09:00:00',
      description: '患者无不适',
    };

    const result = validateNursingRecord(record, 0);
    expect(result.isValid).toBe(false);
    expect(result.issues.some((i) => i.type === 'missing_field')).toBe(true);
  });

  test('验证时间格式无效', () => {
    const record: RawNursingRecord = {
      patient_id: 'P001',
      record_id: 'NR001',
      event_type: '输液巡视',
      event_time: 'invalid-date',
      description: '患者无不适',
    };

    const result = validateNursingRecord(record, 0);
    expect(result.isValid).toBe(false);
    expect(result.issues.some((i) => i.type === 'time_invalid')).toBe(true);
  });
});

describe('数据质量报告生成', () => {
  test('生成包含各类统计的报告', () => {
    const transfusionResults = [
      {
        isValid: true,
        recordId: 'TX001',
        patientId: 'P001',
        issues: [],
      },
      {
        isValid: false,
        recordId: 'TX002',
        patientId: 'P001',
        issues: [
          {
            type: 'missing_field' as const,
            severity: 'error' as const,
            field: 'volume_ml',
            message: '必填字段缺失',
          },
        ],
      },
    ];

    const labResults = [
      {
        isValid: true,
        specimenId: 'LB001',
        patientId: 'P001',
        issues: [],
      },
    ];

    const nursingResults = [
      {
        isValid: true,
        recordId: 'NR001',
        patientId: 'P001',
        issues: [],
      },
    ];

    const report = generateDataQualityReport(transfusionResults, labResults, nursingResults);

    expect(report.transfusionSummary.totalRecords).toBe(2);
    expect(report.transfusionSummary.validRecords).toBe(1);
    expect(report.transfusionSummary.invalidRecords).toBe(1);
    expect(report.nursingSummary.totalRecords).toBe(1);
    expect(report.overallScore).toBeLessThan(100);
  });

  test('生成文本报告', () => {
    const transfusionResults = [
      {
        isValid: true,
        recordId: 'TX001',
        patientId: 'P001',
        issues: [],
      },
    ];

    const labResults: any[] = [];
    const nursingResults: any[] = [];

    const report = generateDataQualityReport(transfusionResults, labResults, nursingResults);
    const text = generateTextReport(report);

    expect(text).toContain('数据质量报告');
    expect(text).toContain('输血记录统计');
    expect(text).toContain('总体质量分数');
  });
});