import fs from 'fs';
import path from 'path';

export interface JSONParseOptions {
  encoding?: BufferEncoding;
  reviver?: (key: string, value: unknown) => unknown;
}

export async function parseJSON<T = unknown>(
  filePath: string,
  options: JSONParseOptions = {}
): Promise<T> {
  const { encoding = 'utf-8', reviver } = options;

  if (!fs.existsSync(filePath)) {
    throw new Error(`文件不存在: ${filePath}`);
  }

  const content = fs.readFileSync(filePath, encoding);

  try {
    return JSON.parse(content, reviver) as T;
  } catch (err) {
    const error = err as Error;
    throw new Error(`JSON 解析错误 [${filePath}]: ${error.message}`);
  }
}

export async function parseJSONFile<T = unknown>(
  filePath: string,
  options: JSONParseOptions = {}
): Promise<T> {
  return parseJSON<T>(filePath, options);
}

export async function loadJSONDirectory<T = unknown>(
  dirPath: string,
  options: JSONParseOptions = {}
): Promise<Map<string, T>> {
  const result = new Map<string, T>();

  if (!fs.existsSync(dirPath)) {
    throw new Error(`目录不存在: ${dirPath}`);
  }

  const files = fs.readdirSync(dirPath).filter(
    (file) => file.endsWith('.json') && !file.startsWith('.')
  );

  for (const file of files) {
    const filePath = path.join(dirPath, file);
    const baseName = path.basename(file, '.json');
    const data = await parseJSON<T>(filePath, options);
    result.set(baseName, data);
  }

  return result;
}

export interface ConfigData {
  time_windows?: {
    specimen_after_transfusion_min?: number;
    specimen_after_transfusion_max_hours?: number;
    reaction_within_minutes?: number;
  };
  thresholds?: {
    hemoglobin_low?: number;
    platelet_low?: number;
    transfusion_volume_min_ml?: number;
    transfusion_volume_max_ml?: number;
  };
  rules_enabled?: {
    [key: string]: boolean;
  };
}

export async function loadConfig(filePath: string): Promise<ConfigData> {
  return parseJSON<ConfigData>(filePath);
}
