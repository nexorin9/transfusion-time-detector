/**
 * 字段映射配置模块
 * 支持用户自定义字段映射，将不同数据源的字段名统一
 */

export interface FieldMapping {
  /** 源字段名 */
  source: string;
  /** 目标字段名 */
  target: string;
  /** 数据类型转换 */
  transform?: 'string' | 'number' | 'boolean' | 'date' | 'passthrough';
  /** 是否必需 */
  required?: boolean;
  /** 默认值（当源字段不存在时使用） */
  defaultValue?: unknown;
}

export interface FieldMappingConfig {
  /** 字段映射规则列表 */
  mappings: FieldMapping[];
  /** 是否忽略未映射的字段 */
  ignoreUnmapped?: boolean;
  /** 是否保留原始字段（创建 _raw 后缀的副本） */
  preserveOriginal?: boolean;
}

/**
 * 默认的输血记录字段映射
 */
export const DEFAULT_TRANSFUSION_MAPPING: FieldMappingConfig = {
  mappings: [
    { source: 'patient_id', target: 'patientId', transform: 'string', required: true },
    { source: 'transfusion_id', target: 'transfusionId', transform: 'string', required: true },
    { source: 'start_time', target: 'startTime', transform: 'date', required: true },
    { source: 'end_time', target: 'endTime', transform: 'date', required: true },
    { source: 'blood_product', target: 'bloodProduct', transform: 'string', required: true },
    { source: 'volume_ml', target: 'volumeMl', transform: 'number', required: false, defaultValue: 0 },
    { source: 'reaction_recorded', target: 'reactionRecorded', transform: 'boolean', required: false, defaultValue: false },
    { source: 'reaction_time', target: 'reactionTime', transform: 'date', required: false },
    { source: 'reaction_type', target: 'reactionType', transform: 'string', required: false },
  ],
  ignoreUnmapped: true,
  preserveOriginal: false,
};

/**
 * 默认的检验结果字段映射
 */
export const DEFAULT_LAB_RESULT_MAPPING: FieldMappingConfig = {
  mappings: [
    { source: 'patient_id', target: 'patientId', transform: 'string', required: true },
    { source: 'specimen_id', target: 'specimenId', transform: 'string', required: true },
    { source: 'test_item', target: 'testItem', transform: 'string', required: true },
    { source: 'specimen_time', target: 'specimenTime', transform: 'date', required: true },
    { source: 'result_time', target: 'resultTime', transform: 'date', required: true },
    { source: 'result_value', target: 'resultValue', transform: 'string', required: true },
    { source: 'result_unit', target: 'resultUnit', transform: 'string', required: false },
    { source: 'abnormal_flag', target: 'abnormalFlag', transform: 'boolean', required: false, defaultValue: false },
  ],
  ignoreUnmapped: true,
  preserveOriginal: false,
};

/**
 * 默认的护理记录字段映射
 */
export const DEFAULT_NURSING_MAPPING: FieldMappingConfig = {
  mappings: [
    { source: 'patient_id', target: 'patientId', transform: 'string', required: true },
    { source: 'record_id', target: 'recordId', transform: 'string', required: true },
    { source: 'event_type', target: 'eventType', transform: 'string', required: true },
    { source: 'event_time', target: 'eventTime', transform: 'date', required: true },
    { source: 'description', target: 'description', transform: 'string', required: false },
  ],
  ignoreUnmapped: true,
  preserveOriginal: false,
};

/**
 * 根据数据类型获取默认映射配置
 */
export function getDefaultMappingConfig(recordType: 'transfusion' | 'lab' | 'nursing'): FieldMappingConfig {
  switch (recordType) {
    case 'transfusion':
      return DEFAULT_TRANSFUSION_MAPPING;
    case 'lab':
      return DEFAULT_LAB_RESULT_MAPPING;
    case 'nursing':
      return DEFAULT_NURSING_MAPPING;
  }
}

/**
 * 应用字段映射
 * @param record 原始记录
 * @param config 映射配置
 * @returns 映射后的记录
 */
