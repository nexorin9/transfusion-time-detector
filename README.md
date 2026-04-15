# 输血-检验时间序矛盾检测引擎

将输血事件时间轴与检验结果时间点对齐，检测时间序矛盾（检验采样在输血前、反应时间倒置等），输出 HTML 告警卡和 CSV 明细，辅助输血科/医务科主动核查。

## 功能特性

- **多格式数据加载**：支持 CSV、JSON、Excel 格式的输血记录、检验结果、护理记录导入
- **时间轴建模**：将不同来源的事件统一建模为时间轴事件，支持多种日期时间格式
- **矛盾检测规则引擎**：包含 6 条核心检测规则，覆盖常见时间序矛盾场景
- **HTML 可视化报告**：输出可读性高的告警摘要、统计概览和时间线图
- **CLI 交互工具**：支持数据导入、规则配置、报告生成全流程
- **数据验证**：输入数据质量评估，检测前先做数据质量检查

## 技术栈

- Node.js / TypeScript
- CSV 解析：csv-parse
- Excel 解析：xlsx
- CLI 框架：commander
- 日志：winston
- 测试：Jest

## 项目结构

```
transfusion-time-detector/
├── src/                    # 源代码
│   ├── loaders/           # 数据加载器
│   ├── timeline/           # 时间轴建模
│   ├── rules/             # 矛盾检测规则引擎
│   ├── config/            # 配置管理
│   ├── reports/           # HTML 报告生成器
│   ├── exports/           # CSV/JSON 导出
│   ├── cli/               # 命令行工具
│   ├── logging/           # 日志模块
│   ├── preprocess/        # 数据预处理
│   ├── core/              # 核心告警处理
│   ├── visualization/      # SVG 可视化
│   └── validation/         # 数据验证
├── data/                  # 示例数据
├── README.md
└── package.json
```

## 使用方法

### 安装

```bash
npm install
```

### 编译

```bash
npx tsc
```

### 快速开始（Step-by-Step）

**Step 1: 安装依赖**

```bash
cd transfusion-time-detector
npm install
```

**Step 2: 编译 TypeScript**

```bash
npx tsc
```

**Step 3: 准备数据**

将您的输血记录、检验结果、护理记录放入 `./data/` 目录（也可使用内置合成数据演示）：

```bash
# 使用内置合成数据（已含各类矛盾示例）
ls data/synthetic/
# 输出：
# synthetic_transfusion_records.csv  synthetic_lab_results.csv  synthetic_nursing_records.csv
```

**Step 4: 运行检测**

```bash
node dist/index.js detect --data ./data/synthetic
```

**Step 5: 查看报告**

检测完成后，在 `output/` 目录生成以下文件：

```
output/
├── alerts.html    # HTML 告警报告（主报告，用浏览器打开）
├── alerts.csv     # CSV 告警明细（可导入 Excel 分析）
└── alerts.json    # JSON 格式告警数据（供其他系统集成）
```

**报告预览（ASCII 示意图）：**

```
┌──────────────────────────────────────────────────────────────────┐
│           输血-检验时间序矛盾检测报告                              │
├──────────────────────────────────────────────────────────────────┤
│  检测时间: 2024-02-01 14:30:00                                    │
│  数据范围: 2024-02-01 ~ 2024-02-07                                 │
├──────────────────────────────────────────────────────────────────┤
│  📊 统计概览                                                       │
│  ─────────────────────────────────────────────────────────────   │
│  总输血记录:    50 条    总检验记录:    120 条                     │
│  ─────────────────────────────────────────────────────────────   │
│  ⚠️ Critical 告警:  5 条    ⚡ Warning 告警:  8 条                 │
├──────────────────────────────────────────────────────────────────┤
│  🔴 Critical 告警明细                                              │
│  ─────────────────────────────────────────────────────────────   │
│  患者ID    │ 输血ID    │ 矛盾类型              │ 涉及时间          │
│  ─────────────────────────────────────────────────────────────   │
│  S010     │ SN010    │ 检验采样在输血前       │ 输血10:00 检验08:00│
│  S023     │ SN023    │ 事件时间轴重叠         │ 重叠47分钟         │
│  ...                                                              │
└──────────────────────────────────────────────────────────────────┘
```

**终端输出示例：**

```
$ node dist/index.js detect --data ./data/synthetic

[INFO] 开始加载数据...
[INFO] 加载输血记录: 50 条
[INFO] 加载检验记录: 120 条
[INFO] 加载护理记录: 45 条
[INFO] 数据验证完成，有效记录: 215 条
[INFO] 开始矛盾检测...
[INFO] 检测完成，发现 5 条 Critical 告警，8 条 Warning 告警
[INFO] 报告已生成: output/alerts.html
[INFO] CSV 明细已导出: output/alerts.csv
```

