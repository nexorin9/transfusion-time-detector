/**
 * 规则6：输血结束至检验采样时间超过合理上限
 * 告警级别：warning
 * 默认上限：24小时（86400000毫秒）
 */

import { Alert, AlertLevel, DetectionRule, RuleConfig, AlertType } from './types.js';
import { TransfusionEvent, LabResult } from '../timeline/types.js';

/** 默认最大采样时间窗：24小时 */
const DEFAULT_MAX_SPECIMEN_WINDOW_MS = 24 * 60 * 60 * 1000;

export class RuleSpecimenTimeExceedsLimit implements DetectionRule {
  id = 'specimen_time_exceeds_limit';
  name = '输血后采样间隔超限';
  description = '检测输血结束后超过合理时间才进行检验采样的异常情况';
  level: AlertLevel = 'warning';

  detect(
    transfusionEvents: TransfusionEvent[],
    labResults: LabResult[],
    config?: RuleConfig
  ): Alert[] {
    const alerts: Alert[] = [];

    // 获取配置的最大时间窗
    const maxWindowMs = config?.timeWindows?.maxSpecimenWindowMs ?? DEFAULT_MAX_SPECIMEN_WINDOW_MS;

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

        // 如果时间差超过最大时间窗，发出告警
        if (timeDiffMs > maxWindowMs) {
          alerts.push(this.createAlert(lab, closestTransfusion, timeDiffMs));
        }
      }
    }

    return alerts;
  }

  private createAlert(lab: LabResult, transfusion: TransfusionEvent, timeDiffMs: number): Alert {
    const timeDiffHours = Math.floor(timeDiffMs / (60 * 60 * 1000));
    const timeDiffDays = Math.floor(timeDiffHours / 24);
    const remainingHours = timeDiffHours % 24;

    let timeDiffStr = '';
    if (timeDiffDays > 0) {
      timeDiffStr = `${timeDiffDays}天${remainingHours}小时`;
    } else {
      timeDiffStr = `${timeDiffHours}小时`;
    }

    return {
      id: `alert_${this.id}_${lab.specimenId}_${Date.now()}`,
      type: 'specimen_time_exceeds_limit' as AlertType,
      level: this.level,
      title: '输血后采样间隔超限',
      description: `患者${lab.patientId}的检验记录（标本号：${lab.specimenId}，项目：${lab.testItem}）采样时间为${lab.specimenTime.toISOString()}，距离输血结束时间${transfusion.endTime.toISOString()}已过${timeDiffStr}，超过合理上限（建议≤24小时）。`,
      patientId: lab.patientId,
      transfusionIds: [transfusion.transfusionId],
      specimenIds: [lab.specimenId],
      detectedAt: new Date(),
      referenceTime: lab.specimenTime,
      metadata: {
        transfusionEndTime: transfusion.endTime,
        specimenTime: lab.specimenTime,
        timeDiffMs,
        timeDiffHours,
        bloodProduct: transfusion.bloodProduct,
      },
    };
  }
}
