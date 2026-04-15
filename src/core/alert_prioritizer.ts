/**
 * 告警优先级排序器
 * 按级别→时间→患者ID排序，实现按患者分组聚合
 */

import { Alert, AlertLevel, AlertLevelWeight } from '../rules/types.js';

/**
 * 告警分组
 */
export interface AlertGroup {
  patientId: string;
  criticalCount: number;
  warningCount: number;
  infoCount: number;
  totalCount: number;
  alerts: Alert[];
  latestAlertTime: Date;
}

/**
 * 告警排序配置
 */
export interface PrioritizerConfig {
  /** 是否按患者分组 */
  groupByPatient?: boolean;
  /** 排序方向：asc 升序（时间早的在前），desc 降序（时间晚的在前） */
  sortDirection?: 'asc' | 'desc';
}

/**
 * 告警优先级排序器
 */
export class AlertPrioritizer {
  private alerts: Alert[];
  private config: PrioritizerConfig;

  constructor(alerts: Alert[], config: PrioritizerConfig = {}) {
    this.alerts = [...alerts];
    this.config = {
      groupByPatient: config.groupByPatient ?? false,
      sortDirection: config.sortDirection ?? 'desc',
    };
  }

  /**
   * 按级别→时间→患者ID排序
   * 排序规则：
   * 1. 级别高的在前（critical > warning > info）
   * 2. 时间晚的在前（可配置）
   * 3. 患者ID按字典序
   */
  sort(): Alert[] {
    const isAsc = this.config.sortDirection === 'asc';

    return [...this.alerts].sort((a, b) => {
      // 1. 按告警级别排序（critical > warning > info）
      const levelDiff = AlertLevelWeight[b.level] - AlertLevelWeight[a.level];
      if (levelDiff !== 0) return levelDiff;

      // 2. 按时间排序
      // desc（默认）：时间晚的在前，return b.time - a.time
      // asc：时间早的在前，return a.time - b.time
      const timeDiff = isAsc
        ? a.referenceTime.getTime() - b.referenceTime.getTime()
        : b.referenceTime.getTime() - a.referenceTime.getTime();
      if (timeDiff !== 0) return timeDiff;

      // 3. 按患者ID字典序排序
      return a.patientId.localeCompare(b.patientId);
    });
  }

  /**
   * 获取所有 critical 告警
   */
  getCriticalAlerts(): Alert[] {
    return this.alerts.filter((alert) => alert.level === 'critical');
  }

  /**
   * 获取所有 warning 告警
   */
  getWarningAlerts(): Alert[] {
    return this.alerts.filter((alert) => alert.level === 'warning');
  }

  /**
   * 获取所有 info 告警
   */
  getInfoAlerts(): Alert[] {
    return this.alerts.filter((alert) => alert.level === 'info');
  }

  /**
   * 按患者ID分组聚合告警
   */
  groupByPatient(): Map<string, AlertGroup> {
    const groups = new Map<string, AlertGroup>();

    for (const alert of this.alerts) {
      const patientId = alert.patientId;

      if (!groups.has(patientId)) {
        groups.set(patientId, {
          patientId,
          criticalCount: 0,
          warningCount: 0,
          infoCount: 0,
          totalCount: 0,
          alerts: [],
          latestAlertTime: alert.referenceTime,
        });
      }

      const group = groups.get(patientId)!;
      group.alerts.push(alert);
      group.totalCount++;

      switch (alert.level) {
        case 'critical':
          group.criticalCount++;
          break;
        case 'warning':
          group.warningCount++;
          break;
        case 'info':
          group.infoCount++;
          break;
      }

      // 更新最新告警时间
      if (alert.referenceTime > group.latestAlertTime) {
        group.latestAlertTime = alert.referenceTime;
      }
    }

    // 对每组内的告警进行排序
    for (const group of groups.values()) {
      group.alerts = new AlertPrioritizer(group.alerts, this.config).sort();
    }

    return groups;
  }

  /**
   * 获取按分组排序的结果
   * 先按患者分组，然后每组内按优先级排序
   */
  getSortedGroups(): AlertGroup[] {
    const groups = Array.from(this.groupByPatient().values());

    // 按患者的 critical 告警数 > warning 数 > info 数 > 最新告警时间排序
    return groups.sort((a, b) => {
      // 先按 critical 数量降序
      if (b.criticalCount !== a.criticalCount) {
        return b.criticalCount - a.criticalCount;
      }
      // 再按 warning 数量降序
      if (b.warningCount !== a.warningCount) {
        return b.warningCount - a.warningCount;
      }
      // 再按 info 数量降序
      if (b.infoCount !== a.infoCount) {
        return b.infoCount - a.infoCount;
      }
      // 最后按最新告警时间降序
      return b.latestAlertTime.getTime() - a.latestAlertTime.getTime();
    });
  }

  /**
   * 获取统计摘要
   */
  getSummary(): {
    total: number;
    critical: number;
    warning: number;
    info: number;
    patientCount: number;
  } {
    const groups = this.groupByPatient();
    return {
      total: this.alerts.length,
      critical: this.getCriticalAlerts().length,
      warning: this.getWarningAlerts().length,
      info: this.getInfoAlerts().length,
      patientCount: groups.size,
    };
  }

  /**
   * 过滤指定患者ID的告警
   */
  filterByPatient(patientId: string): Alert[] {
    return this.alerts.filter((alert) => alert.patientId === patientId);
  }

  /**
   * 过滤指定级别的告警
   */
  filterByLevel(level: AlertLevel): Alert[] {
    return this.alerts.filter((alert) => alert.level === level);
  }

  /**
   * 搜索告警（按关键词匹配标题和描述）
   */
  search(keyword: string): Alert[] {
    const lowerKeyword = keyword.toLowerCase();
    return this.alerts.filter(
      (alert) =>
        alert.title.toLowerCase().includes(lowerKeyword) ||
        alert.description.toLowerCase().includes(lowerKeyword) ||
        alert.type.toLowerCase().includes(lowerKeyword)
    );
  }
}