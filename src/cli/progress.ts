/**
 * 进度条模块
 * 在 CLI 处理大文件时显示进度条，提升用户体验
 */

import ProgressBar from 'progress';

/**
 * 进度条管理器
 * 用于在数据加载、规则检测、报告生成三阶段显示进度
 */
export class ProgressManager {
  private bar: ProgressBar | null = null;
  private stageName: string = '';
  private startTime: number = 0;

  /**
   * 开始一个新阶段
   * @param name 阶段名称
   * @param total 总步数（如果为 0 则使用 indeterminate 模式）
   */
  start(name: string, total: number = 0): void {
    this.stageName = name;
    this.startTime = Date.now();

    if (this.bar) {
      this.bar.terminate();
    }

    if (total === 0) {
      // Indeterminate mode
      this.bar = new ProgressBar(`  ${name} [:bar] :percent :etas`, {
        total: 100,
        width: 40,
        incomplete: ' ',
      });
      this.tick(0);
    } else {
      this.bar = new ProgressBar(`  ${name} [:bar] :percent (:current/:total) :etas`, {
        total,
        width: 40,
        incomplete: ' ',
      });
    }
  }

  /**
   * 更新进度
   * @param current 当前进度
   * @param total 总进度（可选，用于阶段切换）
   */
  tick(current: number, total?: number): void {
    if (this.bar) {
      if (total !== undefined) {
        this.bar.total = total;
      }
      this.bar.tick(current);
    }
  }

  /**
   * 完成当前阶段
   */
  complete(): void {
    if (this.bar) {
      this.bar.terminate();
      this.bar = null;
    }
    const elapsed = Date.now() - this.startTime;
    console.log(`  ${this.stageName} 完成 (${elapsed}ms)`);
  }

  /**
   * 输出耗时统计
   */
  static printTotalTime(label: string, startTime: number): void {
    const totalTime = Date.now() - startTime;
    console.log(`\n总耗时: ${totalTime}ms (${(totalTime / 1000).toFixed(2)}s)`);
  }
}

/**
 * 为数据加载创建进度追踪器
 */
export function createDataLoadTracker(
  onProgress?: (loaded: number, total: number, fileName: string) => void
): {
  start: (totalFiles: number) => void;
  update: (fileName: string, recordCount: number) => void;
  complete: () => void;
} {
  let bar: ProgressBar | null = null;
  let loaded = 0;

  return {
    start: (totalFiles: number) => {
      bar = new ProgressBar('  加载数据文件 [:bar] :percent (:current/:total)', {
        total: totalFiles,
        width: 40,
        incomplete: ' ',
      });
      loaded = 0;
    },
    update: (fileName: string, recordCount: number) => {
      loaded++;
      if (bar) {
        bar.tick(1);
      }
    },
    complete: () => {
      if (bar) {
        bar.terminate();
        bar = null;
      }
    },
  };
}

/**
 * 为规则检测创建进度追踪器
 */
export function createRuleDetectionTracker(
  totalTransfusions: number,
  totalLabs: number
): ProgressBar | null {
  // Rule detection progress based on O(n*m) complexity
  const totalComparisons = totalTransfusions * totalLabs;

  return new ProgressBar('  执行矛盾检测 [:bar] :percent (:current comparisons) :etas', {
    total: totalComparisons > 0 ? totalComparisons : 100,
    width: 40,
    incomplete: ' ',
  });
}

/**
 * 为报告导出创建进度追踪器
 */
export function createExportTracker(
  totalAlerts: number
): ProgressBar | null {
  if (totalAlerts === 0) {
    console.log('  无告警需要导出');
    return null;
  }

  return new ProgressBar('  导出告警 [:bar] :percent (:current/:total)', {
    total: totalAlerts,
    width: 40,
    incomplete: ' ',
  });
}
