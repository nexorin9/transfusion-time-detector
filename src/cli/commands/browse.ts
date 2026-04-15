/**
 * browse 命令
 * 交互式报告浏览模式，无需打开浏览器即可查看告警摘要
 */

import { Command } from 'commander';
import fs from 'fs';
import path from 'path';
import inquirer from 'inquirer';
import { Alert, AlertType, AlertLevel } from '../../rules/types.js';

interface ResultFile {
  alerts: (Alert & { detectedAt: string; referenceTime: string })[];
  criticalCount: number;
  warningCount: number;
  infoCount: number;
  executionTimeMs: number;
  transfusionEventCount: number;
  labResultCount: number;
}

/**
 * 渲染简易表格
 */
function renderTable(headers: string[], rows: string[][]): void {
  const colWidths = headers.map((h, i) => {
    const maxRowWidth = rows.reduce((max, row) => Math.max(max, row[i]?.length || 0), 0);
    return Math.max(h.length, maxRowWidth) + 2;
  });

  // 表头
  const headerRow = headers.map((h, i) => h.padEnd(colWidths[i])).join('│');
  console.log('┌' + colWidths.map(w => '─'.repeat(w)).join('┬') + '┐');
  console.log('│' + headerRow + '│');
  console.log('├' + colWidths.map(w => '─'.repeat(w)).join('┼') + '┤');

  // 数据行
  for (const row of rows) {
    const dataRow = row.map((cell, i) => (cell || '').padEnd(colWidths[i])).join('│');
    console.log('│' + dataRow + '│');
  }
  console.log('└' + colWidths.map(w => '─'.repeat(w)).join('┴') + '┘');
}

/**
 * 显示告警摘要
 */
function showSummary(alerts: Alert[]): void {
  const criticalCount = alerts.filter(a => a.level === 'critical').length;
  const warningCount = alerts.filter(a => a.level === 'warning').length;
  const infoCount = alerts.filter(a => a.level === 'info').length;

  const typeStats: Record<string, number> = {};
  alerts.forEach(a => {
    typeStats[a.type] = (typeStats[a.type] || 0) + 1;
  });

  const patientIds = new Set(alerts.map(a => a.patientId));

  console.log('\n📊 告警统计概览');
  console.log('─'.repeat(40));
  console.log(`  总告警数: ${alerts.length}`);
  console.log(`  患者数: ${patientIds.size}`);
  console.log(`  🔴 Critical: ${criticalCount}`);
  console.log(`  🟡 Warning: ${warningCount}`);
  console.log(`  🔵 Info: ${infoCount}`);
  console.log('\n📋 告警类型分布:');
  Object.entries(typeStats).forEach(([type, count]) => {
    console.log(`  - ${type}: ${count}`);
  });
}

/**
 * 按级别过滤
 */
function filterByLevel(alerts: Alert[], level?: AlertLevel): Alert[] {
  if (!level) return alerts;
  return alerts.filter(a => a.level === level);
}

/**
 * 按类型过滤
 */
function filterByType(alerts: Alert[], alertType?: AlertType): Alert[] {
  if (!alertType) return alerts;
  return alerts.filter(a => a.type === alertType);
}

/**
 * 按患者ID过滤
 */
function filterByPatient(alerts: Alert[], patientId?: string): Alert[] {
  if (!patientId) return alerts;
  return alerts.filter(a => a.patientId.toLowerCase().includes(patientId.toLowerCase()));
}

/**
 * 显示告警列表（表格形式）
 */
function showAlertList(alerts: Alert[], title: string): void {
  if (alerts.length === 0) {
    console.log(`\n${title}`);
    console.log('  (无告警)');
    return;
  }

  console.log(`\n${title} (共 ${alerts.length} 条)`);

  // 显示最多20条
  const displayAlerts = alerts.slice(0, 20);

  const headers = ['#', '级别', '类型', '患者ID', '时间'];
  const rows = displayAlerts.map((alert, idx) => [
    String(idx + 1),
    alert.level.toUpperCase(),
    alert.type,
    alert.patientId,
    new Date(alert.referenceTime).toLocaleString('zh-CN')
  ]);

  renderTable(headers, rows);

  if (alerts.length > 20) {
    console.log(`  ... 还有 ${alerts.length - 20} 条未显示`);
  }
}

