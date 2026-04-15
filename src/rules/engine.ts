/**
 * 矛盾检测规则引擎
 * 注册并执行所有检测规则
 */

import { Alert, AlertLevel, DetectionRule, DetectionResult, RuleConfig, RuleEngineConfig } from './types.js';
import { TransfusionEvent, LabResult } from '../timeline/types.js';
import { CustomRule } from '../config/types.js';
import { CustomRuleEvaluator } from './custom_rule_evaluator.js';

// 导入各规则
import { RuleSpecimenBeforeTransfusion } from './rule_specimen_before_transfusion.js';
import { RuleReactionTimeReversed } from './rule_reaction_time_reversed.js';
import { RuleSpecimenTimeWindowTooShort } from './rule_specimen_time_window_too_short.js';
import { RuleSevereAbnormalNoReaction } from './rule_severe_abnormal_no_reaction.js';
import { RuleTransfusionOverlap } from './rule_transfusion_overlap.js';
import { RuleSpecimenTimeExceedsLimit } from './rule_specimen_time_exceeds_limit.js';

/**
 * 规则引擎
 * 负责注册规则、执行检测、汇总结果
 */
export class RuleEngine {
  private rules: Map<string, DetectionRule> = new Map();
  private config: RuleEngineConfig;

  constructor(config: RuleEngineConfig) {
    this.config = config;
    this.registerDefaultRules();
  }

  /**
   * 注册默认规则
   */
  private registerDefaultRules(): void {
    this.register(new RuleSpecimenBeforeTransfusion());
    this.register(new RuleReactionTimeReversed());
    this.register(new RuleSpecimenTimeWindowTooShort());
    this.register(new RuleSevereAbnormalNoReaction());
    this.register(new RuleTransfusionOverlap());
    this.register(new RuleSpecimenTimeExceedsLimit());
  }

  /**
   * 注册规则
   */
  register(rule: DetectionRule): void {
    this.rules.set(rule.id, rule);
  }

  /**
   * 取消注册规则
   */
  unregister(ruleId: string): boolean {
    return this.rules.delete(ruleId);
  }

  /**
   * 注册自定义规则
   * @param customRules 自定义规则列表
   */
  registerCustomRules(customRules: CustomRule[]): void {
    const detectionRules = CustomRuleEvaluator.evaluateAll(customRules);
    for (const rule of detectionRules) {
      this.register(rule);
    }
  }

  /**
   * 获取已注册规则列表
   */
  getRegisteredRules(): DetectionRule[] {
    return Array.from(this.rules.values());
  }

  /**
   * 检查规则是否启用
   */
  private isRuleEnabled(ruleId: string): boolean {
    if (this.config.enableAll) return true;

    const ruleConfig = this.config.ruleConfig?.rulesEnabled;
    if (!ruleConfig) return true;

    switch (ruleId) {
      case 'specimen_before_transfusion':
        return ruleConfig.specimenBeforeTransfusion ?? true;
      case 'reaction_time_reversed':
        return ruleConfig.reactionTimeReversed ?? true;
      case 'specimen_time_window_too_short':
        return ruleConfig.specimenTimeWindowTooShort ?? true;
      case 'severe_abnormal_no_reaction':
        return ruleConfig.severeAbnormalNoReaction ?? true;
      case 'transfusion_overlap':
        return ruleConfig.transfusionOverlap ?? true;
      case 'specimen_time_exceeds_limit':
        return ruleConfig.specimenTimeExceedsLimit ?? true;
      default:
        return true;
    }
  }

  /**
   * 执行所有启用的规则
   */
  detect(
    transfusionEvents: TransfusionEvent[],
    labResults: LabResult[]
  ): DetectionResult {
    const startTime = Date.now();
    const allAlerts: Alert[] = [];
    const ruleConfig = this.config.ruleConfig;

    // 按患者分组
    const eventsByPatient = this.groupByPatient(transfusionEvents);
    const labsByPatient = this.groupByPatientLab(labResults);

    // 获取所有患者ID
    const allPatientIds = new Set([...eventsByPatient.keys(), ...labsByPatient.keys()]);

    // 对每个患者执行检测
    for (const patientId of allPatientIds) {
      const patientTransfusions = eventsByPatient.get(patientId) || [];
      const patientLabs = labsByPatient.get(patientId) || [];

      for (const [ruleId, rule] of this.rules) {
        if (!this.isRuleEnabled(ruleId)) continue;

        try {
          const alerts = rule.detect(patientTransfusions, patientLabs, ruleConfig);
          allAlerts.push(...alerts);
        } catch (error) {
          console.warn(`Rule ${ruleId} execution failed:`, error);
        }
      }
    }

    // 排序告警
    allAlerts.sort((a, b) => {
      // 按级别降序
      const levelDiff = this.getAlertLevelWeight(b.level) - this.getAlertLevelWeight(a.level);
      if (levelDiff !== 0) return levelDiff;
      // 按参考时间升序
      return a.referenceTime.getTime() - b.referenceTime.getTime();
    });

    // 统计各类告警数量
    const counts = this.countByLevel(allAlerts);

    return {
      alerts: allAlerts,
      criticalCount: counts.critical,
      warningCount: counts.warning,
      infoCount: counts.info,
      executionTimeMs: Date.now() - startTime,
      transfusionEventCount: transfusionEvents.length,
      labResultCount: labResults.length,
    };
  }

  /**
   * 按患者分组输血事件
   */
  private groupByPatient(events: TransfusionEvent[]): Map<string, TransfusionEvent[]> {
    const map = new Map<string, TransfusionEvent[]>();
    for (const event of events) {
      const list = map.get(event.patientId) || [];
      list.push(event);
      map.set(event.patientId, list);
    }
    // 每个患者的输血事件按开始时间排序
    for (const [patientId, list] of map) {
      list.sort((a, b) => a.startTime.getTime() - b.startTime.getTime());
      map.set(patientId, list);
    }
    return map;
  }

  /**
   * 按患者分组检验结果
   */
  private groupByPatientLab(labs: LabResult[]): Map<string, LabResult[]> {
    const map = new Map<string, LabResult[]>();
    for (const lab of labs) {
      const list = map.get(lab.patientId) || [];
      list.push(lab);
      map.set(lab.patientId, list);
    }
    // 每个患者的检验结果按采样时间排序
    for (const [patientId, list] of map) {
      list.sort((a, b) => a.specimenTime.getTime() - b.specimenTime.getTime());
      map.set(patientId, list);
    }
    return map;
  }

  /**
   * 获取告警级别权重
   */
  private getAlertLevelWeight(level: AlertLevel): number {
    switch (level) {
      case 'critical': return 3;
      case 'warning': return 2;
      case 'info': return 1;
      default: return 0;
    }
  }

  /**
   * 按级别统计告警数量
   */
  private countByLevel(alerts: Alert[]): { critical: number; warning: number; info: number } {
    return alerts.reduce(
      (acc, alert) => {
        if (alert.level === 'critical') acc.critical++;
        else if (alert.level === 'warning') acc.warning++;
        else acc.info++;
        return acc;
      },
      { critical: 0, warning: 0, info: 0 }
    );
  }
}
