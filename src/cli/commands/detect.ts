/**
 * detect 命令
 * 指定数据文件路径，执行检测，输出结果路径
 */

import { Command } from 'commander';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import inquirer from 'inquirer';
import { loadDataFiles } from '../../loaders/index.js';
import { TimelineBuilder } from '../../timeline/index.js';
import { RuleEngine } from '../../rules/engine.js';
import { RuleEngineOptimized } from '../../rules/engine_optimized.js';
import { getDefaultConfig } from '../../config/defaults.js';
import { exportAlerts } from '../../exports/index.js';
import { ReportGenerator } from '../../reports/generator.js';
import { DetectionResult } from '../../rules/types.js';
import { logger } from '../../logging/index.js';
import { loadJsonConfig } from '../../config/loader.js';
import { CustomRulesConfig } from '../../config/types.js';
import { validateAllData, DataQualityReport } from '../../validation/index.js';
import { RawTransfusionRecord, RawLabRecord, RawNursingRecord } from '../../validation/types.js';
import { BatchProcessor, generateBatchOverviewReport, BatchReportData } from '../batch.js';
import { ProgressManager, createDataLoadTracker, createRuleDetectionTracker, createExportTracker } from '../progress.js';
import { mockGenerateSuggestions } from '../../llm/index.js';

// Get project root (four levels up from commands directory to get to project root)
const getProjectRoot = () => {
  const currentFilePath = fileURLToPath(import.meta.url);
  const commandsDir = path.dirname(currentFilePath);
  const cliDir = path.dirname(commandsDir);
  const distDir = path.dirname(cliDir);
  const projectRoot = path.dirname(distDir);
  return projectRoot;
};

