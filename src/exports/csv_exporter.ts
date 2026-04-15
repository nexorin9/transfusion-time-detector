/**
 * CSV 导出器
 * 将告警列表导出为标准 CSV 格式
 */

import { Alert } from '../rules/types.js';
import * as fs from 'fs';
import * as path from 'path';

export interface CsvExportOptions {
  outputPath: string;
  includeHeader?: boolean;
  encoding?: BufferEncoding;
}

/**
 * 将告警列表转换为 CSV 格式字符串
 */
export function alertsToCSV(alerts: Alert[]): string {
  const headers = [
    '告警ID',
    '告警类型',
    '告警级别',
    '告警标题',
    '告警描述',
    '患者ID',
    '输血事件ID',
    '检验记录ID',
    '告警时间',
    '参考时间',
    '额外数据'
  ];

  const rows = alerts.map(alert => [
    escapeCSV(alert.id),
    escapeCSV(alert.type),
    escapeCSV(alert.level),
    escapeCSV(alert.title),
    escapeCSV(alert.description),
    escapeCSV(alert.patientId),
    escapeCSV(alert.transfusionIds.join(';')),
    escapeCSV(alert.specimenIds.join(';')),
    escapeCSV(alert.detectedAt.toISOString()),
    escapeCSV(alert.referenceTime.toISOString()),
    escapeCSV(alert.metadata ? JSON.stringify(alert.metadata) : '')
  ]);

  return [headers.join(','), ...rows.map(row => row.join(','))].join('\n');
}

/**
 * 将告警列表导出为 CSV 文件
 */
export async function exportToCSV(alerts: Alert[], options: CsvExportOptions): Promise<string> {
  const { outputPath, encoding = 'utf-8' } = options;

  const csvContent = alertsToCSV(alerts);

  // 确保输出目录存在
  const outputDir = path.dirname(outputPath);
  await fs.promises.mkdir(outputDir, { recursive: true });

  // 写入文件
  await fs.promises.writeFile(outputPath, csvContent, encoding);

  return outputPath;
}

/**
 * 转义 CSV 特殊字符
 */
function escapeCSV(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n') || value.includes('\r')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}
