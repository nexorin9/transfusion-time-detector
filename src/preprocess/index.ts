/**
 * 数据预处理模块
 * 提供血制品名称标准化、时间格式标准化、字段映射等功能
 */

import {
  normalizeBloodProduct,
  type BloodProductCategory,
  type NormalizationResult,
} from './blood_product_normalizer.js';

import {
  parseTime,
} from './time_standardizer.js';

import {
  applyFieldMapping,
  applyFieldMappingBatch,
  loadFieldMappingFromFile,
  validateFieldMappingConfig,
  mergeFieldMappingConfigs,
  getDefaultMappingConfig,
  DEFAULT_TRANSFUSION_MAPPING,
  DEFAULT_LAB_RESULT_MAPPING,
  DEFAULT_NURSING_MAPPING,
  type FieldMapping,
  type FieldMappingConfig,
} from './field_mapper.js';

// Re-export all public APIs
export {
  normalizeBloodProduct,
  getStandardNames,
  getStandardNamesByCategory,
  isRedBloodCell,
  isPlasma,
  isPlatelet,
  type BloodProductCategory,
  type NormalizationResult,
} from './blood_product_normalizer.js';

export {
  detectTimeFormat,
  toISO8601,
  toStandardFormat,
  standardizeTimeFields,
  standardizeTimeFieldsBatch,
} from './time_standardizer.js';

export {
  applyFieldMapping,
  applyFieldMappingBatch,
  loadFieldMappingFromFile,
  validateFieldMappingConfig,
  mergeFieldMappingConfigs,
  getDefaultMappingConfig,
  DEFAULT_TRANSFUSION_MAPPING,
  DEFAULT_LAB_RESULT_MAPPING,
  DEFAULT_NURSING_MAPPING,
  type FieldMapping,
  type FieldMappingConfig,
};

/**
 * 预处理输血记录
 * 1. 标准化血制品名称
 * 2. 标准化时间格式
 * 3. 应用字段映射
 */
export function preprocessTransfusionRecord(record: Record<string, unknown>): Record<string, unknown> {
  // 标准化血制品名称
  const rawProduct = (record.blood_product ?? record.bloodProduct ?? '') as string;
  const normalizedProduct = normalizeBloodProduct(rawProduct);
  const withProduct = {
    ...record,
    bloodProduct: normalizedProduct.normalized,
    bloodProductCategory: normalizedProduct.category,
    bloodProductNormalized: normalizedProduct,
  };

  // 标准化时间格式
  const timeFields = ['startTime', 'endTime', 'reactionTime'];
  for (const field of timeFields) {
    if ((withProduct as Record<string, unknown>)[field]) {
      const parsed = parseTime(String((withProduct as Record<string, unknown>)[field]));
      if (parsed) {
        (withProduct as Record<string, unknown>)[field] = parsed.date;
      }
    }
  }

  return withProduct;
}

/**
 * 预处理检验结果
 * 1. 标准化时间格式
 * 2. 应用字段映射
 */
export function preprocessLabResult(record: Record<string, unknown>): Record<string, unknown> {
  const result = { ...record };
  const timeFields = ['specimenTime', 'resultTime'];
  for (const field of timeFields) {
    if (result[field]) {
      const parsed = parseTime(String(result[field]));
      if (parsed) {
        result[field] = parsed.date;
      }
    }
  }
  return result;
}

/**
 * 预处理护理记录
 * 1. 标准化时间格式
 */
export function preprocessNursingRecord(record: Record<string, unknown>): Record<string, unknown> {
  const result = { ...record };
  if (result.eventTime) {
    const parsed = parseTime(String(result.eventTime));
    if (parsed) {
      result.eventTime = parsed.date;
    }
  }
  return result;
}