**查看 HTML 报告：**

```bash
# macOS
open output/alerts.html

# Windows
start output/alerts.html

# Linux
xdg-open output/alerts.html
```

### 运行检测

```bash
# 基本用法
node dist/index.js detect --data ./data

# 指定输出目录
node dist/index.js detect --data ./data --output ./output

# 查看帮助
node dist/index.js --help
```

### 生成报告

```bash
node dist/index.js report --input ./output/alerts.json
```

## 输入数据格式

### 输血记录 (transfusion_records.csv)

| 字段 | 说明 |
|------|------|
| patient_id | 患者ID |
| transfusion_id | 输血记录ID |
| start_time | 开始时间 |
| end_time | 结束时间 |
| blood_product | 血制品类型 |
| volume_ml | 输血量(ml) |
| reaction_recorded | 是否有反应记录 |
| reaction_time | 反应时间 |
| reaction_type | 反应类型 |

### 检验结果 (lab_results.csv)

| 字段 | 说明 |
|------|------|
| patient_id | 患者ID |
| specimen_id | 标本ID |
| test_item | 检验项目 |
| specimen_time | 采样时间 |
| result_time | 结果时间 |
| result_value | 结果值 |
| result_unit | 结果单位 |
| abnormal_flag | 异常标志 |

### 护理记录 (nursing_records.csv)

| 字段 | 说明 |
|------|------|
| patient_id | 患者ID |
| record_id | 记录ID |
| event_type | 事件类型 |
| event_time | 事件时间 |
| description | 描述 |

## 检测规则

1. **检验采样时间 < 输血开始时间**（Critical）- 时间倒置
2. **输血反应时间 < 输血开始时间**（Critical）- 因果倒置
3. **输血结束 + 时间窗 > 检验采样时间**（Warning）- 采样时间窗过短
4. **严重异常但无输血反应记录**（Warning）- 疑似漏报
5. **输血事件时间轴重叠**（Critical）- 事件重叠
6. **输血结束至检验采样时间超过合理上限**（Warning）

## 配置

配置文件位于 `data/sample_config.json`，可调整以下参数：

### 时间窗口参数

| 参数 | 说明 | 默认值 |
|------|------|--------|
| `specimen_window_minutes` | 输血结束后最短采样间隔（分钟） | 30 |
| `max_specimen_interval_hours` | 输血结束至检验采样最长时间（小时） | 72 |
| `overlap_tolerance_minutes` | 输血事件重叠容差（分钟） | 5 |

### 告警阈值

| 参数 | 说明 | 默认值 |
|------|------|--------|
| `critical_threshold` | Critical 级别告警阈值 | 1 |
| `warning_threshold` | Warning 级别告警阈值 | 1 |

### 规则启用

可按需启用/禁用各条检测规则：

```json
{
  "rules_enabled": {
    "specimen_before_transfusion": true,
    "reaction_before_start": true,
    "specimen_window_too_short": true,
    "severe_abnormal_no_reaction": true,
    "event_overlap": true,
    "specimen_interval_exceeds_limit": true
  }
}
```

### 自定义规则

支持用户添加自定义检测规则，通过表达式配置。

#### 自定义规则文件格式

在 `data/custom_rules.json` 中定义：

```json
{
  "rules": [
    {
      "id": "high_volume_transfusion",
      "name": "大剂量输血告警",
      "description": "单次输血量超过500ml时触发告警",
      "level": "warning",
      "expression": "volume_ml > 500",
      "enabled": true
    }
  ]
}
```

#### 字段说明

| 字段 | 说明 | 必填 |
|------|------|------|
| id | 规则唯一标识 | 是 |
| name | 规则名称 | 是 |
| description | 规则描述 | 是 |
| level | 告警级别 (critical/warning/info) | 是 |
| expression | 表达式，支持 > < >= <= == != && \|\| | 是 |
| enabled | 是否启用 | 否 (默认true) |

#### 支持的字段

在表达式中可使用输血记录和检验记录的任意字段：

**输血记录字段**：patient_id, transfusion_id, start_time, end_time, blood_product, volume_ml, reaction_recorded, reaction_time, reaction_type

**检验记录字段**：patient_id, specimen_id, test_item, specimen_time, result_time, result_value, result_unit, abnormal_flag

#### 表达式示例

```
volume_ml > 500                    # 输血量大于500ml
volume_ml < 100                   # 输血量小于100ml
abnormal_flag == "H"              # 异常标志等于H
blood_product == "红细胞悬液"     # 血制品类型匹配
```

#### CLI 管理自定义规则

