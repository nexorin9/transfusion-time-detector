/**
 * 规则4：检验结果显示严重异常但无输血反应记录（疑似漏报）
 * 告警级别：warning
 * 严重异常标志：H（高于危急值）、L（低于危急值）、异常、高、↑↑、↓↓
 */

import { Alert, AlertLevel, DetectionRule, RuleConfig, AlertType } from './types.js';
import { TransfusionEvent, LabResult } from '../timeline/types.js';

/** 默认严重异常标志 */
const DEFAULT_SEVERE_FLAGS = ['H', 'L', '异常', '高', '↑↑', '↓↓', 'CRIT', 'CRITICAL'];

export class RuleSevereAbnormalNoReaction implements DetectionRule {
  id = 'severe_abnormal_no_reaction';
  name = '严重异常无反应记录';
  description = '检测检验结果显示严重异常但输血记录中无反应登记的情况';
  level: AlertLevel = 'warning';

  detect(
    transfusionEvents: TransfusionEvent[],
    labResults: LabResult[],
    config?: RuleConfig
  ): Alert[] {
    const alerts: Alert[] = [];

    // 获取配置的严重异常标志
    const severeFlags = config?.severeAbnormalFlags ?? DEFAULT_SEVERE_FLAGS;

    for (const lab of labResults) {
      // 检查是否为严重异常
      if (!this.isSevereAbnormal(lab, severeFlags)) {
        continue;
      }

      // 查找与该检验时间相关的输血事件（输血结束后到检验采样之间的输血）
      const relevantTransfusions = transfusionEvents.filter(
        t =>
          t.endTime <= lab.specimenTime &&
          // 排除有反应记录的
          !t.reactionRecorded
      );

      if (relevantTransfusions.length > 0) {
        alerts.push(this.createAlert(lab, relevantTransfusions));
      }
    }

    return alerts;
  }

  /**
   * 判断是否为严重异常
   */
  private isSevereAbnormal(lab: LabResult, severeFlags: string[]): boolean {
    // 检查异常标志
    if (lab.abnormalFlag) {
      // abnormal_flag 为 true 时直接认为异常
      return true;
    }

    // 检查标志字符串
    const flagStr = lab.abnormalFlag.toString().toUpperCase();
    for (const flag of severeFlags) {
      if (flagStr.includes(flag.toUpperCase())) {
        return true;
      }
    }

    // 检查结果值是否包含严重异常标记
    const valueStr = lab.resultValue.toString().toUpperCase();
    for (const flag of severeFlags) {
      if (valueStr.includes(flag.toUpperCase())) {
        return true;
      }
    }

    return false;
  }

  private createAlert(lab: LabResult, transfusions: TransfusionEvent[]): Alert {
    const transfusionIds = transfusions.map(t => t.transfusionId);

    return {
      id: `alert_${this.id}_${lab.specimenId}_${Date.now()}`,
      type: 'severe_abnormal_no_reaction' as AlertType,
      level: this.level,
      title: '严重异常无输血反应记录',
      description: `患者${lab.patientId}的检验记录（标本号：${lab.specimenId}，项目：${lab.testItem}，结果：${lab.resultValue}${lab.resultUnit}）显示异常，但在相关输血记录（${transfusionIds.join(', ')}）中无反应登记，疑似漏报。`,
      patientId: lab.patientId,
      transfusionIds,
      specimenIds: [lab.specimenId],
      detectedAt: new Date(),
      referenceTime: lab.resultTime,
      metadata: {
        labResult: lab.resultValue,
        labResultUnit: lab.resultUnit,
        abnormalFlag: lab.abnormalFlag,
      },
    };
  }
}
