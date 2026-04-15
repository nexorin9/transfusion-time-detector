/**
 * 规则3：输血结束时间 + 时间窗 > 检验采样时间（采样时间窗过短）
 * 告警级别：warning（可配置）
 * 默认时间窗：30分钟
 */

import { Alert, AlertLevel, DetectionRule, RuleConfig, AlertType } from './types.js';
import { TransfusionEvent, LabResult } from '../timeline/types.js';

/** 默认最短采样时间窗：30分钟 */
const DEFAULT_MIN_SPECIMEN_WINDOW_MS = 30 * 60 * 1000;

export class RuleSpecimenTimeWindowTooShort implements DetectionRule {
  id = 'specimen_time_window_too_short';
  name = '采样时间窗过短';
  description = '检测输血结束后短时间内即进行检验采样的异常情况';
  level: AlertLevel = 'warning';

  detect(
    transfusionEvents: TransfusionEvent[],
    labResults: LabResult[],
    config?: RuleConfig
  ): Alert[] {
    const alerts: Alert[] = [];

    // 获取配置的时间窗
    const minWindowMs = config?.timeWindows?.minSpecimenWindowMs ?? DEFAULT_MIN_SPECIMEN_WINDOW_MS;

    for (const lab of labResults) {
      // 查找该检验采样时间之前的最近一次输血
      const relevantTransfusions = transfusionEvents.filter(
        t => t.endTime <= lab.specimenTime
      );

      if (relevantTransfusions.length > 0) {
        // 获取结束时间最接近检验采样时间的输血
        const closestTransfusion = relevantTransfusions.reduce(
          ( closest, t ) =>
            (lab.specimenTime.getTime() - t.endTime.getTime()) <
            (lab.specimenTime.getTime() - closest.endTime.getTime())
              ? t
              : closest
        );

        const timeDiffMs = lab.specimenTime.getTime() - closestTransfusion.endTime.getTime();

        // 如果时间差小于最小时间窗，发出告警
        if (timeDiffMs < minWindowMs && timeDiffMs >= 0) {
          alerts.push(this.createAlert(lab, closestTransfusion, timeDiffMs));
        }
      }
    }

    return alerts;
  }

  private createAlert(lab: LabResult, transfusion: TransfusionEvent, timeDiffMs: number): Alert {
    const timeDiffMinutes = Math.floor(timeDiffMs / 60000);

    return {
      id: `alert_${this.id}_${lab.specimenId}_${Date.now()}`,
      type: 'specimen_time_window_too_short' as AlertType,
      level: this.level,
      title: '采样时间窗过短',
      description: `患者${lab.patientId}的检验记录（标本号：${lab.specimenId}，项目：${lab.testItem}）采样时间为${lab.specimenTime.toISOString()}，距离输血结束时间${transfusion.endTime.toISOString()}仅${timeDiffMinutes}分钟，时间窗过短（建议≥30分钟）。`,
      patientId: lab.patientId,
      transfusionIds: [transfusion.transfusionId],
      specimenIds: [lab.specimenId],
      detectedAt: new Date(),
      referenceTime: lab.specimenTime,
      metadata: {
        transfusionEndTime: transfusion.endTime,
        specimenTime: lab.specimenTime,
        timeDiffMs,
        bloodProduct: transfusion.bloodProduct,
      },
    };
  }
}