/**
 * 显示告警详情
 */
function showAlertDetail(alert: Alert): void {
  console.log('\n' + '─'.repeat(50));
  console.log(`🔔 告警详情 [#${alert.id}]`);
  console.log('─'.repeat(50));
  console.log(`  级别: ${alert.level.toUpperCase()}`);
  console.log(`  类型: ${alert.type}`);
  console.log(`  标题: ${alert.title}`);
  console.log(`  描述: ${alert.description}`);
  console.log(`  患者ID: ${alert.patientId}`);
  console.log(`  输血事件ID: ${alert.transfusionIds.join(', ')}`);
  console.log(`  检验记录ID: ${alert.specimenIds.join(', ')}`);
  console.log(`  发生时间: ${new Date(alert.detectedAt).toLocaleString('zh-CN')}`);
  console.log(`  参考时间: ${new Date(alert.referenceTime).toLocaleString('zh-CN')}`);

  if (alert.metadata) {
    console.log('  元数据:');
    Object.entries(alert.metadata).forEach(([key, value]) => {
      console.log(`    - ${key}: ${JSON.stringify(value)}`);
    });
  }
  console.log('─'.repeat(50));
}

export function browseCommand(program: Command): void {
  program
    .command('browse')
    .description('交互式浏览检测结果（无需打开浏览器）')
    .requiredOption('-r, --result <path>', '检测结果 JSON 文件路径')
    .option('-i, --interactive', '交互模式')
    .option('--level <level>', '按告警级别过滤 (critical|warning|info)')
    .option('--type <type>', '按告警类型过滤')
    .option('--patient <patientId>', '按患者ID过滤（模糊匹配）')
    .option('-q, --quiet', '静默模式，不打印菜单')
    .action(async (options) => {
      const { result: resultPath, interactive, level, type, patient, quiet } = options;

      // 验证结果文件存在
      if (!fs.existsSync(resultPath)) {
        console.error(`错误: 结果文件不存在: ${resultPath}`);
        process.exit(1);
      }

      // 读取结果文件
      const resultContent = fs.readFileSync(resultPath, 'utf-8');
      const resultData: ResultFile = JSON.parse(resultContent);

      // 转换日期字符串为 Date 对象
      let alerts: Alert[] = resultData.alerts.map(alert => ({
        ...alert,
        detectedAt: new Date(alert.detectedAt),
        referenceTime: new Date(alert.referenceTime),
      }));

      // 应用命令行过滤参数
      if (level) {
        alerts = filterByLevel(alerts, level as AlertLevel);
      }
      if (type) {
        alerts = filterByType(alerts, type as AlertType);
      }
      if (patient) {
        alerts = filterByPatient(alerts, patient);
      }

      if (!quiet) {
        console.log('='.repeat(50));
        console.log('输血-检验时间序矛盾检测引擎 - 报告浏览');
        console.log('='.repeat(50));
        console.log(`文件: ${resultPath}`);
        console.log(`总告警: ${alerts.length} 条`);
      }

      // 如果是交互模式
      if (interactive) {
        await runInteractiveMode(alerts);
        return;
      }

      // 非交互模式：显示摘要并退出
      showSummary(alerts);
      showAlertList(alerts, '告警列表');
    });
}

/**
 * 交互式浏览模式
 */
