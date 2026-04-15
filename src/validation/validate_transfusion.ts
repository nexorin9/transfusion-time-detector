/**
 * 输血记录验证函数
 * 验证必填字段、数据类型、值域检查
 */

import {
  ValidationIssue,
  TransfusionValidationResult,
  RawTransfusionRecord,
} from './types.js';

/**
 * 必填字段列表
 */
const REQUIRED_FIELDS = [
  'patient_id',
  'transfusion_id',
  'start_time',
  'end_time',
  'blood_product',
  'volume_ml',
  'reaction_recorded',
];

/**
 * 有效的血制品名称（用于值域检查）
 */
const VALID_BLOOD_PRODUCTS = [
  '红细胞悬液',
  '洗涤红细胞',
  '冰冻红细胞',
  '血浆',
  '新鲜冰冻血浆',
  '血小板',
  '冷沉淀',
  '全血',
];

/**
 * 验证输血记录
 */
export function validateTransfusionRecord(
  record: RawTransfusionRecord,
  rowIndex: number
): TransfusionValidationResult {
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
        recordId: record.transfusion_id,
      });
    }
  }

  // 如果必填字段缺失过多，直接返回
  if (issues.some((i) => i.type === 'missing_field')) {
    return {
      isValid: false,
      recordId: record.transfusion_id || `row_${rowIndex}`,
      patientId: record.patient_id || '',
      issues,
    };
  }

  // 2. 检查 patient_id 格式（非空字符串）
  if (record.patient_id && typeof record.patient_id !== 'string') {
    issues.push({
      type: 'invalid_type',
      severity: 'error',
      field: 'patient_id',
      message: 'patient_id 应为字符串',
      value: record.patient_id,
      rowIndex,
      recordId: record.transfusion_id,
    });
  }

  // 3. 检查 transfusion_id 唯一性（在外部检查，这里只验证格式）
  if (!record.transfusion_id || record.transfusion_id.trim() === '') {
    // 已在必填字段检查
  } else if (typeof record.transfusion_id !== 'string') {
    issues.push({
      type: 'invalid_type',
      severity: 'error',
      field: 'transfusion_id',
      message: 'transfusion_id 应为字符串',
      value: record.transfusion_id,
      rowIndex,
      recordId: record.transfusion_id,
    });
  }

  // 4. 检查时间字段格式和合理性
  const startTime = record.start_time;
  const endTime = record.end_time;

  if (startTime && endTime) {
    const startDate = new Date(startTime);
    const endDate = new Date(endTime);

    // 检查是否为有效日期
    if (isNaN(startDate.getTime())) {
      issues.push({
        type: 'time_invalid',
        severity: 'error',
        field: 'start_time',
        message: `开始时间格式无效: ${startTime}`,
        value: startTime,
        rowIndex,
        recordId: record.transfusion_id,
      });
    }

    if (isNaN(endDate.getTime())) {
      issues.push({
        type: 'time_invalid',
        severity: 'error',
        field: 'end_time',
        message: `结束时间格式无效: ${endTime}`,
        value: endTime,
        rowIndex,
        recordId: record.transfusion_id,
      });
    }

    // 检查时间合理性：结束时间应晚于开始时间
    if (!isNaN(startDate.getTime()) && !isNaN(endDate.getTime())) {
      if (endDate <= startDate) {
        issues.push({
          type: 'time_inconsistency',
          severity: 'error',
          field: 'end_time',
          message: `结束时间 ${endTime} 早于或等于开始时间 ${startTime}`,
          value: endTime,
          rowIndex,
          recordId: record.transfusion_id,
        });
      }

      // 检查输血时长是否合理（不超过24小时）
      const durationHours = (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60);
      if (durationHours > 24) {
        issues.push({
          type: 'invalid_value',
          severity: 'warning',
          field: 'duration',
          message: `输血时长 ${durationHours.toFixed(1)} 小时，超过合理范围（24小时）`,
          value: durationHours,
          rowIndex,
          recordId: record.transfusion_id,
        });
      }
    }
  }

  // 5. 检查血制品名称（值域检查）
  if (record.blood_product) {
    const product = record.blood_product.trim();
    if (!VALID_BLOOD_PRODUCTS.includes(product)) {
      issues.push({
        type: 'invalid_value',
        severity: 'warning',
        field: 'blood_product',
        message: `血制品名称 [${product}] 不在标准列表中，可能是非标准命名`,
        value: product,
        rowIndex,
        recordId: record.transfusion_id,
      });
    }
  }

  // 6. 检查 volume_ml（数值范围）
  if (record.volume_ml) {
    const volume = parseFloat(record.volume_ml);
    if (isNaN(volume)) {
      issues.push({
        type: 'invalid_type',
        severity: 'error',
        field: 'volume_ml',
        message: `输血量应为数值，当前值: ${record.volume_ml}`,
        value: record.volume_ml,
        rowIndex,
        recordId: record.transfusion_id,
      });
    } else {
      if (volume <= 0) {
        issues.push({
          type: 'invalid_value',
          severity: 'error',
          field: 'volume_ml',
          message: `输血量必须大于0，当前值: ${volume}`,
          value: volume,
          rowIndex,
          recordId: record.transfusion_id,
        });
      } else if (volume > 5000) {
        issues.push({
          type: 'invalid_value',
          severity: 'warning',
          field: 'volume_ml',
          message: `单次输血量 ${volume} ml 超过常见上限（5000ml）`,
          value: volume,
          rowIndex,
          recordId: record.transfusion_id,
        });
      }
    }
  }

  // 7. 检查 reaction_recorded（布尔值）
  if (record.reaction_recorded) {
    const val = record.reaction_recorded.toString().trim().toLowerCase();
    if (!['是', '否', 'true', 'false', '1', '0', 'yes', 'no'].includes(val)) {
      issues.push({
        type: 'invalid_value',
        severity: 'warning',
        field: 'reaction_recorded',
        message: `reaction_recorded 值异常: ${record.reaction_recorded}，应为是/否`,
        value: record.reaction_recorded,
        rowIndex,
        recordId: record.transfusion_id,
      });
    }
  }

  // 8. 如果有反应记录，检查反应时间和反应类型
  if (record.reaction_recorded) {
    const hasReaction = ['是', 'true', '1', 'yes'].includes(
      record.reaction_recorded.toString().trim().toLowerCase()
    );

    if (hasReaction) {
      if (!record.reaction_time || record.reaction_time.trim() === '') {
        issues.push({
          type: 'missing_field',
          severity: 'warning',
          field: 'reaction_time',
          message: '有输血反应但未记录反应时间',
          rowIndex,
          recordId: record.transfusion_id,
        });
      }

      if (!record.reaction_type || record.reaction_type.trim() === '') {
        issues.push({
          type: 'missing_field',
          severity: 'warning',
          field: 'reaction_type',
          message: '有输血反应但未记录反应类型',
          rowIndex,
          recordId: record.transfusion_id,
        });
      }

      // 检查反应时间是否在输血时间范围内
      if (record.reaction_time && startTime && endTime) {
        const reactionDate = new Date(record.reaction_time);
        const startDate = new Date(startTime);
        const endDate = new Date(endTime);

        if (!isNaN(reactionDate.getTime())) {
          if (reactionDate < startDate || reactionDate > endDate) {
            issues.push({
              type: 'time_inconsistency',
              severity: 'warning',
              field: 'reaction_time',
              message: `反应时间 ${record.reaction_time} 不在输血时间范围内`,
              value: record.reaction_time,
              rowIndex,
              recordId: record.transfusion_id,
            });
          }
        }
      }
    }
  }

  return {
    isValid: issues.filter((i) => i.severity === 'error').length === 0,
    recordId: record.transfusion_id,
    patientId: record.patient_id,
    issues,
  };
}

/**
 * 批量验证输血记录
 */
export function validateTransfusionRecords(
  records: RawTransfusionRecord[]
): TransfusionValidationResult[] {
  return records.map((record, index) =>
    validateTransfusionRecord(record, index)
  );
}