```bash
# 查看自定义规则
node dist/index.js config custom-rules view -c ./data/custom_rules.json

# 添加自定义规则
node dist/index.js config custom-rules add \
  -c ./data/custom_rules.json \
  -i high_volume \
  -n "大剂量输血告警" \
  -d "单次输血量超过500ml" \
  -l warning \
  -e "volume_ml > 500"

# 删除自定义规则
node dist/index.js config custom-rules remove -c ./data/custom_rules.json -i high_volume

# 启用/禁用规则
node dist/index.js config custom-rules toggle -c ./data/custom_rules.json -i high_volume
```

#### 在检测中使用自定义规则

```bash
# 指定自定义规则文件
node dist/index.js detect -d ./data --custom-rules ./data/custom_rules.json

# 查看帮助
node dist/index.js detect --help
```

### .env 环境变量

复制 `.env.example` 为 `.env`，可配置：

| 变量 | 说明 | 默认值 |
|------|------|--------|
| `DATA_DIR` | 数据文件目录 | `./data` |
| `OUTPUT_DIR` | 输出目录 | `./output` |
| `LOG_LEVEL` | 日志级别 | `info` |
| `STRICT_MODE` | 严格模式（数据问题强制阻断） | `false` |

详细的配置说明请参阅 [CONFIG.md](CONFIG.md)。

## 输出

- `alerts.html` - HTML 告警报告
- `alerts.csv` - CSV 告警明细
- `alerts.json` - JSON 告警数据

## 常见问题 FAQ

### Q1: 数据文件格式有什么要求？

支持以下格式：
- **CSV**: UTF-8 编码，逗号分隔，首行为表头
- **JSON**: 标准 JSON 数组格式
- **Excel**: `.xlsx` 或 `.xls` 文件

### Q2: 时间字段支持哪些格式？

支持以下时间格式：
- ISO8601: `2024-01-15T10:30:00`
- 标准格式: `2024-01-15 10:30:00`
- 斜杠分隔: `2024/01/15 10:30:00`
- Unix 时间戳（毫秒）: `1705315800000`

### Q3: 如何处理数据格式不匹配的问题？

使用 `field_mapper` 配置自定义字段映射：

```bash
node dist/index.js detect --data ./data --field-map ./my_field_mapping.json
```

### Q4: 告警级别如何区分？

- **Critical（严重）**: 必须立即核查，如时间倒置、事件重叠
- **Warning（警告）**: 需关注，如采样时间窗异常、疑似漏报

### Q5: 如何导出报告？

```bash
# 生成 HTML 报告
node dist/index.js report --input ./output/alerts.json

# 导出 CSV 明细
node dist/index.js report --input ./output/alerts.json --format csv

# 导出 Excel
node dist/index.js report --input ./output/alerts.json --format excel
```

### Q6: 批量处理多个数据目录？

```bash
node dist/index.js detect --batch --directory ./data_dirs
```

### Q7: 启用严格模式（数据问题强制阻断）？

```bash
node dist/index.js detect --data ./data --strict
```

### Q8: 如何查看详细日志？

```bash
LOG_LEVEL=debug node dist/index.js detect --data ./data
```

## 故障排除

### 常见错误及解决方案

#### 错误1: `Error: ENOENT: no such file or directory`

**症状：**
```
[ERROR] 数据文件不存在: ./data/transfusion_records.csv
```

**原因：** 指定的数据目录中缺少必要的数据文件。

**解决方案：**
- 确认数据文件路径正确
- 检查文件名拼写（区分大小写）
- 确保 CSV 文件存在且有读取权限

```bash
# 检查数据目录内容
ls -la ./data/

# 使用内置合成数据测试
node dist/index.js detect --data ./data/synthetic
```

---

#### 错误2: `Error: Failed to parse CSV`

**症状：**
```
[ERROR] CSV 解析失败: Invalid or unexpected token
```

**原因：** CSV 文件格式不正确，常见原因：
- 编码不是 UTF-8
- 逗号在字段值内部但未用引号包裹
- 列数不一致

**解决方案：**
- 将文件转换为 UTF-8 编码（使用记事本/VS Code 另存为）
- 检查 CSV 文件每行列数是否一致
- 确认字段中没有未转义的特殊字符

```bash
# 验证 CSV 文件格式（查看前5行）
head -5 ./data/transfusion_records.csv
```

---

#### 错误3: `Error: Invalid date format`

**症状：**
```
[ERROR] 时间解析失败: 2024/13/45 10:99:00
```

**原因：** 时间字段值不在合理范围内。

**解决方案：**
- 检查时间格式是否受支持（ISO8601、yyyy-MM-dd HH:mm:ss、yyyy/MM/dd HH:mm:ss、Unix timestamp）
- 确认日期和时间数值合理（如月份1-12，小时0-23）

---

