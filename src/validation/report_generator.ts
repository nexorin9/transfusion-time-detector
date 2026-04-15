/**
 * 数据质量报告生成器
 * 生成数据质量统计报告
 */

import {
  DataQualitySummary,
  DataQualityReport,
  ValidationIssue,
  ValidationIssueType,
  TransfusionValidationResult,
  LabValidationResult,
  NursingValidationResult,
} from './types.js';

/**
 * 计算验证结果摘要
 */
export function calculateSummary<T extends { isValid: boolean; issues: ValidationIssue[] }>(
  results: T[]
): DataQualitySummary {
  const issueCounts: Record<ValidationIssueType, number> = {
    missing_field: 0,
    invalid_type: 0,
    invalid_value: 0,
    invalid_format: 0,
    time_invalid: 0,
    time_inconsistency: 0,
    duplicate_id: 0,
  };

  let errorCount = 0;
  let warningCount = 0;

  for (const result of results) {
    for (const issue of result.issues) {
      issueCounts[issue.type]++;
      if (issue.severity === 'error') {
        errorCount++;
      } else {
        warningCount++;
      }
    }
  }

  return {
    totalRecords: results.length,
    validRecords: results.filter((r) => r.isValid).length,
    invalidRecords: results.filter((r) => !r.isValid).length,
    issueCounts,
    errorCount,
    warningCount,
  };
}

/**
 * 从验证结果中提取所有问题
 */
function extractIssues<T extends { issues: ValidationIssue[] }>(results: T[]): ValidationIssue[] {
  return results.flatMap((r) => r.issues);
}

/**
 * 生成数据质量报告
 */
export function generateDataQualityReport(
  transfusionResults: TransfusionValidationResult[],
  labResults: LabValidationResult[],
  nursingResults: NursingValidationResult[]
): DataQualityReport {
  const transfusionSummary = calculateSummary(transfusionResults);
  const labSummary = calculateSummary(labResults);
  const nursingSummary = calculateSummary(nursingResults);

  const transfusionIssues = extractIssues(transfusionResults);
  const labIssues = extractIssues(labResults);
  const nursingIssues = extractIssues(nursingResults);

  // 计算总体质量分数 (0-100)
  const totalRecords =
    transfusionResults.length + labResults.length + nursingResults.length;
  const totalErrors =
    transfusionSummary.errorCount +
    labSummary.errorCount +
    nursingSummary.errorCount;
  const totalWarnings =
    transfusionSummary.warningCount +
    labSummary.warningCount +
    nursingSummary.warningCount;

  // 基础分数 - 每条记录允许1个error或3个warning不扣分
  let overallScore = 100;
  if (totalRecords > 0) {
    // 每1个error扣2分，每3个warning扣1分，最低0分
    const errorPenalty = totalErrors * 2;
    const warningPenalty = Math.ceil(totalWarnings / 3);
    overallScore = Math.max(0, 100 - errorPenalty - warningPenalty);
  }

  return {
    transfusionSummary,
    labSummary,
    nursingSummary,
    transfusionIssues,
    labIssues,
    nursingIssues,
    overallScore,
    generatedAt: new Date(),
  };
}

/**
 * 生成可读的文本报告
 */
export function generateTextReport(report: DataQualityReport): string {
  const lines: string[] = [];

  lines.push('='.repeat(60));
  lines.push('数据质量报告');
  lines.push(`生成时间: ${report.generatedAt.toISOString()}`);
  lines.push('='.repeat(60));
  lines.push('');

  lines.push(`总体质量分数: ${report.overallScore}/100`);
  lines.push('');

  lines.push('-'.repeat(60));
  lines.push('输血记录统计:');
  lines.push(`  总记录数: ${report.transfusionSummary.totalRecords}`);
  lines.push(`  有效记录: ${report.transfusionSummary.validRecords}`);
  lines.push(`  无效记录: ${report.transfusionSummary.invalidRecords}`);
  lines.push(`  错误数: ${report.transfusionSummary.errorCount}`);
  lines.push(`  警告数: ${report.transfusionSummary.warningCount}`);
  if (report.transfusionIssues.length > 0) {
    lines.push('  问题详情:');
    for (const issue of report.transfusionIssues.slice(0, 10)) {
      lines.push(`    - [${issue.severity}] ${issue.field}: ${issue.message}`);
    }
    if (report.transfusionIssues.length > 10) {
      lines.push(`    ... 还有 ${report.transfusionIssues.length - 10} 条问题`);
    }
  }
  lines.push('');

  lines.push('-'.repeat(60));
  lines.push('检验记录统计:');
  lines.push(`  总记录数: ${report.labSummary.totalRecords}`);
  lines.push(`  有效记录: ${report.labSummary.validRecords}`);
  lines.push(`  无效记录: ${report.labSummary.invalidRecords}`);
  lines.push(`  错误数: ${report.labSummary.errorCount}`);
  lines.push(`  警告数: ${report.labSummary.warningCount}`);
  if (report.labIssues.length > 0) {
    lines.push('  问题详情:');
    for (const issue of report.labIssues.slice(0, 10)) {
      lines.push(`    - [${issue.severity}] ${issue.field}: ${issue.message}`);
    }
    if (report.labIssues.length > 10) {
      lines.push(`    ... 还有 ${report.labIssues.length - 10} 条问题`);
    }
  }
  lines.push('');

  lines.push('-'.repeat(60));
  lines.push('护理记录统计:');
  lines.push(`  总记录数: ${report.nursingSummary.totalRecords}`);
  lines.push(`  有效记录: ${report.nursingSummary.validRecords}`);
  lines.push(`  无效记录: ${report.nursingSummary.invalidRecords}`);
  lines.push(`  错误数: ${report.nursingSummary.errorCount}`);
  lines.push(`  警告数: ${report.nursingSummary.warningCount}`);
  if (report.nursingIssues.length > 0) {
    lines.push('  问题详情:');
    for (const issue of report.nursingIssues.slice(0, 10)) {
      lines.push(`    - [${issue.severity}] ${issue.field}: ${issue.message}`);
    }
    if (report.nursingIssues.length > 10) {
      lines.push(`    ... 还有 ${report.nursingIssues.length - 10} 条问题`);
    }
  }
  lines.push('');

  lines.push('='.repeat(60));

  return lines.join('\n');
}