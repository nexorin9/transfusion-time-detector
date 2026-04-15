/**
 * CLI 交互工具
 * 支持数据导入、规则配置、报告生成全流程
 */

import { Command } from 'commander';
import { detectCommand } from './commands/detect.js';
import { reportCommand } from './commands/report.js';
import { configCommand } from './commands/config.js';
import { browseCommand } from './commands/browse.js';

const program = new Command();

program
  .name('transfusion-detector')
  .description('输血-检验时间序矛盾检测引擎\n将输血事件时间轴与检验结果时间点对齐，检测时间序矛盾')
  .version('1.0.0');

// 注册 detect 命令
detectCommand(program);

// 注册 report 命令
reportCommand(program);

// 注册 config 命令
configCommand(program);

// 注册 browse 命令
browseCommand(program);

program.parse(process.argv);
