/**
 * 规则2：输血反应时间 < 输血开始时间（因果倒置）
 * 告警级别：critical
 */

import { Alert, AlertLevel, DetectionRule, RuleConfig, AlertType } from './types.js';
import { TransfusionEvent, LabResult } from '../timeline/types.js';

export class RuleReactionTimeReversed implements DetectionRule {
  id = 'reaction_time_reversed';
  name = '输血反应时间倒置';
  description = '检测输血反应记录时间早于输血开始时间的异常情况';
  level: AlertLevel = 'critical';

  detect(
    transfusionEvents: TransfusionEvent[],
    _labResults: LabResult[],
    _config?: RuleConfig
  ): Alert[] {
    const alerts: Alert[] = [];

    for (const transfusion of transfusionEvents) {
      // 只检查有反应记录的输血事件
      if (!transfusion.reactionRecorded || !transfusion.reactionTime) {
        continue;
      }

      // 检查反应时间是否早于输血开始时间
      if (transfusion.reactionTime < transfusion.startTime) {
        alerts.push(this.createAlert(transfusion));
      }
    }

    return alerts;
  }

  private createAlert(transfusion: TransfusionEvent): Alert {
    const timeDiffMs = transfusion.startTime.getTime() - transfusion.reactionTime!.getTime();
    const timeDiffMinutes = Math.floor(timeDiffMs / 60000);

    return {
      id: `alert_${this.id}_${transfusion.transfusionId}_${Date.now()}`,
      type: 'reaction_time_reversed' as AlertType,
      level: this.level,
      title: '输血反应时间倒置',
      description: `患者${transfusion.patientId}的输血记录（输血号：${transfusion.transfusionId}，血制品：${transfusion.bloodProduct}）记录的反应时间为${transfusion.reactionTime!.toISOString()}，早于输血开始时间${transfusion.startTime.toISOString()}，时间差${timeDiffMinutes}分钟，疑似因果时间倒置。`,
      patientId: transfusion.patientId,
      transfusionIds: [transfusion.transfusionId],
      specimenIds: [],
      detectedAt: new Date(),
      referenceTime: transfusion.reactionTime!,
      metadata: {
        reactionTime: transfusion.reactionTime,
        transfusionStartTime: transfusion.startTime,
        transfusionEndTime: transfusion.endTime,
        reactionType: transfusion.reactionType,
        timeDiffMs,
      },
    };
  }
}
