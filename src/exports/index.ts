/**
 * 导出模块 - 统一导出
 * 支持 CSV、JSON、Excel 格式导出
 */

export { exportToCSV, alertsToCSV } from './csv_exporter.js';
export type { CsvExportOptions } from './csv_exporter.js';

export { exportToJSON, alertsToJsonData } from './json_exporter.js';
export type { JsonExportOptions, JsonExportResult, SerializableAlert } from './json_exporter.js';

export { exportToExcel, alertsToExcelSheets } from './excel_exporter.js';
export type { ExcelExportOptions, ExcelSheetData } from './excel_exporter.js';

import { Alert } from '../rules/types.js';
import * as fs from 'fs';
import * as path from 'path';

export interface ExportOptions {
  outputDir: string;
  formats: ('csv' | 'json' | 'excel')[];
  prefix?: string;
}

export interface ExportResult {
  csvPath?: string;
  jsonPath?: string;
  excelPath?: string;
}

/**
 * 批量导出告警列表为多种格式
 */
export async function exportAlerts(
  alerts: Alert[],
  options: ExportOptions
): Promise<ExportResult> {
  const { outputDir, formats, prefix = 'alerts' } = options;
  const result: ExportResult = {};

  // 确保输出目录存在
  await fs.promises.mkdir(outputDir, { recursive: true });

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);

  if (formats.includes('csv')) {
    const csvPath = path.join(outputDir, `${prefix}_${timestamp}.csv`);
    const { exportToCSV } = await import('./csv_exporter.js');
    result.csvPath = await exportToCSV(alerts, { outputPath: csvPath });
  }

  if (formats.includes('json')) {
    const jsonPath = path.join(outputDir, `${prefix}_${timestamp}.json`);
    const { exportToJSON } = await import('./json_exporter.js');
    result.jsonPath = await exportToJSON(alerts, { outputPath: jsonPath });
  }

  if (formats.includes('excel')) {
    const excelPath = path.join(outputDir, `${prefix}_${timestamp}.xlsx`);
    const { exportToExcel } = await import('./excel_exporter.js');
    result.excelPath = await exportToExcel(alerts, { outputPath: excelPath });
  }

  return result;
}
