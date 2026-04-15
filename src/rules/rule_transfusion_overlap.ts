/**
 * 规则5：同一患者输血事件时间轴重叠（事件重叠）
 * 告警级别：critical
 */

import { Alert, AlertLevel, DetectionRule, RuleConfig, AlertType } from './types.js';
import { TransfusionEvent, LabResult } from '../timeline/types.js';

/**
 * 时间容差（毫秒）：如果两个输血事件开始时间差小于此值，认为是重叠
 * 默认 1 分钟
 */
const DEFAULT_TIME_TOLERANCE_MS = 60 * 1000;

export class RuleTransfusionOverlap implements DetectionRule {
  id = 'transfusion_overlap';
  name = '输血事件时间重叠';
  description = '检测同一患者存在时间重叠的多条输血记录';
  level: AlertLevel = 'critical';

  detect(
    transfusionEvents: TransfusionEvent[],
    _labResults: LabResult[],
    _config?: RuleConfig
  ): Alert[] {
    const alerts: Alert[] = [];

    // 输血事件已按时间排序
    for (let i = 0; i < transfusionEvents.length; i++) {
      for (let j = i + 1; j < transfusionEvents.length; j++) {
        const current = transfusionEvents[i];
        const next = transfusionEvents[j];

        // 如果下一个输血开始时间早于当前输血结束时间，认为重叠
        // （考虑到时间容差）
        if (next.startTime.getTime() < current.endTime.getTime() + DEFAULT_TIME_TOLERANCE_MS) {
          // 发现重叠，但要注意可能已经被之前的重叠告警覆盖
          // 这里只报告相邻事件的重叠
          alerts.push(this.createAlert(current, next));
        }
      }
    }

    return alerts;
  }

  private createAlert(t1: TransfusionEvent, t2: TransfusionEvent): Alert {
    // 计算重叠时间
    const overlapStart = t2.startTime;
    const overlapEnd = t1.endTime < t2.endTime ? t1.endTime : t2.endTime;
    const overlapMs = overlapEnd.getTime() - overlapStart.getTime();
    const overlapMinutes = Math.floor(overlapMs / 60000);

    return {
      id: `alert_${this.id}_${t1.transfusionId}_${t2.transfusionId}_${Date.now()}`,
      type: 'transfusion_overlap' as AlertType,
      level: this.level,
      title: '输血事件时间重叠',
      description: `患者${t1.patientId}存在时间重叠的输血记录：输血号${t1.transfusionId}（${t1.startTime.toISOString()} ~ ${t1.endTime.toISOString()}，${t1.bloodProduct}）与输血号${t2.transfusionId}（${t2.startTime.toISOString()} ~ ${t2.endTime.toISOString()}，${t2.bloodProduct}）重叠约${overlapMinutes}分钟。`,
      patientId: t1.patientId,
      transfusionIds: [t1.transfusionId, t2.transfusionId],
      specimenIds: [],
      detectedAt: new Date(),
      referenceTime: t2.startTime,
      metadata: {
        overlapStart,
        overlapEnd,
        overlapMs,
        t1StartTime: t1.startTime,
        t1EndTime: t1.endTime,
        t2StartTime: t2.startTime,
        t2EndTime: t2.endTime,
        t1BloodProduct: t1.bloodProduct,
        t2BloodProduct: t2.bloodProduct,
      },
    };
  }
}
