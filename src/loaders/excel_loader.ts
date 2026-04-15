import * as XLSX from 'xlsx';
import fs from 'fs';

export interface ExcelParseOptions {
  sheet?: string | number;
  header?: number | string[];
  range?: number | string;
  defval?: unknown;
}

function getSheetName(workbook: XLSX.WorkBook, sheet?: string | number): XLSX.Sheet {
  if (sheet === undefined) {
    return workbook.Sheets[workbook.SheetNames[0]];
  }
  if (typeof sheet === 'number') {
    const sheetName = workbook.SheetNames[sheet];
    if (!sheetName) {
      throw new Error(`工作表索引 ${sheet} 不存在`);
    }
    return workbook.Sheets[sheetName];
  }
  if (!workbook.Sheets[sheet]) {
    throw new Error(`工作表 "${sheet}" 不存在`);
  }
  return workbook.Sheets[sheet];
}

export function parseExcel(
  filePath: string,
  options: ExcelParseOptions = {}
): Record<string, unknown>[] {
  if (!fs.existsSync(filePath)) {
    throw new Error(`文件不存在: ${filePath}`);
  }

  const workbook = XLSX.readFile(filePath);
  const sheet = getSheetName(workbook, options.sheet);

  const { header = 1, range, defval } = options;
  const sheetJson = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    header,
    range,
    defval,
    raw: false,
  });

  if (sheetJson.length === 0) {
    return [];
  }

  const headers = sheetJson[0] as Record<string, unknown>;
  if (typeof headers === 'string' || typeof headers === 'number') {
    return sheetJson.slice(1) as Record<string, unknown>[];
  }

  return sheetJson.map((row) => {
    const record: Record<string, unknown> = {};
    const rowObj = row as Record<string, unknown>;
    for (const [key, value] of Object.entries(rowObj)) {
      const numKey = Number(key);
      if (!isNaN(numKey) && numKey >= 0) {
        const headerValue = headers[key];
        if (headerValue !== undefined) {
          record[String(headerValue)] = value;
        }
      } else {
        record[key] = value;
      }
    }
    return record;
  });
}

export function parseExcelSheetNames(filePath: string): string[] {
  if (!fs.existsSync(filePath)) {
    throw new Error(`文件不存在: ${filePath}`);
  }

  const workbook = XLSX.readFile(filePath);
  return workbook.SheetNames;
}

export function parseExcelAllSheets(
  filePath: string,
  options: ExcelParseOptions = {}
): Map<string, Record<string, unknown>[]> {
  if (!fs.existsSync(filePath)) {
    throw new Error(`文件不存在: ${filePath}`);
  }

  const workbook = XLSX.readFile(filePath);
  const result = new Map<string, Record<string, unknown>[]>();

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const sheetData = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
      header: 1,
      raw: false,
    });

    if (sheetData.length === 0) {
      result.set(sheetName, []);
      continue;
    }

    const headers = sheetData[0] as Record<string, unknown>;
    const dataRows = sheetData.slice(1);

    const records = dataRows.map((row) => {
      const record: Record<string, unknown> = {};
      const rowObj = row as Record<string, unknown>;
      for (const [key, value] of Object.entries(rowObj)) {
        const numKey = Number(key);
        if (!isNaN(numKey) && numKey >= 0) {
          const headerValue = headers[key];
          if (headerValue !== undefined) {
            record[String(headerValue)] = value;
          }
        } else {
          record[key] = value;
        }
      }
      return record;
    });

    result.set(sheetName, records);
  }

  return result;
}

export async function loadExcelDirectory(
  dirPath: string,
  options: ExcelParseOptions = {}
): Promise<Map<string, Record<string, unknown>[]>> {
  const result = new Map<string, Record<string, unknown>[]>();

  if (!fs.existsSync(dirPath)) {
    throw new Error(`目录不存在: ${dirPath}`);
  }

  const files = fs.readdirSync(dirPath).filter(
    (file) => (file.endsWith('.xlsx') || file.endsWith('.xls')) && !file.startsWith('~')
  );

  for (const file of files) {
    const filePath = `${dirPath}/${file}`;
    const baseName = path.basename(file, path.extname(file));
    const records = parseExcel(filePath, options);
    result.set(baseName, records);
  }

  return result;
}

import path from 'path';
