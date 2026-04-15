/**
 * 告警优先级排序器 - 单元测试
 */

import { AlertPrioritizer } from '../alert_prioritizer.js';
import { Alert, AlertLevel } from '../../rules/types.js';

/**
 * 创建测试用告警
 */
function createTestAlert(overrides: Partial<Alert> & { patientId: string; level: AlertLevel; referenceTime: Date }): Alert {
  return {
    id: `alert-${Math.random().toString(36).substr(2, 9)}`,
    type: 'specimen_before_transfusion',
    title: 'Test Alert',
    description: 'Test Description',
    patientId: overrides.patientId,
    transfusionIds: [],
    specimenIds: [],
    detectedAt: new Date(),
    referenceTime: overrides.referenceTime,
    ...overrides,
  } as Alert;
}

describe('AlertPrioritizer', () => {
  describe('sort()', () => {
    it('应该按级别降序排序（critical > warning > info）', () => {
      const now = new Date();
      const alerts: Alert[] = [
        createTestAlert({ id: 'info', level: 'info', patientId: 'P1', referenceTime: now }),
        createTestAlert({ id: 'critical', level: 'critical', patientId: 'P1', referenceTime: now }),
        createTestAlert({ id: 'warning', level: 'warning', patientId: 'P1', referenceTime: now }),
      ];

      const prioritizer = new AlertPrioritizer(alerts);
      const sorted = prioritizer.sort();

      expect(sorted[0].level).toBe('critical');
      expect(sorted[1].level).toBe('warning');
      expect(sorted[2].level).toBe('info');
    });

    it('同级别告警应该按时间降序排列（时间晚的在前）', () => {
      const earlier = new Date('2024-01-01T10:00:00');
      const later = new Date('2024-01-01T12:00:00');
      const alerts: Alert[] = [
        createTestAlert({ id: 'early', level: 'warning', patientId: 'P1', referenceTime: earlier }),
        createTestAlert({ id: 'late', level: 'warning', patientId: 'P1', referenceTime: later }),
      ];

      const prioritizer = new AlertPrioritizer(alerts);
      const sorted = prioritizer.sort();

      expect(sorted[0].id).toBe('late');
      expect(sorted[1].id).toBe('early');
    });

    it('同级别同时段的告警应该按患者ID字典序排列', () => {
      const sameTime = new Date('2024-01-01T10:00:00');
      const alerts: Alert[] = [
        createTestAlert({ id: 'p3', level: 'warning', patientId: 'P3', referenceTime: sameTime }),
        createTestAlert({ id: 'p1', level: 'warning', patientId: 'P1', referenceTime: sameTime }),
        createTestAlert({ id: 'p2', level: 'warning', patientId: 'P2', referenceTime: sameTime }),
      ];

      const prioritizer = new AlertPrioritizer(alerts);
      const sorted = prioritizer.sort();

      expect(sorted[0].patientId).toBe('P1');
      expect(sorted[1].patientId).toBe('P2');
      expect(sorted[2].patientId).toBe('P3');
    });

    it('应该支持升序排列', () => {
      const earlier = new Date('2024-01-01T10:00:00');
      const later = new Date('2024-01-01T12:00:00');
      const alerts: Alert[] = [
        createTestAlert({ id: 'late', level: 'warning', patientId: 'P1', referenceTime: later }),
        createTestAlert({ id: 'early', level: 'warning', patientId: 'P1', referenceTime: earlier }),
      ];

      const prioritizer = new AlertPrioritizer(alerts, { sortDirection: 'asc' });
      const sorted = prioritizer.sort();

      expect(sorted[0].id).toBe('early');
      expect(sorted[1].id).toBe('late');
    });
  });

  describe('getCriticalAlerts()', () => {
    it('应该只返回 critical 级别的告警', () => {
      const alerts: Alert[] = [
        createTestAlert({ level: 'critical', patientId: 'P1', referenceTime: new Date() }),
        createTestAlert({ level: 'warning', patientId: 'P1', referenceTime: new Date() }),
        createTestAlert({ level: 'critical', patientId: 'P2', referenceTime: new Date() }),
      ];

      const prioritizer = new AlertPrioritizer(alerts);
      const criticals = prioritizer.getCriticalAlerts();

      expect(criticals).toHaveLength(2);
      expect(criticals.every((a) => a.level === 'critical')).toBe(true);
    });
  });

  describe('getWarningAlerts()', () => {
    it('应该只返回 warning 级别的告警', () => {
      const alerts: Alert[] = [
        createTestAlert({ level: 'critical', patientId: 'P1', referenceTime: new Date() }),
        createTestAlert({ level: 'warning', patientId: 'P1', referenceTime: new Date() }),
        createTestAlert({ level: 'warning', patientId: 'P2', referenceTime: new Date() }),
      ];

      const prioritizer = new AlertPrioritizer(alerts);
      const warnings = prioritizer.getWarningAlerts();

      expect(warnings).toHaveLength(2);
      expect(warnings.every((a) => a.level === 'warning')).toBe(true);
    });
  });

  describe('groupByPatient()', () => {
    it('应该按患者ID分组', () => {
      const alerts: Alert[] = [
        createTestAlert({ level: 'critical', patientId: 'P1', referenceTime: new Date() }),
        createTestAlert({ level: 'warning', patientId: 'P1', referenceTime: new Date() }),
        createTestAlert({ level: 'critical', patientId: 'P2', referenceTime: new Date() }),
      ];

      const prioritizer = new AlertPrioritizer(alerts);
      const groups = prioritizer.groupByPatient();

      expect(groups.size).toBe(2);
      expect(groups.get('P1')?.totalCount).toBe(2);
      expect(groups.get('P2')?.totalCount).toBe(1);
    });

    it('应该正确统计各级别告警数量', () => {
      const alerts: Alert[] = [
        createTestAlert({ level: 'critical', patientId: 'P1', referenceTime: new Date() }),
        createTestAlert({ level: 'critical', patientId: 'P1', referenceTime: new Date() }),
        createTestAlert({ level: 'warning', patientId: 'P1', referenceTime: new Date() }),
        createTestAlert({ level: 'info', patientId: 'P1', referenceTime: new Date() }),
      ];

      const prioritizer = new AlertPrioritizer(alerts);
      const groups = prioritizer.groupByPatient();
      const group = groups.get('P1')!;

      expect(group.criticalCount).toBe(2);
      expect(group.warningCount).toBe(1);
      expect(group.infoCount).toBe(1);
      expect(group.totalCount).toBe(4);
    });

    it('应该正确计算最新告警时间', () => {
      const earlier = new Date('2024-01-01T10:00:00');
      const later = new Date('2024-01-01T12:00:00');
      const alerts: Alert[] = [
        createTestAlert({ level: 'warning', patientId: 'P1', referenceTime: earlier }),
        createTestAlert({ level: 'critical', patientId: 'P1', referenceTime: later }),
      ];

      const prioritizer = new AlertPrioritizer(alerts);
      const groups = prioritizer.groupByPatient();
      const group = groups.get('P1')!;

      expect(group.latestAlertTime.getTime()).toBe(later.getTime());
    });
  });

  describe('getSortedGroups()', () => {
    it('应该按 critical 数量降序排列分组', () => {
      const alerts: Alert[] = [
        createTestAlert({ level: 'critical', patientId: 'P1', referenceTime: new Date() }),
        createTestAlert({ level: 'critical', patientId: 'P2', referenceTime: new Date() }),
        createTestAlert({ level: 'critical', patientId: 'P2', referenceTime: new Date() }),
      ];

      const prioritizer = new AlertPrioritizer(alerts);
      const sortedGroups = prioritizer.getSortedGroups();

      expect(sortedGroups[0].patientId).toBe('P2');
      expect(sortedGroups[1].patientId).toBe('P1');
    });
  });

  describe('getSummary()', () => {
    it('应该返回正确的统计摘要', () => {
      const alerts: Alert[] = [
        createTestAlert({ level: 'critical', patientId: 'P1', referenceTime: new Date() }),
        createTestAlert({ level: 'critical', patientId: 'P2', referenceTime: new Date() }),
        createTestAlert({ level: 'warning', patientId: 'P1', referenceTime: new Date() }),
        createTestAlert({ level: 'info', patientId: 'P1', referenceTime: new Date() }),
      ];

      const prioritizer = new AlertPrioritizer(alerts);
      const summary = prioritizer.getSummary();

      expect(summary.total).toBe(4);
      expect(summary.critical).toBe(2);
      expect(summary.warning).toBe(1);
      expect(summary.info).toBe(1);
      expect(summary.patientCount).toBe(2);
    });
  });

  describe('filterByPatient()', () => {
    it('应该只返回指定患者的告警', () => {
      const alerts: Alert[] = [
        createTestAlert({ level: 'critical', patientId: 'P1', referenceTime: new Date() }),
        createTestAlert({ level: 'warning', patientId: 'P2', referenceTime: new Date() }),
        createTestAlert({ level: 'info', patientId: 'P1', referenceTime: new Date() }),
      ];

      const prioritizer = new AlertPrioritizer(alerts);
      const filtered = prioritizer.filterByPatient('P1');

      expect(filtered).toHaveLength(2);
      expect(filtered.every((a) => a.patientId === 'P1')).toBe(true);
    });
  });

  describe('filterByLevel()', () => {
    it('应该只返回指定级别的告警', () => {
      const alerts: Alert[] = [
        createTestAlert({ level: 'critical', patientId: 'P1', referenceTime: new Date() }),
        createTestAlert({ level: 'warning', patientId: 'P1', referenceTime: new Date() }),
        createTestAlert({ level: 'critical', patientId: 'P2', referenceTime: new Date() }),
      ];

      const prioritizer = new AlertPrioritizer(alerts);
      const filtered = prioritizer.filterByLevel('critical');

      expect(filtered).toHaveLength(2);
      expect(filtered.every((a) => a.level === 'critical')).toBe(true);
    });
  });

  describe('search()', () => {
    it('应该按关键词搜索告警', () => {
      const alerts: Alert[] = [
        createTestAlert({
          id: 'a1',
          level: 'critical',
          patientId: 'P1',
          referenceTime: new Date(),
          title: '检验采样在输血前',
          description: '标本采集时间早于输血开始时间',
        }),
        createTestAlert({
          id: 'a2',
          level: 'warning',
          patientId: 'P1',
          referenceTime: new Date(),
          title: '时间窗过短',
          description: '采样时间窗不足30分钟',
        }),
      ];

      const prioritizer = new AlertPrioritizer(alerts);
      const results = prioritizer.search('输血');

      expect(results).toHaveLength(1);
      expect(results[0].id).toBe('a1');
    });

    it('搜索应该不区分大小写', () => {
      const alerts: Alert[] = [
        createTestAlert({
          id: 'a1',
          level: 'critical',
          patientId: 'P1',
          referenceTime: new Date(),
          title: 'CRITICAL Alert',
          description: 'Test',
        }),
      ];

      const prioritizer = new AlertPrioritizer(alerts);
      const results = prioritizer.search('critical');

      expect(results).toHaveLength(1);
    });
  });
});