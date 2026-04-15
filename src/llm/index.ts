/**
 * LLM 调嘱建议模块
 * 为输血-检验时间序矛盾检测提供 Mock LLM 调嘱建议功能
 *
 * 注意：此模块为 Mock 实现，不涉及真实的 LLM API 调用
 * 预设的建议文本基于常见的临床核查流程
 */

export type { LLMSuggestion, LLMResponse, AlertType, AlertLevel } from './types.js';
export { mockGenerateSuggestions, getSuggestionForAlert, getSuggestionText } from './mock_response.js';