export function applyFieldMapping<T extends Record<string, unknown>>(
  record: T,
  config: FieldMappingConfig
): Record<string, unknown> {
  const result: Record<string, unknown> = {};

  // 创建源字段查找映射（支持大小写不敏感）
  const sourceFieldMap = new Map<string, string>();
  for (const key of Object.keys(record)) {
    sourceFieldMap.set(key.toLowerCase(), key);
  }

  // 应用映射规则
  const unmappedSources = new Set<string>();

  for (const mapping of config.mappings) {
    const sourceKey = sourceFieldMap.get(mapping.source.toLowerCase()) ?? mapping.source;
    const hasSource = sourceFieldMap.has(mapping.source.toLowerCase()) || mapping.source in record;

    if (hasSource) {
      const sourceValue = record[sourceKey];
      const transformed = transformValue(sourceValue, mapping.transform ?? 'passthrough', mapping.defaultValue);
      result[mapping.target] = transformed;

      if (config.preserveOriginal) {
        result[`${mapping.target}_raw`] = sourceValue;
      }
    } else if (mapping.required) {
      // 必需字段缺失，使用默认值
      result[mapping.target] = mapping.defaultValue ?? null;
    } else if (mapping.defaultValue !== undefined) {
      result[mapping.target] = mapping.defaultValue;
    }

    if (hasSource) {
      unmappedSources.add(sourceKey);
    }
  }

  // 处理未映射字段
  if (!config.ignoreUnmapped) {
    for (const key of Object.keys(record)) {
      if (!unmappedSources.has(key)) {
        result[key] = record[key];
      }
    }
  }

  return result;
}

/**
 * 转换字段值的数据类型
 */
function transformValue(
  value: unknown,
  transform: 'string' | 'number' | 'boolean' | 'date' | 'passthrough',
  defaultValue?: unknown
): unknown {
  if (value === null || value === undefined || value === '') {
    return defaultValue ?? null;
  }

  switch (transform) {
    case 'string':
      return String(value);

    case 'number': {
      const num = Number(value);
      return isNaN(num) ? (defaultValue ?? null) : num;
    }

    case 'boolean': {
      if (typeof value === 'boolean') return value;
      if (typeof value === 'string') {
        const lower = value.toLowerCase().trim();
        if (lower === 'true' || lower === '1' || lower === '是' || lower === 'yes') return true;
        if (lower === 'false' || lower === '0' || lower === '否' || lower === 'no') return false;
      }
      if (typeof value === 'number') return value !== 0;
      return defaultValue ?? null;
    }

    case 'date': {
      if (value instanceof Date) return value;
      const date = new Date(value as string | number);
      return isNaN(date.getTime()) ? (defaultValue ?? null) : date;
    }

    case 'passthrough':
    default:
      return value;
  }
}

/**
 * 批量应用字段映射
 */
export function applyFieldMappingBatch<T extends Record<string, unknown>>(
  records: T[],
  config: FieldMappingConfig
): Record<string, unknown>[] {
  return records.map(record => applyFieldMapping(record, config));
}

/**
 * 从 JSON 文件加载自定义字段映射
 */
export async function loadFieldMappingFromFile(filePath: string): Promise<FieldMappingConfig> {
  const fs = await import('fs/promises');
  const content = await fs.readFile(filePath, 'utf-8');
  return JSON.parse(content) as FieldMappingConfig;
}

/**
 * 验证字段映射配置
 */
export function validateFieldMappingConfig(config: FieldMappingConfig): string[] {
  const errors: string[] = [];

  if (!config.mappings || !Array.isArray(config.mappings)) {
    errors.push('mappings must be an array');
    return errors;
  }

  for (const mapping of config.mappings) {
    if (!mapping.source) {
      errors.push('mapping.source is required');
    }
    if (!mapping.target) {
      errors.push('mapping.target is required');
    }
    if (mapping.transform && !['string', 'number', 'boolean', 'date', 'passthrough'].includes(mapping.transform)) {
      errors.push(`invalid transform type: ${mapping.transform}`);
    }
  }

  return errors;
}

/**
 * 创建合并的字段映射配置
 */
export function mergeFieldMappingConfigs(
  base: FieldMappingConfig,
  override: Partial<FieldMappingConfig>
): FieldMappingConfig {
  return {
    mappings: override.mappings ?? base.mappings,
    ignoreUnmapped: override.ignoreUnmapped ?? base.ignoreUnmapped,
    preserveOriginal: override.preserveOriginal ?? base.preserveOriginal,
  };
}
