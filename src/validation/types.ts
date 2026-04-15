/**
 * 数据验证模块 - 类型定义
 * 定义验证结果、验证错误类型
 */

/**
 * 验证问题类型
 */
export type ValidationIssueType =
  | 'missing_field'        // 必填字段缺失
  | 'invalid_type'         // 数据类型错误
  | 'invalid_value'        // 值域超限
  | 'invalid_format'       // 格式错误
  | 'time_invalid'         // 时间不合理
  | 'time_inconsistency'   // 时间矛盾
  | 'duplicate_id';        // ID重复

/**
 * 验证问题严重级别
 */
export type ValidationSeverity = 'error' | 'warning';

/**
 * 单个验证问题
 */
export interface ValidationIssue {
  type: ValidationIssueType;
  severity: ValidationSeverity;
  field: string;
  message: string;
  value?: string | number | boolean | null;
  rowIndex?: number;
  recordId?: string;
}

/**
 * 单条输血记录验证结果
 */
export interface TransfusionValidationResult {
  isValid: boolean;
  recordId: string;
  patientId: string;
  issues: ValidationIssue[];
}

/**
 * 单条检验记录验证结果
 */
export interface LabValidationResult {
  isValid: boolean;
  specimenId: string;
  patientId: string;
  issues: ValidationIssue[];
}

/**
 * 单条护理记录验证结果
 */
export interface NursingValidationResult {
  isValid: boolean;
  recordId: string;
  patientId: string;
  issues: ValidationIssue[];
}

/**
 * 数据质量统计摘要
 */
export interface DataQualitySummary {
  totalRecords: number;
  validRecords: number;
  invalidRecords: number;
  issueCounts: Record<ValidationIssueType, number>;
  errorCount: number;
  warningCount: number;
}

/**
 * 数据质量报告
 */
export interface DataQualityReport {
  transfusionSummary: DataQualitySummary;
  labSummary: DataQualitySummary;
  nursingSummary: DataQualitySummary;
  transfusionIssues: ValidationIssue[];
  labIssues: ValidationIssue[];
  nursingIssues: ValidationIssue[];
  overallScore: number; // 0-100
  generatedAt: Date;
}

/**
 * 原始记录（CSV解析后的字符串记录）
 */
export interface RawTransfusionRecord {
  patient_id: string;
  transfusion_id: string;
  start_time: string;
  end_time: string;
  blood_product: string;
  volume_ml: string;
  reaction_recorded: string;
  reaction_time?: string;
  reaction_type?: string;
}

export interface RawLabRecord {
  patient_id: string;
  specimen_id: string;
  test_item: string;
  specimen_time: string;
  result_time: string;
  result_value: string;
  result_unit: string;
  abnormal_flag: string;
}

export interface RawNursingRecord {
  patient_id: string;
  record_id: string;
  event_type: string;
  event_time: string;
  description: string;
}