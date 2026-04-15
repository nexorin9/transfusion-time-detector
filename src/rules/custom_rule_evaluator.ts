/**
 * 自定义规则评估器
 * 将 CustomRule 表达式转换为可执行的检测函数
 */

import { Alert, AlertLevel, DetectionRule, RuleConfig, AlertType } from './types.js';
import { TransfusionEvent, LabResult } from '../timeline/types.js';
import { CustomRule } from '../config/types.js';

/**
 * 表达式操作符
 */
type Operator = '>' | '<' | '>=' | '<=' | '==' | '!=';

/**
 * 解析后的表达式条件
 */
interface ParsedCondition {
  leftField: string;
  operator: Operator;
  rightField?: string;
  rightValue?: number | string;
  isRightField: boolean; // true = rightField, false = rightValue
}

/**
 * 解析表达式字符串
 * 支持格式: field1 > field2, field1 > 100, field1 == "value"
 */
function parseExpression(expression: string): ParsedCondition[] {
  const conditions: ParsedCondition[] = [];
  const parts = expression.split(/&&|\|\|/);

  for (const part of parts) {
    const trimmed = part.trim();
    const operators: Array<{ op: Operator; regex: RegExp }> = [
      { op: '>=', regex: /^(\w+)\s*>=\s*(.+)$/ },
      { op: '<=', regex: /^(\w+)\s*<=\s*(.+)$/ },
      { op: '!=', regex: /^(\w+)!=\s*(.+)$/ },
      { op: '==', regex: /^(\w+)\s*==\s*(.+)$/ },
      { op: '>', regex: /^(\w+)\s*>\s*(.+)$/ },
      { op: '<', regex: /^(\w+)\s*<\s*(.+)$/ },
    ];

    for (const { op, regex } of operators) {
      const match = trimmed.match(regex);
      if (match) {
        const leftField = match[1];
        let right = match[2].trim();

        // 判断 right 是字段还是值
        const isRightField = /^\w+$/.test(right) && !/^["']/.test(right);
        let rightValue: number | string | undefined;
        let rightField: string | undefined;

        if (isRightField) {
          rightField = right;
        } else {
          // 解析值（数字或字符串）
          if ((right.startsWith('"') && right.endsWith('"')) ||
              (right.startsWith("'") && right.endsWith("'"))) {
            rightValue = right.slice(1, -1);
          } else if (!isNaN(Number(right))) {
            rightValue = Number(right);
          } else {
            rightValue = right;
          }
        }

        conditions.push({
          leftField,
          operator: op,
          rightField,
          rightValue,
          isRightField,
        });
        break;
      }
    }
  }

  return conditions;
}

/**
 * 获取字段值
 */
function getFieldValue(
  obj: Record<string, unknown>,
  field: string
): number | string | Date | undefined {
  const parts = field.split('.');
  let current: unknown = obj;

  for (const part of parts) {
    if (current && typeof current === 'object' && part in current) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }

  return current as number | string | Date | undefined;
}

/**
 * 比较两个值
 */
function compareValues(
  left: number | string | Date | undefined,
  operator: Operator,
  right: number | string | Date | undefined
): boolean {
  if (left === undefined || right === undefined) return false;

  const leftNum = typeof left === 'string' || left instanceof Date ? NaN : left;
  const rightNum = typeof right === 'string' || right instanceof Date ? NaN : right;

  // 如果都是数字
  if (!isNaN(leftNum as number) && !isNaN(rightNum as number)) {
    const ln = leftNum as number;
    const rn = rightNum as number;
    switch (operator) {
      case '>': return ln > rn;
      case '<': return ln < rn;
      case '>=': return ln >= rn;
      case '<=': return ln <= rn;
      case '==': return ln === rn;
      case '!=': return ln !== rn;
    }
  }

  // 如果都是日期
  if (left instanceof Date && right instanceof Date) {
    const ld = left.getTime();
    const rd = right.getTime();
    switch (operator) {
      case '>': return ld > rd;
      case '<': return ld < rd;
      case '>=': return ld >= rd;
      case '<=': return ld <= rd;
      case '==': return ld === rd;
      case '!=': return ld !== rd;
    }
  }

  // 字符串比较
  const ls = String(left);
  const rs = String(right);
  switch (operator) {
    case '>': return ls > rs;
    case '<': return ls < rs;
    case '>=': return ls >= rs;
    case '<=': return ls <= rs;
    case '==': return ls === rs;
    case '!=': return ls !== rs;
  }
}

/**
 * 自定义规则评估器类
 * 将 CustomRule 转换为 DetectionRule
 */
export class CustomRuleEvaluator {
  /**
   * 将 CustomRule 转换为 DetectionRule
   */
  static evaluate(customRule: CustomRule): DetectionRule {
    const conditions = parseExpression(customRule.expression);

    const detectionRule: DetectionRule = {
      id: `custom_${customRule.id}`,
      name: customRule.name,
      description: customRule.description,
      level: customRule.level,

      detect(
        transfusionEvents: TransfusionEvent[],
        labResults: LabResult[],
        _config?: RuleConfig
      ): Alert[] {
        const alerts: Alert[] = [];
        const allEvents = [
          ...transfusionEvents.map(t => ({
            ...t,
            eventType: 'transfusion' as const,
          })),
          ...labResults.map(l => ({
            ...l,
            eventType: 'lab' as const,
          })),
        ];

        for (const event of allEvents) {
          const eventObj = event as unknown as Record<string, unknown>;
          let allConditionsMet = true;

          for (const cond of conditions) {
            const leftValue = getFieldValue(eventObj, cond.leftField);
            let rightValue: number | string | Date | undefined;

            if (cond.isRightField && cond.rightField) {
              rightValue = getFieldValue(eventObj, cond.rightField);
            } else {
              rightValue = cond.rightValue;
            }

            if (!compareValues(leftValue, cond.operator, rightValue)) {
              allConditionsMet = false;
              break;
            }
          }

          if (allConditionsMet) {
            const alertType = `custom_${customRule.id}` as AlertType;
            const referenceTime = 'specimenTime' in event
              ? (event as LabResult).specimenTime
              : (event as TransfusionEvent).startTime;

            alerts.push({
              id: `alert_custom_${customRule.id}_${Date.now()}_${Math.random().toString(36).slice(2)}`,
              type: alertType,
              level: customRule.level,
              title: customRule.name,
              description: customRule.description,
              patientId: event.patientId,
              transfusionIds: 'transfusionId' in event ? [event.transfusionId] : [],
              specimenIds: 'specimenId' in event ? [event.specimenId] : [],
              detectedAt: new Date(),
              referenceTime,
              metadata: {
                customRuleId: customRule.id,
                expression: customRule.expression,
              },
            });
          }
        }

        return alerts;
      },
    };

    return detectionRule;
  }

  /**
   * 批量转换自定义规则
   */
  static evaluateAll(customRules: CustomRule[]): DetectionRule[] {
    return customRules
      .filter(rule => rule.enabled)
      .map(rule => CustomRuleEvaluator.evaluate(rule));
  }
}