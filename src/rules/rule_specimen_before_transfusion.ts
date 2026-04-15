/**
 * 规则1：检验采样时间 < 输血开始时间（时间倒置）
 * 告警级别：critical
 */

import { Alert, AlertLevel, DetectionRule, RuleConfig, AlertType } from './types.js';
import { TransfusionEvent, LabResult } from '../timeline/types.js';

export class RuleSpecimenBeforeTransfusion implements DetectionRule {
  id = 'specimen_before_transfusion';
  name = '检验采样时间早于输血开始';
  description = '检测检验采样时间在输血开始之前的异常情况';
  level: AlertLevel = 'critical';

  detect(
    transfusionEvents: TransfusionEvent[],
    labResults: LabResult[],
    _config?: RuleConfig
  ): Alert[] {
    const alerts: Alert[] = [];

    for (const lab of labResults) {
      // 查找该检验采样时间之后的最近一次输血
      const relevantTransfusions = transfusionEvents.filter(
        t => t.startTime > lab.specimenTime
      );

      if (relevantTransfusions.length > 0) {
        // 存在输血在检验之后，说明检验在输血之前
        const earliestAfterTransfusion = relevantTransfusions.reduce(
          ( earliest, t ) => t.startTime < earliest.startTime ? t : earliest
        );

        alerts.push(this.createAlert(lab, earliestAfterTransfusion));
      }
    }

    return alerts;
  }

  private createAlert(lab: LabResult, transfusion: TransfusionEvent): Alert {
    const timeDiffMs = transfusion.startTime.getTime() - lab.specimenTime.getTime();
    const timeDiffMinutes = Math.floor(timeDiffMs / 60000);

    return {
      id: `alert_${this.id}_${lab.specimenId}_${Date.now()}`,
      type: 'specimen_before_transfusion' as AlertType,
      level: this.level,
      title: '检验采样时间早于输血开始',
      description: `患者${lab.patientId}的检验记录（标本号：${lab.specimenId}，项目：${lab.testItem}）采样时间为${lab.specimenTime.toISOString()}，但后续存在输血开始时间为${transfusion.startTime.toISOString()}，时间差${timeDiffMinutes}分钟，疑似时间序倒置。`,
      patientId: lab.patientId,
      transfusionIds: [transfusion.transfusionId],
      specimenIds: [lab.specimenId],
      detectedAt: new Date(),
      referenceTime: lab.specimenTime,
      metadata: {
        specimenTime: lab.specimenTime,
        transfusionStartTime: transfusion.startTime,
        timeDiffMs,
      },
    };
  }
}
