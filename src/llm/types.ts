/**
 * LLM 调嘱建议模块类型定义
 */

export interface LLMSuggestion {
  alertId: string;
  alertType: string;
  alertLevel: string;
  suggestion: string;
  generatedAt: string;
}

export interface LLMResponse {
  success: boolean;
  suggestions: LLMSuggestion[];
  mock: boolean;
  error?: string;
}

export type AlertType =
  | 'specimen_before_transfusion'
  | 'reaction_time_reversed'
  | 'specimen_time_window_too_short'
  | 'severe_abnormal_no_reaction'
  | 'transfusion_overlap'
  | 'specimen_time_exceeds_limit';

export type AlertLevel = 'critical' | 'warning' | 'info';