export function detectCommand(program: Command): void {
  program
    .command('detect')
    .description('执行时间序矛盾检测')
    .option('-d, --data <path>', '数据目录路径')
    .option('-o, --output <path>', '输出目录路径', './output')
    .option('-c, --config <path>', '配置文件路径')
    .option('--custom-rules <path>', '自定义规则文件路径', './data/custom_rules.json')
    .option('--format <formats>', '导出格式（csv,json,excel，用逗号分隔）', 'csv,json')
    .option('--no-html', '不生成 HTML 报告')
    .option('-q, --quiet', '静默模式，不打印详细信息')
    .option('-i, --interactive', '交互模式，提示选择数据目录')
    .option('--strict', '严格模式：数据质量问题强制阻断检测')
    .option('--skip-validation', '跳过数据质量验证')
    .option('--batch', '批量处理模式，处理多个数据目录')
    .option('--directory <path>', '批量处理模式：数据目录列表文件，每行一个路径')
    .option('--fast', '快速模式：优化大文件处理，只执行关键规则')
    .option('--enable-llm', '启用 Mock LLM 调嘱建议功能')
    .action(async (options) => {
      let { data, output, config: configPath, customRules: customRulesPath, format, html, quiet, interactive, strict, skipValidation, batch, directory, fast, enableLlm } = options;

      // 解析导出格式
      const formats = format.split(',').map((f: string) => f.trim()) as ('csv' | 'json' | 'excel')[];

      // 批量处理模式
      if (batch || directory) {
        await handleBatchMode(options, formats);
        return;
      }

      // 交互式输入：选择数据目录
      if (!data && interactive) {
        const dataDirResponse = await inquirer.prompt([
          {
            type: 'input',
            name: 'dataDir',
            message: '请输入数据目录路径:',
            default: './data',
            validate: (input: string) => {
              if (!input.trim()) return '目录路径不能为空';
              return true;
            }
          }
        ]);
        data = dataDirResponse.dataDir;
      }

      // 如果没有提供数据目录且不是交互模式，则报错
      if (!data) {
        console.error('错误: 请提供数据目录路径 (-d/--data) 或使用交互模式 (-i/--interactive)');
        console.error('示例: transfusion-detector detect -d ./data');
        process.exit(1);
      }

      try {
        // 记录总开始时间
        const totalStartTime = Date.now();

        // 解析导出格式
        const formats = format.split(',').map((f: string) => f.trim()) as ('csv' | 'json' | 'excel')[];

        if (!quiet) {
          console.log('='.repeat(60));
          console.log('输血-检验时间序矛盾检测引擎');
          console.log('='.repeat(60));
          console.log(`数据目录: ${data}`);
          console.log(`输出目录: ${output}`);
          if (fast) {
            console.log('模式: 快速模式 (--fast)');
          }
          if (enableLlm) {
            console.log('模式: 启用 Mock LLM 调嘱建议 (--enable-llm)');
          }
        }

        // 验证数据目录存在
        if (!fs.existsSync(data)) {
          console.error(`错误: 数据目录不存在: ${data}`);
          process.exit(1);
        }

        // 创建输出目录
        const outputDir = path.resolve(output);
        fs.mkdirSync(outputDir, { recursive: true });

        // 加载配置
        const systemConfig = configPath
          ? JSON.parse(fs.readFileSync(configPath, 'utf-8'))
          : getDefaultConfig();

        // 加载数据
        const dataLoadProgress = new ProgressManager();
        dataLoadProgress.start('[1/5] 加载数据文件', 0); // Indeterminate mode

        // 快速模式下使用流式加载优化大文件处理
        const loadedData = await loadDataFiles(data, { fastMode: fast });

        dataLoadProgress.complete();

        logger.info('数据加载完成', {
          transfusionCount: loadedData.transfusion.length,
          labCount: loadedData.lab.length,
          nursingCount: loadedData.nursing.length,
        });

        if (!quiet) {
          console.log(`  - 输血记录: ${loadedData.transfusion.length} 条`);
          console.log(`  - 检验记录: ${loadedData.lab.length} 条`);
          console.log(`  - 护理记录: ${loadedData.nursing.length} 条`);
        }

        if (loadedData.transfusion.length === 0 && loadedData.lab.length === 0) {
          console.error('错误: 未找到任何输血或检验记录');
          process.exit(1);
        }

        // 数据质量验证
        let dataQualityReport: DataQualityReport | undefined;
        if (!skipValidation) {
          if (!quiet) {
            console.log('\n[2/5] 数据质量验证...');
          }

          dataQualityReport = await validateAllData(
            loadedData.transfusion as unknown as RawTransfusionRecord[],
            loadedData.lab as unknown as RawLabRecord[],
            loadedData.nursing as unknown as RawNursingRecord[]
          );

          const errorCount = dataQualityReport.transfusionSummary.errorCount +
            dataQualityReport.labSummary.errorCount +
            dataQualityReport.nursingSummary.errorCount;
          const warningCount = dataQualityReport.transfusionSummary.warningCount +
            dataQualityReport.labSummary.warningCount +
            dataQualityReport.nursingSummary.warningCount;

          if (!quiet) {
            if (errorCount > 0) {
              console.log(`  - 错误: ${errorCount} (输血: ${dataQualityReport.transfusionSummary.errorCount}, 检验: ${dataQualityReport.labSummary.errorCount}, 护理: ${dataQualityReport.nursingSummary.errorCount})`);
            }
            if (warningCount > 0) {
              console.log(`  - 警告: ${warningCount} (输血: ${dataQualityReport.transfusionSummary.warningCount}, 检验: ${dataQualityReport.labSummary.warningCount}, 护理: ${dataQualityReport.nursingSummary.warningCount})`);
            }
            if (errorCount === 0 && warningCount === 0) {
              console.log(`  - 数据质量: 合格 (${dataQualityReport.overallScore}/100)`);
            }
          }

          // 严格模式下，数据质量问题强制阻断
          if (strict && errorCount > 0) {
            console.error(`\n[STRICT模式] 发现 ${errorCount} 个数据错误，检测终止。`);
            console.error('请先修复数据问题后重新运行，或不使用 --strict 参数绕过验证。');
            process.exit(1);
          }
        } else {
          if (!quiet) {
            console.log('\n[2/5] 数据质量验证 (已跳过)');
          }
        }

        // 构建时间轴
        if (!quiet) {
          console.log('\n[3/5] 构建时间轴...');
        }

        const timelineBuilder = new TimelineBuilder();
        timelineBuilder.addTransfusionRecords(loadedData.transfusion);
        timelineBuilder.addLabResults(loadedData.lab);
        timelineBuilder.addNursingRecords(loadedData.nursing);

        const transfusionEvents = timelineBuilder
          .getEventsByType('transfusion')
          .map(e => e.data as any);

        const labResults = timelineBuilder
          .getEventsByType('lab')
          .map(e => e.data as any);

        if (!quiet) {
          console.log(`  - 总事件数: ${timelineBuilder.getEventCount()}`);
          console.log(`  - 患者数: ${timelineBuilder.getPatientIds().length}`);
        }

        // 执行检测
        const detectionProgress = new ProgressManager();
        const detectionStartTime = Date.now();
        detectionProgress.start('[4/5] 执行矛盾检测', 0); // Indeterminate during detection

        // 根据是否启用快速模式选择规则引擎
        const ruleConfig = {
          ruleConfig: {
            rulesEnabled: systemConfig.rules?.rulesEnabled,
            timeWindows: systemConfig.rules?.timeWindows,
            severeAbnormalFlags: systemConfig.rules?.severeAbnormal?.flags,
          },
          enableAll: true,
        };

        let ruleEngine;
        if (fast) {
          // 快速模式：使用优化版引擎
          ruleEngine = new RuleEngineOptimized(ruleConfig, {
            fastMode: true,
            batchSize: 1000,
            preIndex: true,
          });
          if (!quiet) {
            console.log('  - 快速模式: 已启用（只执行关键规则）');
          }
        } else {
          ruleEngine = new RuleEngine(ruleConfig);
        }

        // 加载自定义规则
        let customRuleCount = 0;
        if (customRulesPath) {
          const resolvedCustomRulesPath = path.resolve(customRulesPath);
          if (fs.existsSync(resolvedCustomRulesPath)) {
            try {
              const customRules = loadJsonConfig<CustomRulesConfig>(resolvedCustomRulesPath);
              if (customRules.rules && customRules.rules.length > 0) {
                ruleEngine.registerCustomRules(customRules.rules.filter(r => r.enabled));
                customRuleCount = customRules.rules.filter(r => r.enabled).length;
                if (!quiet) {
                  console.log(`  - 自定义规则: ${customRuleCount} 条已加载`);
                }
              }
            } catch (error) {
              logger.warn('加载自定义规则失败', { error: (error as Error).message });
            }
          }
        }

        const result = ruleEngine.detect(transfusionEvents, labResults);

        detectionProgress.complete();

        logger.info('矛盾检测完成', {
          transfusionEventCount: result.transfusionEventCount,
          labResultCount: result.labResultCount,
          executionTimeMs: result.executionTimeMs,
          criticalCount: result.criticalCount,
          warningCount: result.warningCount,
          infoCount: result.infoCount,
          alertCount: result.alerts.length,
        });

        if (!quiet) {
          console.log(`  - 输血事件: ${result.transfusionEventCount} 条`);
          console.log(`  - 检验记录: ${result.labResultCount} 条`);
          console.log(`  - 检测完成: ${result.executionTimeMs}ms`);
          console.log(`  - Critical: ${result.criticalCount}`);
          console.log(`  - Warning: ${result.warningCount}`);
          console.log(`  - Info: ${result.infoCount}`);
        }

        // 交互模式：确认是否查看告警详情
        if (interactive && result.alerts.length > 0) {
          const alertResponse = await inquirer.prompt([
            {
              type: 'confirm',
              name: 'viewAlerts',
              message: `发现 ${result.alerts.length} 条告警，是否查看告警详情?`,
              default: false
            }
          ]);

          if (alertResponse.viewAlerts) {
            // 按严重程度分组显示告警
            const criticalAlerts = result.alerts.filter(a => a.level === 'critical');
            const warningAlerts = result.alerts.filter(a => a.level === 'warning');
            const infoAlerts = result.alerts.filter(a => a.level === 'info');

            console.log('\n' + '='.repeat(60));
            console.log('告警详情');
            console.log('='.repeat(60));

            if (criticalAlerts.length > 0) {
              console.log(`\n【Critical】(${criticalAlerts.length} 条)`);
              criticalAlerts.forEach((alert, idx) => {
                console.log(`  ${idx + 1}. [${alert.type}] ${alert.title}`);
                console.log(`     患者: ${alert.patientId}`);
              });
            }

            if (warningAlerts.length > 0) {
              console.log(`\n【Warning】(${warningAlerts.length} 条)`);
              warningAlerts.slice(0, 5).forEach((alert, idx) => {
                console.log(`  ${idx + 1}. [${alert.type}] ${alert.title}`);
                console.log(`     患者: ${alert.patientId}`);
              });
              if (warningAlerts.length > 5) {
                console.log(`  ... 还有 ${warningAlerts.length - 5} 条 warning 告警`);
              }
            }

            if (infoAlerts.length > 0) {
              console.log(`\n【Info】(${infoAlerts.length} 条)`);
              infoAlerts.slice(0, 3).forEach((alert, idx) => {
                console.log(`  ${idx + 1}. [${alert.type}] ${alert.title}`);
                console.log(`     患者: ${alert.patientId}`);
              });
              if (infoAlerts.length > 3) {
                console.log(`  ... 还有 ${infoAlerts.length - 3} 条 info 告警`);
              }
            }
          }
        }

        // 导出告警
        const exportProgress = new ProgressManager();
        exportProgress.start('[5/5] 导出告警', result.alerts.length > 0 ? result.alerts.length : 1);

        const exportFormats = formats.filter(f => f !== 'excel');
        if (exportFormats.length > 0) {
          const exportResult = await exportAlerts(result.alerts, {
            outputDir: path.join(outputDir, 'alerts'),
            formats: exportFormats,
          });

          if (!quiet) {
            if (exportResult.csvPath) console.log(`  - CSV: ${exportResult.csvPath}`);
            if (exportResult.jsonPath) console.log(`  - JSON: ${exportResult.jsonPath}`);
          }
        }
        exportProgress.complete();

        // 生成 HTML 报告
        if (html !== false) {
          if (!quiet) {
            console.log('  - 生成 HTML 报告...');
          }

          // 获取模板路径
          const templatePath = path.resolve(getProjectRoot(), 'src/reports/templates/report.html');
          const reportOutputDir = path.join(outputDir, 'html');

          const reportGenerator = new ReportGenerator(templatePath, reportOutputDir);
          const htmlOutputPath = path.join(reportOutputDir, 'index.html');

          // 生成 LLM 建议（如果启用）
          let llmSuggestions: Map<string, string> | undefined;
          if (enableLlm && result.alerts.length > 0) {
            if (!quiet) {
              console.log('  - 生成 Mock LLM 调嘱建议...');
            }
            const llmResponse = mockGenerateSuggestions(result.alerts);
            llmSuggestions = new Map();
            llmResponse.suggestions.forEach(s => {
              llmSuggestions!.set(s.alertId, s.suggestion);
            });
          }

          await reportGenerator.generateFullReport(
            result,
            transfusionEvents,
            labResults,
            htmlOutputPath,
            dataQualityReport,
            llmSuggestions
          );

          logger.info('HTML报告生成完成', {
            reportPath: htmlOutputPath,
          });

          if (!quiet) {
            console.log(`  - HTML报告: ${htmlOutputPath}`);
          }
        }

        // 保存检测结果到 JSON 文件
        const resultPath = path.join(outputDir, 'detection_result.json');
        fs.writeFileSync(
          resultPath,
          JSON.stringify(
            {
              ...result,
              alerts: result.alerts.map(alert => ({
                ...alert,
                detectedAt: alert.detectedAt.toISOString(),
                referenceTime: alert.referenceTime.toISOString(),
              })),
            },
            null,
            2
          )
        );

        console.log('\n' + '='.repeat(60));
        console.log('检测完成!');
        console.log(`结果文件: ${resultPath}`);
        ProgressManager.printTotalTime('总耗时', totalStartTime);
        console.log('='.repeat(60));

        // 如果有 Critical 告警，输出提示
        if (result.criticalCount > 0) {
          console.log(`\n⚠️  发现 ${result.criticalCount} 条 Critical 告警，请尽快处理！`);
        }
      } catch (error) {
        logger.error('检测过程出错', {
          error: (error as Error).message,
          stack: (error as Error).stack,
        });
        console.error('\n错误:', (error as Error).message);
        if ((error as Error).stack && !quiet) {
          console.error((error as Error).stack);
        }
        process.exit(1);
      }
    });
}

