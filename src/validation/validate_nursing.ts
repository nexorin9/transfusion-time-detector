/**
 * 护理记录验证函数
 * 验证必填字段、数据类型、时间合理性
 */

import {
  ValidationIssue,
  NursingValidationResult,
  RawNursingRecord,
} from './types.js';

/**
 * 必填字段列表
 */
const REQUIRED_FIELDS = [
  'patient_id',
  'record_id',
  'event_type',
  'event_time',
];

/**
 * 常见护理事件类型（用于值域检查）
 */
const VALID_EVENT_TYPES = [
  '输液巡视',
  '输液完毕',
  '过敏处理',
  '病情观察',
  '血压测量',
  '体温测量',
  '脉搏测量',
  '血糖测量',
  '雾化吸入',
  '吸氧',
  '引流护理',
  '伤口护理',
  '翻身护理',
  '口腔护理',
  '导尿护理',
  '鼻饲护理',
  '静脉输液',
  '肌肉注射',
  '皮下注射',
  '皮内注射',
];

/**
 * 验证护理记录
 */
export function validateNursingRecord(
  record: RawNursingRecord,
  rowIndex: number
): NursingValidationResult {
  const issues: ValidationIssue[] = [];
  const rec = record as unknown as Record<string, string>;

  // 1. 检查必填字段
  for (const field of REQUIRED_FIELDS) {
    if (!rec[field] || rec[field].toString().trim() === '') {
      issues.push({
        type: 'missing_field',
        severity: 'error',
        field,
        message: `必填字段 [${field}] 缺失`,
        rowIndex,
        recordId: record.record_id,
      });
    }
  }

  // 如果必填字段缺失过多，直接返回
  if (issues.some((i) => i.type === 'missing_field')) {
    return {
      isValid: false,
      recordId: record.record_id || `row_${rowIndex}`,
      patientId: record.patient_id || '',
      issues,
    };
  }

  // 2. 检查 patient_id 格式
  if (record.patient_id && typeof record.patient_id !== 'string') {
    issues.push({
      type: 'invalid_type',
      severity: 'error',
      field: 'patient_id',
      message: 'patient_id 应为字符串',
      value: record.patient_id,
      rowIndex,
      recordId: record.record_id,
    });
  }

  // 3. 检查 event_time 格式和合理性
  if (record.event_time) {
    const eventDate = new Date(record.event_time);

    if (isNaN(eventDate.getTime())) {
      issues.push({
        type: 'time_invalid',
        severity: 'error',
        field: 'event_time',
        message: `事件时间格式无效: ${record.event_time}`,
        value: record.event_time,
        rowIndex,
        recordId: record.record_id,
      });
    } else {
      // 检查时间是否在未来（不合理）
      const now = new Date();
      if (eventDate > now) {
        issues.push({
          type: 'time_invalid',
          severity: 'warning',
          field: 'event_time',
          message: `事件时间 ${record.event_time} 在当前时间之后`,
          value: record.event_time,
          rowIndex,
          recordId: record.record_id,
        });
      }

      // 检查时间是否过于久远（超过5年前）
      const fiveYearsAgo = new Date();
      fiveYearsAgo.setFullYear(fiveYearsAgo.getFullYear() - 5);
      if (eventDate < fiveYearsAgo) {
        issues.push({
          type: 'time_invalid',
          severity: 'warning',
          field: 'event_time',
          message: `事件时间 ${record.event_time} 超过5年，可能为历史数据`,
          value: record.event_time,
          rowIndex,
          recordId: record.record_id,
        });
      }
    }
  }

  // 4. 检查 event_type 值域
  if (record.event_type) {
    const eventType = record.event_type.trim();
    // 检查是否在已知类型列表中（不匹配给警告）
    const isKnownType = VALID_EVENT_TYPES.some(
      (t) => t === eventType || t.includes(eventType) || eventType.includes(t)
    );

    if (!isKnownType) {
      issues.push({
        type: 'invalid_value',
        severity: 'warning',
        field: 'event_type',
        message: `护理事件类型 [${eventType}] 不在标准类型列表中，可能是自定义类型`,
        value: eventType,
        rowIndex,
        recordId: record.record_id,
      });
    }
  }

  // 5. 检查 description（可选字段，但如果有内容应检查格式）
  if (record.description) {
    if (record.description.length > 1000) {
      issues.push({
        type: 'invalid_value',
        severity: 'warning',
        field: 'description',
        message: `护理记录描述过长（${record.description.length}字符），建议精简`,
        value: record.description.substring(0, 100),
        rowIndex,
        recordId: record.record_id,
      });
    }
  }

  return {
    isValid: issues.filter((i) => i.severity === 'error').length === 0,
    recordId: record.record_id,
    patientId: record.patient_id,
    issues,
  };
}

/**
 * 批量验证护理记录
 */
export function validateNursingRecords(
  records: RawNursingRecord[]
): NursingValidationResult[] {
  return records.map((record, index) =>
    validateNursingRecord(record, index)
  );
}