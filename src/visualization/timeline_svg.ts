/**
 * SVG 时间线可视化模块
 * 为单个患者生成 SVG 格式的时间线图
 */

import { TransfusionEvent, LabResult, TimelineEvent } from '../timeline/types.js';
import { Alert } from '../rules/types.js';

/**
 * SVG 时间线配置
 */
export interface TimelineSvgConfig {
  /** SVG 宽度（像素） */
  width: number;
  /** 高度（像素） */
  height: number;
  /** 输血事件条形高度 */
  transfusionBarHeight: number;
  /** 检验结果点半径 */
  labMarkerRadius: number;
  /** 时间轴区域顶部边距 */
  topMargin: number;
  /** 时间轴区域底部边距 */
  bottomMargin: number;
  /** 左侧标签区域宽度 */
  leftMargin: number;
  /** 右侧边距 */
  rightMargin: number;
  /** 输血事件条形颜色 */
  transfusionColor: string;
  /** 输血事件条形背景色 */
  transfusionBgColor: string;
  /** 检验结果点颜色 */
  labMarkerColor: string;
  /** 正常颜色 */
  normalColor: string;
  /** 警告颜色 */
  warningColor: string;
  /** 严重告警颜色 */
  criticalColor: string;
}

/**
 * 时间线数据（单个患者）
 */
export interface PatientTimelineData {
  patientId: string;
  transfusionEvents: TransfusionEvent[];
  labResults: LabResult[];
  /** 与该患者相关的告警 */
  alerts: Alert[];
}

/**
 * SVG 生成选项
 */
export interface GenerateTimelineSvgOptions {
  /** 患者时间线数据 */
  data: PatientTimelineData;
  /** 配置 */
  config?: Partial<TimelineSvgConfig>;
  /** 时间范围（用于统一刻度） */
  timeRange?: { start: Date; end: Date };
}

/**
 * 默认配置
 */
const defaultConfig: TimelineSvgConfig = {
  width: 900,
  height: 300,
  transfusionBarHeight: 24,
  labMarkerRadius: 6,
  topMargin: 50,
  bottomMargin: 30,
  leftMargin: 120,
  rightMargin: 30,
  transfusionColor: '#4A90D9',
  transfusionBgColor: '#E8F4FD',
  labMarkerColor: '#50C878',
  normalColor: '#50C878',
  warningColor: '#FF9800',
  criticalColor: '#F44336',
};

/**
 * 生成 SVG XML 字符串
 */
