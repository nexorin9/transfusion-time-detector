/**
 * 流式 CSV 解析器 - 性能优化版本
 * 支持大批量数据的流式处理和批量迭代
 */

import { parse } from 'csv-parse';
import fs from 'fs';
import path from 'path';

export interface CSVParseOptions {
  columns?: boolean | string[];
  skip_empty_lines?: boolean;
  delimiter?: string;
  quote?: string | null;
  escape?: string | null;
  cast?: boolean;
  cast_date?: boolean;
}

export interface BatchOptions {
  /** 每批次记录数 */
  batchSize?: number;
  /** 最大记录数（0 = 无限制） */
  maxRecords?: number;
}

/**
 * 批量记录迭代器 - 用于大文件流式处理
 * 提供事件驱动的批处理能力
 */
export class BatchIterator {
  private parser: ReturnType<typeof parse>;
  private readable: fs.ReadStream;
  private records: Record<string, string>[] = [];
  private batchSize: number;
  private maxRecords: number;
  private totalProcessed: number = 0;
  private batchHandlers: Array<(batch: Record<string, string>[], total: number) => void> = [];
  private errorHandlers: Array<(error: Error) => void> = [];
  private isConsuming: boolean = false;
  private isPaused: boolean = false;

  constructor(
    filePath: string,
    options: CSVParseOptions = {},
    batchOptions: BatchOptions = {}
  ) {
    this.batchSize = batchOptions.batchSize ?? 1000;
    this.maxRecords = batchOptions.maxRecords ?? 0;

    this.parser = parse({
      columns: options.columns ?? true,
      skip_empty_lines: options.skip_empty_lines ?? true,
      delimiter: options.delimiter ?? ',',
      quote: options.quote ?? '"',
      escape: options.escape ?? null,
      cast: options.cast ?? false,
      cast_date: options.cast_date ?? false,
    });

    this.readable = fs.createReadStream(filePath);
    this.setupListeners();
    this.readable.pipe(this.parser);
  }

  private setupListeners(): void {
    this.parser.on('error', (err) => {
      this.errorHandlers.forEach(handler => handler(new Error(`CSV 解析错误: ${err.message}`)));
    });

    this.readable.on('error', (err) => {
      this.errorHandlers.forEach(handler => handler(new Error(`文件读取错误: ${err.message}`)));
    });
  }

  /**
   * 注册批次处理回调
   */
  onBatch(handler: (batch: Record<string, string>[], total: number) => void): void {
    this.batchHandlers.push(handler);
  }

  /**
   * 注册错误处理回调
   */
  onError(handler: (error: Error) => void): void {
    this.errorHandlers.push(handler);
  }

  /**
   * 开始流式消费数据
   * 返回一个 Promise，在所有数据处理完成后 resolve
   */
  async consume(): Promise<number> {
    if (this.isConsuming) {
      throw new Error('Already consuming');
    }
    this.isConsuming = true;

    return new Promise((resolve, reject) => {
      this.parser.on('readable', () => {
        let record: Record<string, string> | null;
        while ((record = this.parser.read()) !== null) {
          if (this.maxRecords > 0 && this.totalProcessed >= this.maxRecords) {
            this.readable.destroy();
            break;
          }

          this.records.push(record);
          this.totalProcessed++;

          if (this.records.length >= this.batchSize) {
            const batch = this.records.splice(0, this.batchSize);
            this.batchHandlers.forEach(handler => handler(batch, this.totalProcessed));
          }
        }
      });

      this.parser.on('end', () => {
        // 处理剩余记录
        if (this.records.length > 0) {
          const batch = this.records.splice(0, this.records.length);
          this.batchHandlers.forEach(handler => handler(batch, this.totalProcessed));
        }
        resolve(this.totalProcessed);
      });

      this.parser.on('error', (err) => {
        reject(new Error(`CSV 解析错误: ${err.message}`));
      });

      this.readable.on('error', (err) => {
        reject(new Error(`文件读取错误: ${err.message}`));
      });
    });
  }

  /**
   * 获取已处理的记录总数
   */
  getTotalProcessed(): number {
    return this.totalProcessed;
  }

  /**
   * 关闭迭代器
   */
  close(): void {
    this.readable.destroy();
  }
}

/**
 * 创建批量迭代器
 */
export function createBatchIterator(
  filePath: string,
  options: CSVParseOptions = {},
  batchOptions: BatchOptions = {}
): BatchIterator {
  return new BatchIterator(filePath, options, batchOptions);
}

/**
 * 快速加载 CSV（仍然全部加载到内存，但使用更高效的解析）
 * 适用于中小文件（< 50000 条记录）
 */
export async function parseCSVFast(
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
      cast: options.cast ?? true, // 启用类型转换加速
      cast_date: options.cast_date ?? true,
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

/**
 * 智能加载策略 - 根据文件大小自动选择加载方式
 * - 小文件（< 10MB）：直接全部加载
 * - 大文件（>= 10MB）：流式批量处理
 */
export async function parseCSVSmart(
  filePath: string,
  options: CSVParseOptions = {},
  batchOptions: BatchOptions = {}
): Promise<{
  records: Record<string, string>[];
  totalCount: number;
  isStreaming: boolean;
}> {
  const stats = fs.statSync(filePath);
  const fileSizeMB = stats.size / (1024 * 1024);

  // 小于 10MB 使用快速加载
  if (fileSizeMB < 10) {
    const records = await parseCSVFast(filePath, options);
    return { records, totalCount: records.length, isStreaming: false };
  }

  // 大文件使用流式批量加载（兼容接口，返回全部记录）
  const records: Record<string, string>[] = [];
  const iterator = createBatchIterator(filePath, options, batchOptions);

  iterator.onBatch((batch) => {
    records.push(...batch);
  });

  await iterator.consume();

  return { records, totalCount: records.length, isStreaming: true };
}

/**
 * 获取文件大小信息
 */
export function getFileInfo(filePath: string): {
  sizeBytes: number;
  sizeMB: number;
  recordEstimate: number;
} {
  const stats = fs.statSync(filePath);
  const sizeBytes = stats.size;
  const sizeMB = sizeBytes / (1024 * 1024);
  // 假设每条记录平均约 200 字节
  const recordEstimate = Math.round(sizeBytes / 200);

  return { sizeBytes, sizeMB, recordEstimate };
}