/**
 * 处理批量检测模式
 */
async function handleBatchMode(
  options: {
    output: string;
    config: string | undefined;
    customRules: string;
    format: string;
    html: boolean;
    quiet: boolean;
    strict: boolean;
    skipValidation: boolean;
    batch: boolean;
    directory: string | undefined;
    fast: boolean;
  },
  formats: ('csv' | 'json' | 'excel')[]
): Promise<void> {
  const { output, config: configPath, customRules: customRulesPath, format, html, quiet, strict, skipValidation, batch, directory, fast } = options;

  try {
    let directories: string[] = [];
    let batchNames: string[] = [];

    // 批量模式：从命令行参数获取目录列表
    if (batch) {
      // 检查是否通过 --directory 指定了目录列表文件
      if (directory) {
        if (!fs.existsSync(directory)) {
          console.error(`错误: 目录列表文件不存在: ${directory}`);
          process.exit(1);
        }
        const content = fs.readFileSync(directory, 'utf-8');
        directories = content.split('\n').map(line => line.trim()).filter(line => line && !line.startsWith('#'));
      } else {
        // 尝试从 ./data 目录下的所有子目录读取
        const dataDir = './data';
        if (fs.existsSync(dataDir)) {
          const entries = fs.readdirSync(dataDir, { withFileTypes: true });
          directories = entries
            .filter(entry => entry.isDirectory())
            .map(entry => path.resolve(path.join(dataDir, entry.name)));
        }

        if (directories.length === 0) {
          console.error('错误: 批量模式未找到任何数据子目录');
          console.error('请使用 --directory <文件路径> 指定包含目录列表的文件');
          console.error('或确保 ./data 目录下存在子目录');
          process.exit(1);
        }
      }
    }

    if (!quiet) {
      console.log('='.repeat(60));
      console.log('输血-检验时间序矛盾检测引擎 - 批量处理');
      console.log('='.repeat(60));
      console.log(`待处理目录数: ${directories.length}`);
      console.log(`输出目录: ${output}`);
      if (fast) {
        console.log('模式: 快速模式 (--fast)');
      }
      console.log('');
    }

    // 加载配置
    const systemConfig = configPath
      ? JSON.parse(fs.readFileSync(configPath, 'utf-8'))
      : getDefaultConfig();

    // 创建输出目录
    const outputDir = path.resolve(output);
    fs.mkdirSync(outputDir, { recursive: true });

    // 创建批量处理器并执行
    const batchProcessor = new BatchProcessor();
    const batchReportData = await batchProcessor.processBatch({
      directories,
      outputRoot: outputDir,
      config: systemConfig,
      formats,
      generateHtml: html !== false,
      strict,
      skipValidation,
      batchNames,
      fastMode: fast,
    });

    // 生成批量概览 HTML 报告
    if (html !== false) {
      const overviewPath = path.join(outputDir, 'batch_overview.html');
      await generateBatchOverviewReport(batchReportData, overviewPath);

      if (!quiet) {
        console.log(`\n批量概览报告: ${overviewPath}`);
      }
    }

    // 如果有 Critical 告警，输出提示
    if (batchReportData.overallStats.totalCritical > 0) {
      console.log(`\n⚠️  共发现 ${batchReportData.overallStats.totalCritical} 条 Critical 告警，请尽快处理！`);
    }

    console.log('\n' + '='.repeat(60));
    console.log('批量处理完成!');
    console.log('='.repeat(60));
  } catch (error) {
    logger.error('批量处理出错', {
      error: (error as Error).message,
      stack: (error as Error).stack,
    });
    console.error('\n错误:', (error as Error).message);
    if ((error as Error).stack && !quiet) {
      console.error((error as Error).stack);
    }
    process.exit(1);
  }
}
