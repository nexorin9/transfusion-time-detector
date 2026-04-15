/**
 * 矛盾检测规则引擎 - 统一导出
 */

export * from './types.js';
export { RuleEngine } from './engine.js';
export { RuleEngineOptimized } from './engine_optimized.js';
export type { EngineOptimizeOptions } from './engine_optimized.js';
export { CustomRuleEvaluator } from './custom_rule_evaluator.js';

// 导出各规则
export { RuleSpecimenBeforeTransfusion } from './rule_specimen_before_transfusion.js';
export { RuleReactionTimeReversed } from './rule_reaction_time_reversed.js';
export { RuleSpecimenTimeWindowTooShort } from './rule_specimen_time_window_too_short.js';
export { RuleSevereAbnormalNoReaction } from './rule_severe_abnormal_no_reaction.js';
export { RuleTransfusionOverlap } from './rule_transfusion_overlap.js';
export { RuleSpecimenTimeExceedsLimit } from './rule_specimen_time_exceeds_limit.js';
