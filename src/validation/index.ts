/**
 * 数据验证模块
 * 提供输血记录、检验记录、护理记录的数据质量验证功能
 */

// 类型导出
export type {
  ValidationIssue,
  ValidationIssueType,
  ValidationSeverity,
  TransfusionValidationResult,
  LabValidationResult,
  NursingValidationResult,
  DataQualitySummary,
  DataQualityReport,
  RawTransfusionRecord,
  RawLabRecord,
  RawNursingRecord,
} from './types.js';

// 输血记录验证
export {
  validateTransfusionRecord,
  validateTransfusionRecords,
} from './validate_transfusion.js';

// 检验记录验证
export {
  validateLabRecord,
  validateLabRecords,
} from './validate_lab.js';

// 护理记录验证
export {
  validateNursingRecord,
  validateNursingRecords,
} from './validate_nursing.js';

// 报告生成
export {
  calculateSummary,
  generateDataQualityReport,
  generateTextReport,
} from './report_generator.js';

// 导入类型用于函数签名
import type {
  RawTransfusionRecord,
  RawLabRecord,
  RawNursingRecord,
  DataQualityReport,
} from './types.js';

import { validateTransfusionRecords } from './validate_transfusion.js';
import { validateLabRecords } from './validate_lab.js';
import { validateNursingRecords } from './validate_nursing.js';
import { generateDataQualityReport } from './report_generator.js';

/**
 * 便捷函数：验证所有数据并生成报告
 */
export async function validateAllData(
  transfusionRecords: RawTransfusionRecord[],
  labRecords: RawLabRecord[],
  nursingRecords: RawNursingRecord[]
): Promise<DataQualityReport> {
  const transfusionResults = validateTransfusionRecords(transfusionRecords);
  const labResults = validateLabRecords(labRecords);
  const nursingResults = validateNursingRecords(nursingRecords);

  return generateDataQualityReport(transfusionResults, labResults, nursingResults);
}