function buildSvgXml(
  data: PatientTimelineData,
  config: TimelineSvgConfig,
  timeToX: (time: Date) => number
): string {
  const { patientId, transfusionEvents, labResults, alerts } = data;

  // 收集所有相关时间点用于计算范围
  const allTimes: Date[] = [];
  transfusionEvents.forEach(e => {
    allTimes.push(e.startTime);
    allTimes.push(e.endTime);
  });
  labResults.forEach(e => {
    allTimes.push(e.specimenTime);
    allTimes.push(e.resultTime);
  });

  if (allTimes.length === 0) {
    return createEmptySvg(patientId, config);
  }

  const minTime = new Date(Math.min(...allTimes.map(t => t.getTime())));
  const maxTime = new Date(Math.max(...allTimes.map(t => t.getTime())));

  // 添加时间缓冲
  const timeRange = maxTime.getTime() - minTime.getTime();
  const buffer = timeRange * 0.05 || 3600000; // 5% buffer or 1 hour
  const rangeStart = new Date(minTime.getTime() - buffer);
  const rangeEnd = new Date(maxTime.getTime() + buffer);

  // 计算转换函数
  const totalRange = rangeEnd.getTime() - rangeStart.getTime();
  const chartWidth = config.width - config.leftMargin - config.rightMargin;

  const timeToXFn = (time: Date): number => {
    const ratio = (time.getTime() - rangeStart.getTime()) / totalRange;
    return config.leftMargin + ratio * chartWidth;
  };

  // 生成 SVG 内容
  const parts: string[] = [];

  // 添加标题
  parts.push(`<text x="${config.leftMargin}" y="25" font-family="Arial, sans-serif" font-size="16" font-weight="bold">患者 ${patientId} - 输血检验时间线</text>`);

  // 添加图例
  const legendY = config.topMargin - 15;
  parts.push(`<rect x="${config.leftMargin}" y="${legendY - 12}" width="16" height="12" fill="${config.transfusionColor}" rx="2"/>`);
  parts.push(`<text x="${config.leftMargin + 22}" y="${legendY}" font-family="Arial, sans-serif" font-size="11">输血事件</text>`);

  parts.push(`<circle cx="${config.leftMargin + 90}" cy="${legendY - 5}" r="6" fill="${config.labMarkerColor}"/>`);
  parts.push(`<text x="${config.leftMargin + 102}" y="${legendY}" font-family="Arial, sans-serif" font-size="11">检验采样</text>`);

  parts.push(`<rect x="${config.leftMargin + 180}" y="${legendY - 12}" width="16" height="12" fill="${config.criticalColor}" rx="2"/>`);
  parts.push(`<text x="${config.leftMargin + 202}" y="${legendY}" font-family="Arial, sans-serif" font-size="11">告警</text>`);

  // 绘制时间轴基线
  const axisY = config.height - config.bottomMargin;
  parts.push(`<line x1="${config.leftMargin}" y1="${axisY}" x2="${config.width - config.rightMargin}" y2="${axisY}" stroke="#333" stroke-width="1"/>`);

  // 生成时间刻度
  const tickCount = 6;
  for (let i = 0; i <= tickCount; i++) {
    const tickTime = new Date(rangeStart.getTime() + (totalRange * i) / tickCount);
    const x = timeToXFn(tickTime);
    parts.push(`<line x1="${x}" y1="${axisY}" x2="${x}" y2="${axisY + 6}" stroke="#333" stroke-width="1"/>`);
    parts.push(`<text x="${x}" y="${axisY + 20}" font-family="Arial, sans-serif" font-size="10" text-anchor="middle">${formatDateTime(tickTime)}</text>`);
  }

  // 绘制输血事件（横向条形）
  const transfusionY = axisY - 60;
  transfusionEvents.forEach((event, idx) => {
    const x1 = timeToXFn(event.startTime);
    const x2 = timeToXFn(event.endTime);
    const barWidth = Math.max(x2 - x1, 4); // 最小宽度 4px

    // 检查是否有告警关联
    const hasAlert = alerts.some(a =>
      a.transfusionIds.includes(event.transfusionId)
    );
    const barColor = hasAlert ? config.criticalColor : config.transfusionColor;

    // 绘制条形
    parts.push(`<rect x="${x1}" y="${transfusionY}" width="${barWidth}" height="${config.transfusionBarHeight}" fill="${barColor}" rx="3" opacity="0.8">
      <title>输血: ${event.bloodProduct}\n开始: ${formatDateTime(event.startTime)}\n结束: ${formatDateTime(event.endTime)}\n血型: ${event.bloodProduct}</title>
    </rect>`);

    // 如果有反应记录，标记
    if (event.reactionRecorded && event.reactionTime) {
      const reactionX = timeToXFn(event.reactionTime);
      parts.push(`<polygon points="${reactionX},${transfusionY - 5} ${reactionX - 6},${transfusionY + config.transfusionBarHeight + 5} ${reactionX + 6},${transfusionY + config.transfusionBarHeight + 5}" fill="${config.criticalColor}">
        <title>输血反应: ${event.reactionType || '有反应'}</title>
      </polygon>`);
    }

    // 绘制标签
    const labelX = x1 + barWidth / 2;
    parts.push(`<text x="${labelX}" y="${transfusionY - 8}" font-family="Arial, sans-serif" font-size="10" text-anchor="middle" fill="#666">${event.bloodProduct.substring(0, 8)}</text>`);
  });

  // 绘制检验结果（圆形标记）
  const labY = axisY - 100;
  labResults.forEach((result, idx) => {
    const x = timeToXFn(result.specimenTime);
    const hasAlert = alerts.some(a =>
      a.specimenIds.includes(result.specimenId)
    );
    const markerColor = hasAlert ? config.criticalColor :
      (result.abnormalFlag ? config.warningColor : config.labMarkerColor);

    // 绘制外圈（告警时画红圈）
    if (hasAlert) {
      parts.push(`<circle cx="${x}" cy="${labY}" r="${config.labMarkerRadius + 4}" fill="none" stroke="${config.criticalColor}" stroke-width="2" stroke-dasharray="2,1">
        <title>告警关联检验</title>
      </circle>`);
    }

    // 绘制标记点
    parts.push(`<circle cx="${x}" cy="${labY}" r="${config.labMarkerRadius}" fill="${markerColor}">
      <title>检验: ${result.testItem}\n采样: ${formatDateTime(result.specimenTime)}\n结果: ${result.resultValue} ${result.resultUnit}\n${result.abnormalFlag ? '【异常】' : '正常'}</title>
    </circle>`);

    // 异常标记
    if (result.abnormalFlag) {
      parts.push(`<text x="${x + 8}" y="${labY - 8}" font-family="Arial, sans-serif" font-size="10" fill="${config.warningColor}" font-weight="bold">!</text>`);
    }

    // 绘制标签
    const shortLabel = result.testItem.length > 10 ? result.testItem.substring(0, 10) + '...' : result.testItem;
    parts.push(`<text x="${x}" y="${labY - 14}" font-family="Arial, sans-serif" font-size="9" text-anchor="middle" fill="#666">${shortLabel}</text>`);
  });

  // 绘制告警时间区间（红色高亮区间）
  alerts.forEach(alert => {
    const refTime = alert.referenceTime;
    const x = timeToXFn(refTime);
    const alertY = config.topMargin + 30;
    const alertHeight = config.height - config.topMargin - config.bottomMargin - 40;

    // 垂直告警线
    parts.push(`<line x1="${x}" y1="${config.topMargin + 30}" x2="${x}" y2="${config.height - config.bottomMargin}" stroke="${config.criticalColor}" stroke-width="1" stroke-dasharray="4,2" opacity="0.6"/>`);

    // 告警标记
    parts.push(`<rect x="${x - 25}" y="${config.topMargin + 30}" width="50" height="18" fill="${config.criticalColor}" rx="3" opacity="0.9"/>`);
    parts.push(`<text x="${x}" y="${config.topMargin + 43}" font-family="Arial, sans-serif" font-size="10" fill="white" text-anchor="middle">${alert.type}</text>`);
  });

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${config.width} ${config.height}" width="${config.width}" height="${config.height}">
  <style>
    text { font-family: Arial, sans-serif; }
  </style>
  ${parts.join('\n  ')}
</svg>`;
}

/**
 * 创建空 SVG（当没有数据时）
 */
function createEmptySvg(patientId: string, config: TimelineSvgConfig): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${config.width} ${config.height}" width="${config.width}" height="${config.height}">
  <text x="${config.width / 2}" y="${config.height / 2}" font-family="Arial, sans-serif" font-size="14" text-anchor="middle" fill="#999">患者 ${patientId} - 暂无时间线数据</text>
</svg>`;
}

/**
 * 格式化日期时间
 */
function formatDateTime(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${month}-${day} ${hours}:${minutes}`;
}

/**
 * 为单个患者生成 SVG 时间线
 */
export function generateTimelineSvg(options: GenerateTimelineSvgOptions): string {
  const { data, config: userConfig } = options;
  const config = { ...defaultConfig, ...userConfig };

  return buildSvgXml(data, config, (time: Date) => {
    // 这个函数在 buildSvgXml 内部重新计算
    return 0;
  });
}

/**
 * 为多个患者生成 SVG 时间线（返回 Map）
 */
export function generateMultipleTimelines(
  patientsData: PatientTimelineData[],
  outputDir: string,
  config?: Partial<TimelineSvgConfig>
): Map<string, string> {
  const results = new Map<string, string>();

  patientsData.forEach(patientData => {
    const svgContent = generateTimelineSvg({
      data: patientData,
      config,
    });
    results.set(patientData.patientId, svgContent);
  });

  return results;
}

/**
 * 将 SVG 保存到文件
 */
export async function saveSvgToFile(svgContent: string, filePath: string): Promise<void> {
  const fs = await import('fs/promises');
  await fs.writeFile(filePath, svgContent, 'utf-8');
}