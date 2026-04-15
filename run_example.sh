#!/bin/bash

# 输血-检验时间序矛盾检测引擎示例运行脚本

set -e

echo "========================================"
echo "输血-检验时间序矛盾检测引擎 - 示例运行"
echo "========================================"
echo ""

# 获取脚本所在目录
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# 清理旧的输出目录
echo "[清理] 删除旧的输出目录..."
rm -rf output/
rm -rf data/output/

# 确保dist目录存在（已编译）
if [ ! -d "dist" ]; then
    echo "[编译] TypeScript 代码..."
    npm run build
fi

# 创建输出目录
mkdir -p output

echo ""
echo "[检测] 开始时间序矛盾检测..."
echo ""

# 运行检测（HTML报告默认生成，无需 --html 标志）
node dist/index.js detect \
    -d ./data \
    -o ./output \
    --format csv,json

echo ""
echo "========================================"
echo "检测完成！"
echo "========================================"
echo ""
echo "输出文件:"
echo "  - HTML报告: output/html/index.html"
echo "  - CSV告警:  output/alerts/alerts_*.csv"
echo "  - JSON告警: output/alerts/alerts_*.json"
echo "  - 检测结果: output/detection_result.json"
echo ""

# 验证输出文件是否存在
if [ -f "output/html/index.html" ]; then
    echo "[验证] HTML报告已生成 ✓"
else
    echo "[验证] HTML报告未生成 ✗"
    exit 1
fi

# 检查CSV告警文件（文件名包含时间戳）
CSV_FILE=$(ls output/alerts/alerts_*.csv 2>/dev/null | head -1)
if [ -n "$CSV_FILE" ]; then
    echo "[验证] CSV告警文件已生成 ✓ ($CSV_FILE)"
else
    echo "[验证] CSV告警文件未生成 ✗"
    exit 1
fi

# 统计告警数量
if [ -f "output/detection_result.json" ]; then
    # 统计JSON中的告警级别
    CRITICAL_COUNT=$(grep -o '"level":"critical"' output/detection_result.json | wc -l)
    WARNING_COUNT=$(grep -o '"level":"warning"' output/detection_result.json | wc -l)
    TOTAL_ALERTS=$((CRITICAL_COUNT + WARNING_COUNT))

    echo ""
    echo "[统计] 告警数量:"
    echo "       - Critical: $CRITICAL_COUNT"
    echo "       - Warning: $WARNING_COUNT"
    echo "       - 总计: $TOTAL_ALERTS"

    # 验证CSV告警数量（减去表头行）
    if [ -n "$CSV_FILE" ]; then
        CSV_DATA_LINES=$(($(wc -l < "$CSV_FILE") - 1))
        echo "       - CSV数据行: $CSV_DATA_LINES"

        echo ""
        echo "[比对] CSV行数与JSON告警总数..."
        if [ "$CSV_DATA_LINES" = "$TOTAL_ALERTS" ]; then
            echo "[通过] CSV行数与JSON告警总数一致: $TOTAL_ALERTS"
        else
            echo "[注意] CSV行数($CSV_DATA_LINES)与JSON告警总数($TOTAL_ALERTS)可能存在差异"
        fi
    fi
fi

echo ""
echo "========================================"
echo "示例运行完成！"
echo "========================================"