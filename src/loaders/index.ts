export {
  parseCSV,
  parseCSVWithMapping,
  loadCSVDirectory,
  detectDataType,
  type CSVParseOptions,
  type FieldMapping,
} from './csv_loader.js';

export {
  parseJSON,
  parseJSONFile,
  loadJSONDirectory,
  loadConfig,
  type JSONParseOptions,
  type ConfigData,
} from './json_loader.js';

export {
  parseExcel,
  parseExcelSheetNames,
  parseExcelAllSheets,
  loadExcelDirectory,
  type ExcelParseOptions,
} from './excel_loader.js';

// 流式处理优化
export {
  createBatchIterator,
  parseCSVFast,
  parseCSVSmart,
  getFileInfo,
  type BatchIterator,
  type BatchOptions,
} from './streaming_csv_loader.js';

import fs from 'fs';
import path from 'path';
import { parseCSV, parseCSVWithMapping } from './csv_loader.js';
import { parseJSON, loadConfig, ConfigData } from './json_loader.js';
import { parseExcel } from './excel_loader.js';
import { parseCSVSmart, getFileInfo, createBatchIterator } from './streaming_csv_loader.js';

export type SupportedFormat = 'csv' | 'json' | 'xlsx' | 'xls';

export interface LoadOptions {
  format?: SupportedFormat;
  dataType?: 'transfusion' | 'lab' | 'nursing' | 'unknown';
  encoding?: BufferEncoding;
  /** 快速模式：使用流式加载大文件 */
  fastMode?: boolean;
  /** 大文件阈值（MB），默认 10MB */
  largeFileThresholdMB?: number;
}

function detectFormat(filePath: string): SupportedFormat | null {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case '.csv':
      return 'csv';
    case '.json':
      return 'json';
    case '.xlsx':
    case '.xls':
      return ext.slice(1) as SupportedFormat;
    default:
      return null;
  }
}

export async function loadFile(
  filePath: string,
  options: LoadOptions = {}
): Promise<unknown> {
  const format = options.format ?? detectFormat(filePath);

  if (!format) {
    throw new Error(`不支持的文件格式: ${filePath}`);
  }

  switch (format) {
    case 'csv':
      return parseCSVWithMapping(filePath, options.dataType);
    case 'json':
      return parseJSON(filePath, { encoding: options.encoding });
    case 'xlsx':
    case 'xls':
      return parseExcel(filePath);
    default:
      throw new Error(`不支持的格式: ${format}`);
  }
}

/**
 * 使用流式方式加载 CSV 文件（用于大文件优化）
 */
async function loadFileStreaming(
  filePath: string,
  dataType: 'transfusion' | 'lab' | 'nursing' | 'unknown',
  options: LoadOptions = {}
): Promise<Record<string, string>[]> {
  const threshold = options.largeFileThresholdMB ?? 10;

  try {
    const fileInfo = getFileInfo(filePath);

    if (fileInfo.sizeMB < threshold) {
      // 小文件：直接使用普通加载
      return parseCSVWithMapping(filePath, dataType);
    }

    // 大文件：使用智能加载（自动选择流式或批量）
    const result = await parseCSVSmart(filePath, {}, { batchSize: 1000 });
    return result.records;
  } catch (err) {
    // 流式加载失败时回退到普通加载
    console.warn(`流式加载失败 [${filePath}]，回退到普通加载: ${(err as Error).message}`);
    return parseCSVWithMapping(filePath, dataType);
  }
}

export async function loadDataFiles(
  dataDir: string,
  options: LoadOptions = {}
): Promise<{
  transfusion: Record<string, string>[];
  lab: Record<string, string>[];
  nursing: Record<string, string>[];
  config: ConfigData | null;
}> {
  const result = {
    transfusion: [] as Record<string, string>[],
    lab: [] as Record<string, string>[],
    nursing: [] as Record<string, string>[],
    config: null as ConfigData | null,
  };

  if (!fs.existsSync(dataDir)) {
    throw new Error(`数据目录不存在: ${dataDir}`);
  }

  const files = fs.readdirSync(dataDir);
  const useStreaming = options.fastMode ?? false;

  for (const file of files) {
    if (file.startsWith('.')) continue;

    const filePath = path.join(dataDir, file);

    if (fs.statSync(filePath).isDirectory()) {
      continue;
    }

    const format = detectFormat(filePath);
    if (!format) continue;

    try {
      const baseName = path.basename(file, path.extname(file));
      let data: Record<string, string>[] = [];

      if (baseName.includes('transfusion')) {
        if (useStreaming && format === 'csv') {
          data = await loadFileStreaming(filePath, 'transfusion', options);
        } else {
          data = (await loadFile(filePath, { ...options, dataType: 'transfusion' })) as Record<string, string>[];
        }
        result.transfusion = result.transfusion.concat(data);
      } else if (baseName.includes('lab')) {
        if (useStreaming && format === 'csv') {
          data = await loadFileStreaming(filePath, 'lab', options);
        } else {
          data = (await loadFile(filePath, { ...options, dataType: 'lab' })) as Record<string, string>[];
        }
        result.lab = result.lab.concat(data);
      } else if (baseName.includes('nursing')) {
        if (useStreaming && format === 'csv') {
          data = await loadFileStreaming(filePath, 'nursing', options);
        } else {
          data = (await loadFile(filePath, { ...options, dataType: 'nursing' })) as Record<string, string>[];
        }
        result.nursing = result.nursing.concat(data);
      } else if (baseName.includes('config')) {
        result.config = (await loadFile(filePath, options)) as ConfigData;
      } else {
        data = (await loadFile(filePath, options)) as Record<string, string>[];
        if (Array.isArray(data) && data.length > 0) {
          const firstRecord = data[0] as Record<string, unknown>;
          const keys = Object.keys(firstRecord);
          if (keys.includes('transfusion_id') || keys.includes('blood_product')) {
            result.transfusion = result.transfusion.concat(data);
          } else if (keys.includes('specimen_id') || keys.includes('test_item')) {
            result.lab = result.lab.concat(data);
          } else if (keys.includes('record_id') || keys.includes('event_type')) {
            result.nursing = result.nursing.concat(data);
          }
        }
      }
    } catch (err) {
      console.warn(`加载文件失败 [${file}]: ${(err as Error).message}`);
    }
  }

  return result;
}
