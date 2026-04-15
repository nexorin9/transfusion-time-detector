/**
 * 检验记录验证函数
 * 验证必填字段、数据类型、时间合理性、值域检查
 */

import {
  ValidationIssue,
  LabValidationResult,
  RawLabRecord,
} from './types.js';

/**
 * 必填字段列表
 */
const REQUIRED_FIELDS = [
  'patient_id',
  'specimen_id',
  'test_item',
  'specimen_time',
  'result_time',
  'result_value',
  'result_unit',
  'abnormal_flag',
];

/**
 * 常见的异常标志值
 */
const VALID_ABNORMAL_FLAGS = ['是', '否', 'true', 'false', '1', '0', 'yes', 'no', '异常', '正常'];

/**
 * 验证检验记录
 */
export function validateLabRecord(
  record: RawLabRecord,
  rowIndex: number
): LabValidationResult {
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
        recordId: record.specimen_id,
      });
    }
  }

  // 如果必填字段缺失过多，直接返回
  if (issues.some((i) => i.type === 'missing_field')) {
    return {
      isValid: false,
      specimenId: record.specimen_id || `row_${rowIndex}`,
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
      recordId: record.specimen_id,
    });
  }

  // 3. 检查时间字段格式和合理性
  const specimenTime = record.specimen_time;
  const resultTime = record.result_time;

  if (specimenTime && resultTime) {
    const specimenDate = new Date(specimenTime);
    const resultDate = new Date(resultTime);

    // 检查是否为有效日期
    if (isNaN(specimenDate.getTime())) {
      issues.push({
        type: 'time_invalid',
        severity: 'error',
        field: 'specimen_time',
        message: `采样时间格式无效: ${specimenTime}`,
        value: specimenTime,
        rowIndex,
        recordId: record.specimen_id,
      });
    }

    if (isNaN(resultDate.getTime())) {
      issues.push({
        type: 'time_invalid',
        severity: 'error',
        field: 'result_time',
        message: `结果时间格式无效: ${resultTime}`,
        value: resultTime,
        rowIndex,
        recordId: record.specimen_id,
      });
    }

    // 检查时间合理性：结果时间应晚于采样时间
    if (!isNaN(specimenDate.getTime()) && !isNaN(resultDate.getTime())) {
      if (resultDate < specimenDate) {
        issues.push({
          type: 'time_inconsistency',
          severity: 'error',
          field: 'result_time',
          message: `结果时间 ${resultTime} 早于采样时间 ${specimenTime}`,
          value: resultTime,
          rowIndex,
          recordId: record.specimen_id,
        });
      }

      // 检查检验周转时间是否合理（通常不超过24小时）
      const turnaroundHours = (resultDate.getTime() - specimenDate.getTime()) / (1000 * 60 * 60);
      if (turnaroundHours > 48) {
        issues.push({
          type: 'invalid_value',
          severity: 'warning',
          field: 'turnaround_time',
          message: `检验周转时间 ${turnaroundHours.toFixed(1)} 小时，超过合理范围（48小时）`,
          value: turnaroundHours,
          rowIndex,
          recordId: record.specimen_id,
        });
      }

      // 检查采样时间是否在未来（不合理）
      const now = new Date();
      if (specimenDate > now) {
        issues.push({
          type: 'time_invalid',
          severity: 'warning',
          field: 'specimen_time',
          message: `采样时间 ${specimenTime} 在当前时间之后`,
          value: specimenTime,
          rowIndex,
          recordId: record.specimen_id,
        });
      }
    }
  }

  // 4. 检查 abnormal_flag
  if (record.abnormal_flag) {
    const val = record.abnormal_flag.toString().trim();
    // 将各种表示方式标准化
    const normalizedVal = ['是', 'true', '1', 'yes', '异常'].includes(val.toLowerCase())
      ? '是'
      : ['否', 'false', '0', 'no', '正常'].includes(val.toLowerCase())
        ? '否'
        : val;

    if (normalizedVal !== '是' && normalizedVal !== '否') {
      issues.push({
        type: 'invalid_value',
        severity: 'warning',
        field: 'abnormal_flag',
        message: `abnormal_flag 值异常: ${record.abnormal_flag}，应为是/否`,
        value: record.abnormal_flag,
        rowIndex,
        recordId: record.specimen_id,
      });
    }
  }

  // 5. 检查 result_value 非空
  if (!record.result_value || record.result_value.trim() === '') {
    issues.push({
      type: 'missing_field',
      severity: 'error',
      field: 'result_value',
      message: '检验结果值不能为空',
      rowIndex,
      recordId: record.specimen_id,
    });
  }

  // 6. 检查 result_unit 非空
  if (!record.result_unit || record.result_unit.trim() === '') {
    issues.push({
      type: 'missing_field',
      severity: 'warning',
      field: 'result_unit',
      message: '检验结果单位未填写',
      rowIndex,
      recordId: record.specimen_id,
    });
  }

  // 7. 检查 test_item 非空
  if (!record.test_item || record.test_item.trim() === '') {
    issues.push({
      type: 'missing_field',
      severity: 'error',
      field: 'test_item',
      message: '检验项目名称不能为空',
      rowIndex,
      recordId: record.specimen_id,
    });
  }

  return {
    isValid: issues.filter((i) => i.severity === 'error').length === 0,
    specimenId: record.specimen_id,
    patientId: record.patient_id,
    issues,
  };
}

/**
 * 批量验证检验记录
 */
export function validateLabRecords(
  records: RawLabRecord[]
): LabValidationResult[] {
  return records.map((record, index) =>
    validateLabRecord(record, index)
  );
}