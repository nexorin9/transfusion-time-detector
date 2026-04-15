/**
 * 时间轴建模模块 - 事件标准化
 * 将输血记录、检验结果、护理记录转换为统一事件模型
 */

import {
  TransfusionEvent,
  LabResult,
  NursingEvent,
  TimelineEvent,
} from './types.js';
import { parseTime, parseTimeField, isValidTimeRange } from './time_parser.js';

/**
 * 输血记录转输血事件
 */
export function normalizeTransfusionRecord(
  record: Record<string, string>,
  sourceFile?: string
): TransfusionEvent | null {
  try {
    const startTime = parseTimeField(record, ['start_time', 'starttime', 'transfusion_start']);
    const endTime = parseTimeField(record, ['end_time', 'endtime', 'transfusion_end']);
    const reactionTime = parseTimeField(record, ['reaction_time', 'reactiontime']);

    if (!startTime || !endTime) {
      console.warn(`输血记录缺少时间字段: ${JSON.stringify(record).slice(0, 100)}`);
      return null;
    }

    if (!isValidTimeRange(startTime) || !isValidTimeRange(endTime)) {
      console.warn(`输血记录时间超出合理范围`);
      return null;
    }

    const volume = parseFloat(record.volume_ml || record.volume || '0');

    return {
      patientId: record.patient_id || record.patientid || '',
      transfusionId: record.transfusion_id || record.transfusionid || '',
      startTime,
      endTime,
      bloodProduct: record.blood_product || record.bloodproduct || '',
      volumeMl: isNaN(volume) ? 0 : volume,
      reactionRecorded: record.reaction_recorded === 'true' ||
        record.reaction_recorded === '1' ||
        record.reaction_recorded === 'yes' ||
        record.reaction_type !== undefined,
      reactionTime: reactionTime || undefined,
      reactionType: record.reaction_type || record.reactiontype || undefined,
    };
  } catch (err) {
    console.warn(`标准化输血记录失败: ${(err as Error).message}`);
    return null;
  }
}

/**
 * 检验记录转检验结果
 */
export function normalizeLabResult(
  record: Record<string, string>,
  sourceFile?: string
): LabResult | null {
  try {
    const specimenTime = parseTimeField(record, ['specimen_time', 'specimentime', 'collect_time']);
    const resultTime = parseTimeField(record, ['result_time', 'resulttime', 'report_time']);

    if (!specimenTime && !resultTime) {
      console.warn(`检验记录缺少时间字段: ${JSON.stringify(record).slice(0, 100)}`);
      return null;
    }

    const effectiveTime = specimenTime || resultTime!;

    if (!isValidTimeRange(effectiveTime)) {
      console.warn(`检验记录时间超出合理范围`);
      return null;
    }

    return {
      patientId: record.patient_id || record.patientid || '',
      specimenId: record.specimen_id || record.specimenid || '',
      testItem: record.test_item || record.testitem || record.item || '',
      specimenTime: specimenTime || resultTime!,
      resultTime: resultTime || specimenTime!,
      resultValue: record.result_value || record.resultvalue || record.value || '',
      resultUnit: record.result_unit || record.resultunit || record.unit || '',
      abnormalFlag: record.abnormal_flag === 'true' ||
        record.abnormal_flag === '1' ||
        record.abnormal_flag === 'yes' ||
        record.abnormal_flag === 'H' ||
        record.abnormal_flag === 'L',
    };
  } catch (err) {
    console.warn(`标准化检验记录失败: ${(err as Error).message}`);
    return null;
  }
}

/**
 * 护理记录转护理事件
 */
export function normalizeNursingRecord(
  record: Record<string, string>,
  sourceFile?: string
): NursingEvent | null {
  try {
    const eventTime = parseTimeField(record, ['event_time', 'eventtime', 'record_time']);

    if (!eventTime) {
      console.warn(`护理记录缺少时间字段: ${JSON.stringify(record).slice(0, 100)}`);
      return null;
    }

    if (!isValidTimeRange(eventTime)) {
      console.warn(`护理记录时间超出合理范围`);
      return null;
    }

    return {
      patientId: record.patient_id || record.patientid || '',
      recordId: record.record_id || record.recordid || '',
      eventType: record.event_type || record.eventtype || '',
      eventTime,
      description: record.description || record.desc || '',
    };
  } catch (err) {
    console.warn(`标准化护理记录失败: ${(err as Error).message}`);
    return null;
  }
}

/**
 * 记录转统一事件
 */
export function normalizeToTimelineEvent(
  record: Record<string, string>,
  eventType: 'transfusion' | 'lab' | 'nursing',
  sourceFile?: string
): TimelineEvent | null {
  let normalizedData: TransfusionEvent | LabResult | NursingEvent | null = null;
  let eventId = '';
  let eventTime: Date | undefined;

  switch (eventType) {
    case 'transfusion':
      normalizedData = normalizeTransfusionRecord(record, sourceFile);
      if (normalizedData) {
        eventId = normalizedData.transfusionId || `transfusion_${Date.now()}`;
        eventTime = normalizedData.startTime;
      }
      break;
    case 'lab':
      normalizedData = normalizeLabResult(record, sourceFile);
      if (normalizedData) {
        eventId = normalizedData.specimenId || `lab_${Date.now()}`;
        eventTime = normalizedData.specimenTime;
      }
      break;
    case 'nursing':
      normalizedData = normalizeNursingRecord(record, sourceFile);
      if (normalizedData) {
        eventId = normalizedData.recordId || `nursing_${Date.now()}`;
        eventTime = normalizedData.eventTime;
      }
      break;
  }

  if (!normalizedData || !eventTime) {
    return null;
  }

  return {
    patientId: normalizedData.patientId || '',
    eventId,
    eventType,
    eventTime,
    endTime: 'endTime' in normalizedData ? normalizedData.endTime : undefined,
    data: normalizedData,
    sourceFile,
  };
}

/**
 * 批量标准化记录
 */
export function normalizeRecords(
  records: Record<string, string>[],
  eventType: 'transfusion' | 'lab' | 'nursing',
  sourceFile?: string
): TimelineEvent[] {
  const events: TimelineEvent[] = [];

  for (const record of records) {
    const event = normalizeToTimelineEvent(record, eventType, sourceFile);
    if (event) {
      events.push(event);
    }
  }

  return events;
}