#### 错误4: `Error: Missing required field`

**症状：**
```
[ERROR] 输血记录缺少必填字段: patient_id
```

**原因：** 数据文件中缺少必填字段。

**解决方案：**
- 确认 CSV 表头包含所有必填字段
- 输血记录必填字段：patient_id, transfusion_id, start_time, end_time
- 检验结果必填字段：patient_id, specimen_id, test_item, specimen_time
- 可使用 `field_mapper` 配置字段映射

```bash
# 指定字段映射文件
node dist/index.js detect --data ./data --field-map ./my_field_mapping.json
```

---

#### 错误5: `ts-node: command not found`

**症状：**
```
bash: ts-node: command not found
```

**原因：** 直接运行 TypeScript 源文件但未安装 ts-node。

**解决方案：**
- 先编译再运行：`npx tsc && node dist/index.js`
- 或全局安装 ts-node：`npm install -g ts-node`

---

#### 错误6: 报告生成为空或无告警

**症状：**
检测成功但 HTML 报告无内容，或告警数量为 0。

**原因：**
- 数据中确实没有矛盾（正常情况）
- 时间字段格式不一致导致匹配失败
- 规则被禁用

**解决方案：**
- 使用内置合成数据验证系统正常工作：
  ```bash
  node dist/index.js detect --data ./data/synthetic
  ```
- 检查配置文件中规则是否启用（`data/sample_config.json`）
- 确认数据时间格式正确（尝试 `LOG_LEVEL=debug` 查看详细日志）

---

#### 错误7: Docker 容器内找不到数据文件

**症状：**
```
[ERROR] Data directory not found: /app/data
```

**原因：** 数据目录未正确挂载到容器。

**解决方案：**
```bash
# 使用绝对路径挂载数据目录
docker run -v /absolute/path/to/your/data:/app/data:ro transfusion-time-detector detect --data /app/data

# 检查容器内数据目录
docker-compose run --rm transfusion-detector ls -la /app/data
```

---

#### 错误8: 编译失败 TypeScript errors

**症状：**
```
error TS2307: Cannot find module 'csv-parse'
```

**原因：** 依赖未正确安装。

**解决方案：**
```bash
# 清理并重新安装依赖
rm -rf node_modules package-lock.json
npm install

# 重新编译
npx tsc
```

---

#### 性能问题

**处理大数据文件（>10000条）较慢？**

使用 `--fast` 模式优化性能：
```bash
node dist/index.js detect --data ./data --fast
```

#### Mock LLM 调嘱建议

启用 Mock LLM 调嘱建议功能，为 Critical 告警生成建议文本草稿：

```bash
node dist/index.js detect --data ./data --enable-llm
```

> **注意**：此为 Mock LLM 实现，不涉及真实 AI API 调用。建议文本基于预设规则生成，仅供参考，实际临床决策请遵循规范流程。

或启用流式处理减少内存占用：
```bash
NODE_OPTIONS="--max-old-space-size=4096" node dist/index.js detect --data ./data
```

---

#### 获得帮助

```bash
# 查看所有可用命令
node dist/index.js --help

# 查看检测命令帮助
node dist/index.js detect --help

# 查看报告命令帮助
node dist/index.js report --help

# 查看配置命令帮助
node dist/index.js config --help
```

## Docker 部署

### 构建镜像

```bash
docker build -t transfusion-time-detector .
```

### 使用 docker-compose 运行检测

```bash
# 启动检测服务（使用 data/ 目录中的数据）
docker-compose up transfusion-detector

# 带 Web 报告服务一起启动
docker-compose --profile web up
```

### 常用命令

```bash
# 查看告警报告（检测完成后）
docker-compose up report-server
# 访问 http://localhost:8080 查看报告

# 指定自定义数据目录
docker-compose run --rm -v /path/to/my/data:/app/data:ro transfusion-detector detect --data /app/data

# 清理容器和卷
docker-compose down -v
```

### 环境变量

| 变量 | 说明 | 默认值 |
|------|------|--------|
| `DATA_DIR` | 容器内数据目录 | `/app/data` |
| `OUTPUT_DIR` | 容器内输出目录 | `/app/output` |
| `LOG_LEVEL` | 日志级别 | `info` |

### 注意事项

- 数据文件通过 volumes 挂载到容器，建议使用绝对路径
- 输出文件写入 named volume `transfusion-output`，可用 `docker volume inspect transfusion-time-detector_transfusion-output` 查看实际存储位置
- 如需自定义配置，挂载 `data/sample_config.json` 到容器内对应路径

## License

MIT

---

## 支持作者

如果您觉得这个项目对您有帮助，欢迎打赏支持！
Wechat:gdgdmp
![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| 币种 | 地址 |
|------|------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
