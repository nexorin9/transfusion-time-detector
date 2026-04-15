/**
 * Mock LLM 调嘱建议生成器
 * 根据告警类型生成预设的调嘱建议文本草稿
 * 注意：此为 Mock 实现，非真实 LLM 调用
 */

import type { Alert, AlertLevel } from '../rules/types.js';
import type { AlertType, LLMSuggestion, LLMResponse } from './types.js';

/**
 * 告警类型到建议文本的映射
 */
const SUGGESTION_TEMPLATES: Record<AlertType, { critical: string; warning: string; info: string }> = {
  'specimen_before_transfusion': {
    critical: `【核查建议】检验采样时间早于输血开始时间，存在时间逻辑矛盾。

建议处理步骤：
1. 核实检验采样记录的实际时间点
2. 核查输血医嘱的开立时间
3. 检查是否存在标本采集后未及时送检的情况
4. 如确认时间无误，请联系检验科核实标本状态
5. 必要时重新留取标本进行检验

备注：此类矛盾可能导致 DRG 分组异常，建议优先核实。`,
    warning: `【核查建议】检验采样时间与输血开始时间存在先后疑问。

建议处理步骤：
1. 核对检验申请单的时间记录
2. 确认标本采集与送检流程
3. 评估是否影响检验结果的临床判读`,
    info: `【提示】检验采样时间略早于输血开始时间，请确认时序逻辑。`
  },

  'reaction_time_reversed': {
    critical: `【核查建议】输血反应记录时间早于输血开始时间，存在严重的时间逻辑错误。

建议处理步骤：
1. 立即核查该患者的输血反应记录
2. 核实输血反应的原始记录单据
3. 检查护理记录的时间填写是否规范
4. 确认是否需要修正输血反应的上报记录
5. 如涉及输血反应漏报或错报，需按流程补报或更正

⚠️ 重要：此类问题可能涉及输血安全和质量控制，请务必彻查。`,
    warning: `【核查建议】输血反应时间记录存在疑问。

建议处理步骤：
1. 核查输血反应的具体发生时间
2. 核实护理记录的准确性
3. 必要时联系相关医护人员确认`,
    info: `【提示】输血反应时间记录存在小差异，请核对。`
  },

  'specimen_time_window_too_short': {
    critical: `【核查建议】输血结束后短时间内即进行检验采样，时间窗过短可能影响检验结果的准确性。

建议处理步骤：
1. 核实检验项目的临床意义和采样时机要求
2. 评估该检验结果是否能准确反映输血后状态
3. 考虑是否需要重新采样复检
4. 记录特殊情况以便临床判读参考

备注：部分检验项目（如血常规）应在输血前或输血后足够时间间隔后再采集。`,
    warning: `【核查建议】输血结束到检验采样的时间间隔较短。

建议处理步骤：
1. 评估时间间隔对检验结果的影响
2. 必要时建议重新采样
3. 在检验报告单上注明特殊情况`,
    info: `【提示】采样时间窗略短，请关注检验结果的临床判读。`
  },

  'severe_abnormal_no_reaction': {
    critical: `【核查建议】检验结果显示严重异常（如严重贫血、血小板严重减少等），但无输血反应记录。

建议处理步骤：
1. 立即核查患者的临床症状和体征
2. 核实输血过程中是否确实存在输血反应
3. 检查输血反应记录是否完整上报
4. 评估是否需要补报输血反应
5. 密切监测患者输血后状态

⚠️ 重要：严重的检验异常合并输血反应漏报可能影响患者安全，请优先处理。`,
    warning: `【核查建议】检验结果异常但未见输血反应记录。

建议处理步骤：
1. 核实输血过程中的患者状态
2. 确认是否发生了未被记录的输血反应
3. 必要时补充相关记录`,
    info: `【提示】检验结果有轻微异常，请结合临床判断。`
  },

  'transfusion_overlap': {
    critical: `【核查建议】同一患者存在输血事件时间重叠，可能存在计费或执行异常。

建议处理步骤：
1. 核查患者的实际输血执行记录
2. 核实是否存在重复计费问题
3. 检查输血泵或输血设备的运行记录（如有）
4. 确认血液制剂的使用情况
5. 如有人工录入错误，需更正相关记录

备注：输血事件重叠可能影响医保审核和 DRG 分组，请彻查。`,
    warning: `【核查建议】输血事件存在重叠情况。

建议处理步骤：
1. 核查输血执行的时间记录
2. 确认是否存在同患者多通道输血的情况
3. 核实计费记录是否准确`,
    info: `【提示】输血时间有重叠，请确认是否存在多通道输血。`
  },

  'specimen_time_exceeds_limit': {
    critical: `【核查建议】输血结束到检验采样的间隔时间超过合理上限，可能影响输血效果评估。

建议处理步骤：
1. 核实检验项目的最佳采样时间窗口
2. 评估过长间隔对检验结果的影响
3. 确认标本的保存条件和有效性
4. 如有必要，建议重新安排检验时间

备注：部分检验项目应在输血结束后特定时间内采样以评估疗效。`,
    warning: `【核查建议】输血结束到检验的时间间隔较长。

建议处理步骤：
1. 评估该间隔对检验结果临床意义的影响
2. 必要时重新安排检验时间
3. 在报告中注明采样时机特殊情况`,
    info: `【提示】检验时间间隔较长，请结合临床综合判断。`
  }
};

/**
 * 获取默认建议（当告警类型未知时）
 */
function getDefaultSuggestion(level: AlertLevel): string {
  const defaults: Record<AlertLevel, string> = {
    critical: `【核查建议】发现严重告警，请优先核实相关输血和检验记录，确保患者安全。`,
    warning: `【核查建议】发现警告级别告警，建议核实相关记录。`,
    info: `【提示】发现提示级别告警，请关注相关情况。`
  };
  return defaults[level];
}

/**
 * 根据告警类型和级别获取建议文本
 */
export function getSuggestionText(alertType: AlertType, level: AlertLevel): string {
  const templates = SUGGESTION_TEMPLATES[alertType];
  if (!templates) {
    return getDefaultSuggestion(level);
  }
  return templates[level] || getDefaultSuggestion(level);
}

/**
 * Mock LLM 生成调嘱建议
 * @param alerts 告警列表
 * @returns LLM 响应（包含建议列表）
 */
export function mockGenerateSuggestions(alerts: Alert[]): LLMResponse {
  const suggestions: LLMSuggestion[] = alerts.map(alert => ({
    alertId: alert.id,
    alertType: alert.type,
    alertLevel: alert.level,
    suggestion: getSuggestionText(alert.type as AlertType, alert.level as AlertLevel),
    generatedAt: new Date().toISOString()
  }));

  return {
    success: true,
    suggestions,
    mock: true,
    error: undefined
  };
}

/**
 * 获取特定告警的建议
 */
export function getSuggestionForAlert(alert: Alert): LLMSuggestion {
  return {
    alertId: alert.id,
    alertType: alert.type,
    alertLevel: alert.level,
    suggestion: getSuggestionText(alert.type as AlertType, alert.level as AlertLevel),
    generatedAt: new Date().toISOString()
  };
}
