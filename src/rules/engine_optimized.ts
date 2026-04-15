/**
 * 优化版规则引擎 - 性能优化版本
 * 通过预索引和批量处理提升大文件处理性能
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
 * 患者事件索引 - 预建索引加速查询
 */
interface PatientIndex {
  transfusionMap: Map<string, TransfusionEvent[]>;
  labMap: Map<string, LabResult[]>;
  /** 所有输血事件按开始时间排序 */
  sortedTransfusions: TransfusionEvent[];
  /** 所有检验结果按采样时间排序 */
  sortedLabs: LabResult[];
}

/**
 * 优化配置
 */
export interface EngineOptimizeOptions {
  /** 是否启用快速模式 */
  fastMode?: boolean;
  /** 批量处理大小 */
  batchSize?: number;
  /** 是否预建索引 */
  preIndex?: boolean;
}

/**
 * 优化版规则引擎
 */
export class RuleEngineOptimized {
  private rules: Map<string, DetectionRule> = new Map();
  private config: RuleEngineConfig;
  private options: EngineOptimizeOptions;

  constructor(config: RuleEngineConfig, options: EngineOptimizeOptions = {}) {
    this.config = config;
    this.options = {
      fastMode: options.fastMode ?? false,
      batchSize: options.batchSize ?? 1000,
      preIndex: options.preIndex ?? true,
    };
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
   */
  registerCustomRules(customRules: CustomRule[]): void {
    const detectionRules = CustomRuleEvaluator.evaluateAll(customRules);
    for (const rule of detectionRules) {
      this.register(rule);
    }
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
   * 构建患者事件索引 - 一次构建，多次查询
   */
  private buildPatientIndex(
    transfusionEvents: TransfusionEvent[],
    labResults: LabResult[]
  ): PatientIndex {
    const index: PatientIndex = {
      transfusionMap: new Map(),
      labMap: new Map(),
      sortedTransfusions: [],
      sortedLabs: [],
    };

    // 按患者分组输血事件
    for (const event of transfusionEvents) {
      const list = index.transfusionMap.get(event.patientId) || [];
      list.push(event);
      index.transfusionMap.set(event.patientId, list);
    }

    // 按患者分组检验结果
    for (const lab of labResults) {
      const list = index.labMap.get(lab.patientId) || [];
      list.push(lab);
      index.labMap.set(lab.patientId, list);
    }

    // 对每个患者的输血事件按开始时间排序
    for (const [patientId, list] of index.transfusionMap) {
      list.sort((a, b) => a.startTime.getTime() - b.startTime.getTime());
      index.transfusionMap.set(patientId, list);
    }

    // 对每个患者的检验结果按采样时间排序
    for (const [patientId, list] of index.labMap) {
      list.sort((a, b) => a.specimenTime.getTime() - b.specimenTime.getTime());
      index.labMap.set(patientId, list);
    }

    // 全局排序列表
    index.sortedTransfusions = [...transfusionEvents].sort(
      (a, b) => a.startTime.getTime() - b.startTime.getTime()
    );
    index.sortedLabs = [...labResults].sort(
      (a, b) => a.specimenTime.getTime() - b.specimenTime.getTime()
    );

    return index;
  }

  /**
   * 执行检测 - 优化版本
   */
  detect(
    transfusionEvents: TransfusionEvent[],
    labResults: LabResult[]
  ): DetectionResult {
    const startTime = Date.now();
    const allAlerts: Alert[] = [];
    const ruleConfig = this.config.ruleConfig;

    // 预建索引（仅在非 fast 模式且数据量大时全量构建）
    const index = this.buildPatientIndex(transfusionEvents, labResults);

    // 获取所有患者ID
    const allPatientIds = new Set([
      ...index.transfusionMap.keys(),
      ...index.labMap.keys(),
    ]);

    // 批量处理患者
    const patientArray = Array.from(allPatientIds);
    const batchSize = this.options.batchSize ?? 1000;

    for (let i = 0; i < patientArray.length; i += batchSize) {
      const patientBatch = patientArray.slice(i, i + batchSize);

      for (const patientId of patientBatch) {
        const patientTransfusions = index.transfusionMap.get(patientId) || [];
        const patientLabs = index.labMap.get(patientId) || [];

        // 快速模式：只检查关键规则
        const rulesToRun = this.options.fastMode
          ? this.getFastModeRules()
          : this.rules;

        for (const [ruleId, rule] of rulesToRun) {
          if (!this.isRuleEnabled(ruleId)) continue;

          try {
            const alerts = rule.detect(patientTransfusions, patientLabs, ruleConfig);
            allAlerts.push(...alerts);
          } catch (error) {
            // 静默处理规则执行错误，不中断检测
          }
        }
      }
    }

    // 排序告警
    allAlerts.sort((a, b) => {
      const levelDiff = this.getAlertLevelWeight(b.level) - this.getAlertLevelWeight(a.level);
      if (levelDiff !== 0) return levelDiff;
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
   * 获取快速模式规则子集
   * 只包含最关键、最快速的规则
   */
  private getFastModeRules(): Map<string, DetectionRule> {
    const fastRules = new Map<string, DetectionRule>();
    const priorityRules = [
      'specimen_before_transfusion',    // Critical - 最重要
      'transfusion_overlap',            // Critical - 重叠检测
      'reaction_time_reversed',         // Critical - 时间倒置
    ];

    for (const ruleId of priorityRules) {
      const rule = this.rules.get(ruleId);
      if (rule) {
        fastRules.set(ruleId, rule);
      }
    }

    return fastRules;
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
