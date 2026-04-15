/**
 * Excel 导出器
 * 将告警列表导出为 Excel 格式（使用 xlsx 库）
 */

import { Alert } from '../rules/types.js';
import * as fs from 'fs';
import * as path from 'path';
import * as XLSX from 'xlsx';

export interface ExcelExportOptions {
  outputPath: string;
}

export interface ExcelSheetData {
  name: string;
  headers: string[];
  rows: (string | number | boolean | null)[][];
}

/**
 * 将告警列表转换为 Excel 工作表数据
 */
export function alertsToExcelSheets(alerts: Alert[]): ExcelSheetData[] {
  // Sheet 1: 告警明细
  const alertHeaders = [
    '告警ID',
    '告警类型',
    '告警级别',
    '告警标题',
    '告警描述',
    '患者ID',
    '输血事件ID',
    '检验记录ID',
    '告警时间',
    '参考时间'
  ];

  const alertRows = alerts.map(alert => [
    alert.id,
    alert.type,
    alert.level,
    alert.title,
    alert.description,
    alert.patientId,
    alert.transfusionIds.join(';'),
    alert.specimenIds.join(';'),
    alert.detectedAt.toISOString(),
    alert.referenceTime.toISOString()
  ]);

  // Sheet 2: 统计汇总
  const criticalCount = alerts.filter(a => a.level === 'critical').length;
  const warningCount = alerts.filter(a => a.level === 'warning').length;
  const infoCount = alerts.filter(a => a.level === 'info').length;

  const summaryHeaders = ['统计项', '数值'];
  const summaryRows: (string | number)[][] = [
    ['告警总数', alerts.length],
    ['严重告警 (critical)', criticalCount],
    ['警告告警 (warning)', warningCount],
    ['提示告警 (info)', infoCount],
    ['生成时间', new Date().toISOString()]
  ];

  // Sheet 3: 按患者汇总
  const patientMap = new Map<string, number>();
  for (const alert of alerts) {
    patientMap.set(alert.patientId, (patientMap.get(alert.patientId) || 0) + 1);
  }

  const patientHeaders = ['患者ID', '告警数量'];
  const patientRows: (string | number)[][] = Array.from(patientMap.entries()).map(
    ([patientId, count]) => [patientId, count]
  );

  return [
    { name: '告警明细', headers: alertHeaders, rows: alertRows },
    { name: '统计汇总', headers: summaryHeaders, rows: summaryRows },
    { name: '患者汇总', headers: patientHeaders, rows: patientRows }
  ];
}

/**
 * 将告警列表导出为 Excel 文件
 */
export async function exportToExcel(alerts: Alert[], options: ExcelExportOptions): Promise<string> {
  const { outputPath } = options;

  // 创建工作簿
  const workbook = XLSX.utils.book_new();

  // 转换告警数据为工作表
  const sheets = alertsToExcelSheets(alerts);

  for (const sheet of sheets) {
    // 将表头和数据合并
    const data = [sheet.headers, ...sheet.rows];
    // 创建工作表
    const worksheet = XLSX.utils.aoa_to_sheet(data);

    // 添加到工作簿
    XLSX.utils.book_append_sheet(workbook, worksheet, sheet.name);
  }

  // 确保输出目录存在
  const outputDir = path.dirname(outputPath);
  await fs.promises.mkdir(outputDir, { recursive: true });

  // 写入文件
  await XLSX.writeFile(workbook, outputPath);

  return outputPath;
}
