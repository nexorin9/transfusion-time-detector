import { parse } from 'csv-parse';
import fs from 'fs';
import path from 'path';

export interface CSVParseOptions {
  columns?: boolean | string[];
  skip_empty_lines?: boolean;
  delimiter?: string;
  quote?: string | null;
  escape?: string | null;
  header?: boolean;
  cast?: boolean;
  cast_date?: boolean;
}

export interface FieldMapping {
  [targetField: string]: string;
}

const DEFAULT_MAPPINGS: Record<string, FieldMapping> = {
  transfusion: {
    patient_id: 'patient_id',
    transfusion_id: 'transfusion_id',
    start_time: 'start_time',
    end_time: 'end_time',
    blood_product: 'blood_product',
    volume_ml: 'volume_ml',
    reaction_recorded: 'reaction_recorded',
    reaction_time: 'reaction_time',
    reaction_type: 'reaction_type',
  },
  lab: {
    patient_id: 'patient_id',
    specimen_id: 'specimen_id',
    test_item: 'test_item',
    specimen_time: 'specimen_time',
    result_time: 'result_time',
    result_value: 'result_value',
    result_unit: 'result_unit',
    abnormal_flag: 'abnormal_flag',
  },
  nursing: {
    patient_id: 'patient_id',
    record_id: 'record_id',
    event_type: 'event_type',
    event_time: 'event_time',
    description: 'description',
  },
};

/**
 * 移除 BOM 并规范化字段名
 */
function normalizeColumnName(name: string): string {
  return name.replace(/^\ufeff/, '').trim();
}

/**
 * 规范化记录中的所有字段名（移除 BOM）
 */
function normalizeRecordKeys(record: Record<string, string>): Record<string, string> {
  const normalized: Record<string, string> = {};
  for (const [key, value] of Object.entries(record)) {
    normalized[normalizeColumnName(key)] = value;
  }
  return normalized;
}

function applyFieldMapping(
  record: Record<string, string>,
  mapping: FieldMapping
): Record<string, string> {
  // 先规范化字段名（移除 BOM）
  const normalizedRecord = normalizeRecordKeys(record);
  const mapped: Record<string, string> = {};
  for (const [targetField, sourceField] of Object.entries(mapping)) {
    if (sourceField in normalizedRecord) {
      mapped[targetField] = normalizedRecord[sourceField];
    }
  }
  return mapped;
}

export function detectDataType(
  filePath: string,
  headers: string[]
): 'transfusion' | 'lab' | 'nursing' | 'unknown' {
  const lowerHeaders = headers.map((h) => h.toLowerCase());

  if (lowerHeaders.includes('transfusion_id') && lowerHeaders.includes('blood_product')) {
    return 'transfusion';
  }
  if (lowerHeaders.includes('specimen_id') && lowerHeaders.includes('test_item')) {
    return 'lab';
  }
  if (lowerHeaders.includes('record_id') && lowerHeaders.includes('event_type')) {
    return 'nursing';
  }

  return 'unknown';
}

export async function parseCSV(
  filePath: string,
  options: CSVParseOptions = {}
): Promise<Record<string, string>[]> {
  return new Promise((resolve, reject) => {
    const records: Record<string, string>[] = [];
    const parser = parse({
      columns: options.columns ?? true,
      skip_empty_lines: options.skip_empty_lines ?? true,
      delimiter: options.delimiter ?? ',',
      quote: options.quote ?? '"',
      escape: options.escape ?? null,
      cast: options.cast ?? false,
      cast_date: options.cast_date ?? false,
    });

    const readable = fs.createReadStream(filePath);

    parser.on('readable', function () {
      let record: Record<string, string> | null;
      while ((record = parser.read()) !== null) {
        records.push(record);
      }
    });

    parser.on('error', (err) => {
      reject(new Error(`CSV 解析错误 [${filePath}]: ${err.message}`));
    });

    parser.on('end', () => {
      resolve(records);
    });

    readable.pipe(parser);
  });
}

export async function parseCSVWithMapping(
  filePath: string,
  dataType: 'transfusion' | 'lab' | 'nursing' | 'unknown' = 'unknown'
): Promise<Record<string, string>[]> {
  const records = await parseCSV(filePath);

  if (dataType === 'unknown') {
    const firstRecord = records[0];
    if (firstRecord) {
      const detected = detectDataType(filePath, Object.keys(firstRecord));
      if (detected !== 'unknown') {
        return records.map((record) =>
          applyFieldMapping(record, DEFAULT_MAPPINGS[detected])
        );
      }
    }
    return records;
  }

  const mapping = DEFAULT_MAPPINGS[dataType];
  return records.map((record) => applyFieldMapping(record, mapping));
}

export async function loadCSVDirectory(
  dirPath: string,
  dataType?: 'transfusion' | 'lab' | 'nursing' | 'unknown'
): Promise<Map<string, Record<string, string>[]>> {
  const result = new Map<string, Record<string, string>[]>();

  if (!fs.existsSync(dirPath)) {
    throw new Error(`目录不存在: ${dirPath}`);
  }

  const files = fs.readdirSync(dirPath).filter(
    (file) => file.endsWith('.csv') && !file.startsWith('.')
  );

  for (const file of files) {
    const filePath = path.join(dirPath, file);
    const baseName = path.basename(file, '.csv');
    const detectedType = dataType ?? 'unknown';
    const records = await parseCSVWithMapping(filePath, detectedType);
    result.set(baseName, records);
  }

  return result;
}
