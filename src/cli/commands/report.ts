/**
 * report 命令
 * 从检测结果生成 HTML 报告
 */

import { Command } from 'commander';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { ReportGenerator } from '../../reports/generator.js';
import { Alert, DetectionResult } from '../../rules/types.js';
import { TransfusionEvent, LabResult } from '../../timeline/types.js';
import { logger } from '../../logging/index.js';

// Get project root (four levels up from commands directory to get to project root)
const getProjectRoot = () => {
  const currentFilePath = fileURLToPath(import.meta.url);
  const commandsDir = path.dirname(currentFilePath);
  const cliDir = path.dirname(commandsDir);
  const distDir = path.dirname(cliDir);
  const projectRoot = path.dirname(distDir);
  return projectRoot;
};

interface ResultFile {
  alerts: (Alert & { detectedAt: string; referenceTime: string })[];
  criticalCount: number;
  warningCount: number;
  infoCount: number;
  executionTimeMs: number;
  transfusionEventCount: number;
  labResultCount: number;
}

export function reportCommand(program: Command): void {
  program
    .command('report')
    .description('从检测结果生成 HTML 报告')
    .requiredOption('-r, --result <path>', '检测结果 JSON 文件路径')
    .requiredOption('-o, --output <path>', '输出目录路径')
    .option('-q, --quiet', '静默模式，不打印详细信息')
    .action(async (options) => {
      const { result: resultPath, output, quiet } = options;

      try {
        if (!quiet) {
          console.log('='.repeat(60));
          console.log('生成 HTML 报告');
          console.log('='.repeat(60));
          console.log(`结果文件: ${resultPath}`);
          console.log(`输出目录: ${output}`);
        }

        // 验证结果文件存在
        if (!fs.existsSync(resultPath)) {
          console.error(`错误: 结果文件不存在: ${resultPath}`);
          process.exit(1);
        }

        // 读取结果文件
        const resultContent = fs.readFileSync(resultPath, 'utf-8');
        const resultData: ResultFile = JSON.parse(resultContent);

        // 转换日期字符串为 Date 对象
        const alerts: Alert[] = resultData.alerts.map(alert => ({
          ...alert,
          detectedAt: new Date(alert.detectedAt),
          referenceTime: new Date(alert.referenceTime),
        }));

        // 构建 DetectionResult
        const detectionResult: DetectionResult = {
          alerts,
          criticalCount: resultData.criticalCount,
          warningCount: resultData.warningCount,
          infoCount: resultData.infoCount,
          executionTimeMs: resultData.executionTimeMs,
          transfusionEventCount: resultData.transfusionEventCount,
          labResultCount: resultData.labResultCount,
        };

        // 创建输出目录
        const outputDir = path.resolve(output);
        fs.mkdirSync(outputDir, { recursive: true });

        // 生成报告
        if (!quiet) {
          console.log('\n生成 HTML 报告...');
        }

        // 获取模板路径
        const templatePath = path.resolve(getProjectRoot(), 'src/reports/templates/report.html');
        const reportGenerator = new ReportGenerator(templatePath, outputDir);
        const htmlOutputPath = path.join(outputDir, 'index.html');

        // 生成完整报告
        await reportGenerator.generateFullReport(
          detectionResult,
          [] as TransfusionEvent[],
          [] as LabResult[],
          htmlOutputPath
        );

        logger.info('HTML报告生成完成', {
          reportPath: htmlOutputPath,
          alertCount: detectionResult.alerts.length,
        });

        console.log('\n' + '='.repeat(60));
        console.log('报告生成完成!');
        console.log(`报告文件: ${htmlOutputPath}`);
        console.log('='.repeat(60));
      } catch (error) {
        logger.error('报告生成出错', {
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
