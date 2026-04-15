/**
 * JSON 导出器
 * 将告警列表导出为 JSON 格式
 */

import { Alert } from '../rules/types.js';
import * as fs from 'fs';
import * as path from 'path';

export interface JsonExportOptions {
  outputPath: string;
  encoding?: BufferEncoding;
  prettyPrint?: boolean;
}

export interface SerializableAlert {
  id: string;
  type: string;
  level: string;
  title: string;
  description: string;
  patientId: string;
  transfusionIds: string[];
  specimenIds: string[];
  detectedAt: string;
  referenceTime: string;
  metadata?: Record<string, unknown>;
}

export interface JsonExportResult {
  generatedAt: string;
  version: string;
  totalAlerts: number;
  alerts: SerializableAlert[];
  summary: {
    criticalCount: number;
    warningCount: number;
    infoCount: number;
  };
}

/**
 * 将告警列表转换为可序列化的 JSON 对象
 */
export function alertsToJsonData(alerts: Alert[]): JsonExportResult {
  const serializableAlerts: SerializableAlert[] = alerts.map(alert => ({
    id: alert.id,
    type: alert.type,
    level: alert.level,
    title: alert.title,
    description: alert.description,
    patientId: alert.patientId,
    transfusionIds: alert.transfusionIds,
    specimenIds: alert.specimenIds,
    detectedAt: alert.detectedAt.toISOString(),
    referenceTime: alert.referenceTime.toISOString(),
    metadata: alert.metadata
  }));

  const criticalCount = alerts.filter(a => a.level === 'critical').length;
  const warningCount = alerts.filter(a => a.level === 'warning').length;
  const infoCount = alerts.filter(a => a.level === 'info').length;

  return {
    generatedAt: new Date().toISOString(),
    version: '1.0.0',
    totalAlerts: alerts.length,
    alerts: serializableAlerts,
    summary: {
      criticalCount,
      warningCount,
      infoCount
    }
  };
}

/**
 * 将告警列表导出为 JSON 文件
 */
export async function exportToJSON(alerts: Alert[], options: JsonExportOptions): Promise<string> {
  const { outputPath, encoding = 'utf-8', prettyPrint = true } = options;

  const jsonData = alertsToJsonData(alerts);

  // 确保输出目录存在
  const outputDir = path.dirname(outputPath);
  await fs.promises.mkdir(outputDir, { recursive: true });

  // 写入文件
  const content = prettyPrint
    ? JSON.stringify(jsonData, null, 2)
    : JSON.stringify(jsonData);
  await fs.promises.writeFile(outputPath, content, encoding);

  return outputPath;
}
