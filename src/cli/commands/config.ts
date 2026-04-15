/**
 * config 命令
 * 查看/修改配置参数
 */

import { Command } from 'commander';
import fs from 'fs';
import path from 'path';
import { getDefaultConfig, validateConfig } from '../../config/defaults.js';
import { loadJsonConfig, saveConfig } from '../../config/loader.js';
import { SystemConfig, CustomRulesConfig, CustomRule } from '../../config/types.js';

export function configCommand(program: Command): void {
  // config view - 查看当前配置
  program
    .command('view')
    .description('查看当前配置')
    .option('-c, --config <path>', '配置文件路径')
    .option('--json', '以 JSON 格式输出')
    .action((options) => {
      try {
        let config;
        if (options.config) {
          if (!fs.existsSync(options.config)) {
            console.error(`错误: 配置文件不存在: ${options.config}`);
            process.exit(1);
          }
          config = loadJsonConfig(options.config);
        } else {
          config = getDefaultConfig();
        }

        if (options.json) {
          console.log(JSON.stringify(config, null, 2));
        } else {
          console.log('='.repeat(60));
          console.log('当前配置');
          console.log('='.repeat(60));
          printConfig(config, '');
        }
      } catch (error) {
        console.error('错误:', (error as Error).message);
        process.exit(1);
      }
    });

  // config validate - 验证配置文件
  program
    .command('validate')
    .description('验证配置文件')
    .requiredOption('-c, --config <path>', '配置文件路径')
    .action((options) => {
      try {
        const config = loadJsonConfig<SystemConfig>(options.config);
        const validation = validateConfig(config);

        if (validation.valid) {
          console.log('✓ 配置文件验证通过');
        } else {
          console.error('✗ 配置文件验证失败:');
          for (const error of validation.errors) {
            console.error(`  - ${error.field}: ${error.message}`);
          }
          process.exit(1);
        }
      } catch (error) {
        console.error('错误:', (error as Error).message);
        process.exit(1);
      }
    });

  // config init - 创建默认配置文件
  program
    .command('init')
    .description('创建默认配置文件')
    .requiredOption('-o, --output <path>', '输出文件路径')
    .action((options) => {
      try {
        const outputPath = path.resolve(options.output);
        const config = getDefaultConfig();

        // 确保输出目录存在
        const outputDir = path.dirname(outputPath);
        fs.mkdirSync(outputDir, { recursive: true });

        saveConfig(config, outputPath);
        console.log(`✓ 默认配置文件已创建: ${outputPath}`);
      } catch (error) {
        console.error('错误:', (error as Error).message);
        process.exit(1);
      }
    });

  // config set - 修改配置项
  program
    .command('set')
    .description('修改配置项')
    .requiredOption('-c, --config <path>', '配置文件路径')
    .requiredOption('-k, --key <key>', '配置键 (如: rules.timeWindows.minSpecimenWindowMs)')
    .requiredOption('-v, --value <value>', '配置值')
    .action((options) => {
      try {
        const configPath = path.resolve(options.config);

        if (!fs.existsSync(configPath)) {
          console.error(`错误: 配置文件不存在: ${configPath}`);
          process.exit(1);
        }

        // 加载现有配置
        const config = loadJsonConfig<SystemConfig>(configPath);

        // 设置新值
        setNestedValue(config, options.key, options.value);

        // 保存配置
        saveConfig(config, configPath);
        console.log(`✓ 配置已更新: ${options.key} = ${options.value}`);
      } catch (error) {
        console.error('错误:', (error as Error).message);
        process.exit(1);
      }
    });

  // config custom-rules 命令 - 管理自定义规则
  const customRulesCmd = program
    .command('custom-rules')
    .description('管理自定义规则');

  // custom-rules view - 查看自定义规则
  customRulesCmd
    .command('view')
    .description('查看自定义规则')
    .option('-c, --custom-rules <path>', '自定义规则文件路径', './data/custom_rules.json')
    .action((options) => {
      try {
        const rulesPath = path.resolve(options.customRules);
        if (!fs.existsSync(rulesPath)) {
          console.log('暂无自定义规则配置文件。');
          console.log(`使用以下命令创建: node dist/index.js config custom-rules add -c "${rulesPath}"`);
          return;
        }
        const customRules = loadJsonConfig<CustomRulesConfig>(rulesPath);
        console.log('='.repeat(60));
        console.log('自定义规则');
        console.log('='.repeat(60));
        if (customRules.rules.length === 0) {
          console.log('暂无自定义规则。');
        } else {
          for (const rule of customRules.rules) {
            console.log(`\n[${rule.id}] ${rule.name}`);
            console.log(`  级别: ${rule.level}`);
            console.log(`  描述: ${rule.description}`);
            console.log(`  表达式: ${rule.expression}`);
            console.log(`  启用: ${rule.enabled ? '是' : '否'}`);
          }
        }
      } catch (error) {
        console.error('错误:', (error as Error).message);
        process.exit(1);
      }
    });

  // custom-rules add - 添加自定义规则
  customRulesCmd
    .command('add')
    .description('添加自定义规则')
    .requiredOption('-c, --custom-rules <path>', '自定义规则文件路径', './data/custom_rules.json')
    .requiredOption('-i, --id <id>', '规则ID（如: custom_rule_1）')
    .requiredOption('-n, --name <name>', '规则名称')
    .requiredOption('-d, --description <description>', '规则描述')
    .requiredOption('-l, --level <level>', '告警级别 (critical|warning|info)')
    .requiredOption('-e, --expression <expression>', '规则表达式（如: volume_ml > 500）')
    .option('--enabled', '是否启用', true)
    .action((options) => {
      try {
        const rulesPath = path.resolve(options.customRules);
        let customRules: CustomRulesConfig = { rules: [] };

        // 加载现有规则
        if (fs.existsSync(rulesPath)) {
          customRules = loadJsonConfig<CustomRulesConfig>(rulesPath);
        }

        // 检查ID是否已存在
        if (customRules.rules.some(r => r.id === options.id)) {
          console.error(`错误: 规则ID "${options.id}" 已存在`);
          process.exit(1);
        }

        // 验证告警级别
        const validLevels = ['critical', 'warning', 'info'];
        if (!validLevels.includes(options.level)) {
          console.error(`错误: 无效的告警级别 "${options.level}"，有效值为: ${validLevels.join(', ')}`);
          process.exit(1);
        }

        // 创建新规则
        const newRule: CustomRule = {
          id: options.id,
          name: options.name,
          description: options.description,
          level: options.level as 'critical' | 'warning' | 'info',
          expression: options.expression,
          enabled: options.enabled,
        };

        customRules.rules.push(newRule);

        // 确保目录存在
        const outputDir = path.dirname(rulesPath);
        fs.mkdirSync(outputDir, { recursive: true });

        // 保存
        fs.writeFileSync(rulesPath, JSON.stringify(customRules, null, 2), 'utf-8');
        console.log(`✓ 自定义规则已添加: ${newRule.name}`);
      } catch (error) {
        console.error('错误:', (error as Error).message);
        process.exit(1);
      }
    });

  // custom-rules remove - 删除自定义规则
  customRulesCmd
    .command('remove')
    .description('删除自定义规则')
    .requiredOption('-c, --custom-rules <path>', '自定义规则文件路径', './data/custom_rules.json')
    .requiredOption('-i, --id <id>', '要删除的规则ID')
    .action((options) => {
      try {
        const rulesPath = path.resolve(options.customRules);
        if (!fs.existsSync(rulesPath)) {
          console.error('错误: 自定义规则文件不存在');
          process.exit(1);
        }

        const customRules = loadJsonConfig<CustomRulesConfig>(rulesPath);
        const index = customRules.rules.findIndex(r => r.id === options.id);

        if (index === -1) {
          console.error(`错误: 规则ID "${options.id}" 不存在`);
          process.exit(1);
        }

        const removed = customRules.rules.splice(index, 1);
        fs.writeFileSync(rulesPath, JSON.stringify(customRules, null, 2), 'utf-8');
        console.log(`✓ 自定义规则已删除: ${removed[0].name}`);
      } catch (error) {
        console.error('错误:', (error as Error).message);
        process.exit(1);
      }
    });

  // custom-rules toggle - 启用/禁用自定义规则
  customRulesCmd
    .command('toggle')
    .description('启用/禁用自定义规则')
    .requiredOption('-c, --custom-rules <path>', '自定义规则文件路径', './data/custom_rules.json')
    .requiredOption('-i, --id <id>', '要切换的规则ID')
    .action((options) => {
      try {
        const rulesPath = path.resolve(options.customRules);
        if (!fs.existsSync(rulesPath)) {
          console.error('错误: 自定义规则文件不存在');
          process.exit(1);
        }

        const customRules = loadJsonConfig<CustomRulesConfig>(rulesPath);
        const rule = customRules.rules.find(r => r.id === options.id);

        if (!rule) {
          console.error(`错误: 规则ID "${options.id}" 不存在`);
          process.exit(1);
        }

        rule.enabled = !rule.enabled;
        fs.writeFileSync(rulesPath, JSON.stringify(customRules, null, 2), 'utf-8');
        console.log(`✓ 规则 "${rule.name}" 已${rule.enabled ? '启用' : '禁用'}`);
      } catch (error) {
        console.error('错误:', (error as Error).message);
        process.exit(1);
      }
    });

  // 注册 config 命令作为父命令
  const configCmd = program
    .command('config')
    .description('配置管理命令');

  // 将子命令添加到 config 下
  configCmd.addCommand(
    new Command('view')
      .description('查看当前配置')
      .option('-c, --config <path>', '配置文件路径')
      .option('--json', '以 JSON 格式输出')
      .action((options) => {
        try {
          let config;
          if (options.config) {
            if (!fs.existsSync(options.config)) {
              console.error(`错误: 配置文件不存在: ${options.config}`);
              process.exit(1);
            }
            config = loadJsonConfig(options.config);
          } else {
            config = getDefaultConfig();
          }

          if (options.json) {
            console.log(JSON.stringify(config, null, 2));
          } else {
            console.log('='.repeat(60));
            console.log('当前配置');
            console.log('='.repeat(60));
            printConfig(config, '');
          }
        } catch (error) {
          console.error('错误:', (error as Error).message);
          process.exit(1);
        }
      })
  );
}

/**
 * 递归打印配置
 */
function printConfig(obj: any, prefix: string): void {
  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      console.log(`${prefix}${key}:`);
      printConfig(value, prefix + '  ');
    } else {
      console.log(`${prefix}${key}: ${JSON.stringify(value)}`);
    }
  }
}

/**
 * 设置嵌套对象的值
 */
function setNestedValue(obj: any, keyPath: string, value: string): void {
  const keys = keyPath.split('.');
  let current = obj;

  for (let i = 0; i < keys.length - 1; i++) {
    const key = keys[i];
    if (!(key in current)) {
      current[key] = {};
    }
    current = current[key];
  }

  const lastKey = keys[keys.length - 1];

  // 尝试解析为适当的类型
  let parsedValue: any = value;
  if (value === 'true') parsedValue = true;
  else if (value === 'false') parsedValue = false;
  else if (value === 'null') parsedValue = null;
  else if (!isNaN(Number(value)) && value !== '') parsedValue = Number(value);

  current[lastKey] = parsedValue;
}