async function runInteractiveMode(initialAlerts: Alert[]): Promise<void> {
  let currentAlerts = [...initialAlerts];

  const alertTypeChoices = [
    { name: '全部类型', value: '' },
    { name: '检验采样在输血前 (specimen_before_transfusion)', value: 'specimen_before_transfusion' },
    { name: '输血反应时间倒置 (reaction_time_reversed)', value: 'reaction_time_reversed' },
    { name: '采样时间窗过短 (specimen_time_window_too_short)', value: 'specimen_time_window_too_short' },
    { name: '严重异常但无反应记录 (severe_abnormal_no_reaction)', value: 'severe_abnormal_no_reaction' },
    { name: '输血事件重叠 (transfusion_overlap)', value: 'transfusion_overlap' },
    { name: '采样时间超过上限 (specimen_time_exceeds_limit)', value: 'specimen_time_exceeds_limit' },
  ];

  const alertLevelChoices = [
    { name: '全部级别', value: '' },
    { name: '🔴 Critical', value: 'critical' },
    { name: '🟡 Warning', value: 'warning' },
    { name: '🔵 Info', value: 'info' },
  ];

  const mainMenuChoices = [
    { name: '📊 查看统计概览', value: 'summary' },
    { name: '🔍 过滤告警', value: 'filter' },
    { name: '📋 显示告警列表', value: 'list' },
    { name: '🔔 查看告警详情', value: 'detail' },
    { name: '🔄 重置过滤', value: 'reset' },
    { name: '❌ 退出', value: 'exit' },
  ];

  while (true) {
    console.log('\n' + '='.repeat(50));
    console.log(`当前过滤后告警数: ${currentAlerts.length} 条`);
    console.log('='.repeat(50));

    const { action } = await inquirer.prompt([
      {
        type: 'list',
        name: 'action',
        message: '请选择操作:',
        choices: mainMenuChoices,
      }
    ]);

    if (action === 'exit') {
      console.log('\n👋 再见!');
      break;
    }

    if (action === 'summary') {
      showSummary(currentAlerts);
      continue;
    }

    if (action === 'reset') {
      currentAlerts = [...initialAlerts];
      console.log('\n✅ 过滤已重置');
      continue;
    }

    if (action === 'filter') {
      const { filterLevel, filterType, filterPatient } = await inquirer.prompt([
        {
          type: 'list',
          name: 'filterLevel',
          message: '选择告警级别:',
          choices: alertLevelChoices,
        },
        {
          type: 'list',
          name: 'filterType',
          message: '选择告警类型:',
          choices: alertTypeChoices,
        },
        {
          type: 'input',
          name: 'filterPatient',
          message: '输入患者ID (模糊匹配，直接回车跳过):',
          default: '',
        }
      ]);

      currentAlerts = filterByLevel(initialAlerts, filterLevel as AlertLevel || undefined);
      currentAlerts = filterByType(currentAlerts, filterType as AlertType || undefined);
      currentAlerts = filterByPatient(currentAlerts, filterPatient || undefined);

      console.log(`\n✅ 过滤完成，当前 ${currentAlerts.length} 条告警`);
      continue;
    }

    if (action === 'list') {
      showAlertList(currentAlerts, '告警列表');
      continue;
    }

    if (action === 'detail') {
      if (currentAlerts.length === 0) {
        console.log('\n⚠️ 没有告警可查看');
        continue;
      }

      // 让用户选择要查看的告警
      const alertChoices = currentAlerts.slice(0, 50).map((alert, idx) => ({
        name: `[${alert.level.toUpperCase()}] ${alert.patientId} - ${alert.type} (${new Date(alert.referenceTime).toLocaleString('zh-CN')})`,
        value: String(idx),
      }));

      if (currentAlerts.length > 50) {
        alertChoices.push({ name: `... 还有 ${currentAlerts.length - 50} 条`, value: '__more__' });
      }

      const { selectedIdx } = await inquirer.prompt([
        {
          type: 'list',
          name: 'selectedIdx',
          message: '选择要查看的告警:',
          choices: alertChoices,
        }
      ]);

      if (selectedIdx !== '__more__') {
        const idx = parseInt(selectedIdx, 10);
        showAlertDetail(currentAlerts[idx]);
      }
      continue;
    }
  }
}