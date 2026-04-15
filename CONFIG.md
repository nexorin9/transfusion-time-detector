# 配置详解

本文档详细说明输血-检验时间序矛盾检测引擎的所有配置项，包括环境变量、JSON 配置文件和自定义规则的配置方法。

## 目录

- [环境变量配置](#环境变量配置)
- [JSON 配置文件](#json-配置文件)
- [自定义规则配置](#自定义规则配置)
- [配置优先级](#配置优先级)

---

## 环境变量配置

环境变量通过 `.env` 文件设置。复制 `.env.example` 为 `.env` 后进行配置。

### 数据配置

| 变量名 | 说明 | 类型 | 默认值 |
|--------|------|------|--------|
| `DATA_DIR` | 数据文件所在目录 | string | `./data` |
| `TRANSFUSION_RECORDS_FILENAME` | 输血记录文件名（相对于 DATA_DIR） | string | `transfusion_records.csv` |
| `LAB_RESULTS_FILENAME` | 检验结果文件名（相对于 DATA_DIR） | string | `lab_results.csv` |
| `NURSING_RECORDS_PATH` | 护理记录完整路径（可选） | string | - |

### 输出配置

| 变量名 | 说明 | 类型 | 默认值 |
|--------|------|------|--------|
| `OUTPUT_DIR` | 报告输出目录 | string | `./output` |
| `HTML_REPORT_DIR` | HTML 报告子目录（相对于 OUTPUT_DIR） | string | `./output/html` |
| `CSV_ALERT_DIR` | CSV 告警明细子目录 | string | `./output/csv` |
| `JSON_ALERT_DIR` | JSON 告警明细子目录 | string | `./output/json` |
| `SVG_TIMELINE_DIR` | SVG 时间线子目录 | string | `./output/svg` |

### 日志配置

| 变量名 | 说明 | 类型 | 默认值 | 取值范围 |
|--------|------|------|--------|----------|
| `LOG_LEVEL` | 日志级别 | string | `info` | `error`, `warn`, `info`, `debug` |
| `LOG_DIR` | 日志文件目录 | string | `./logs` | - |
| `LOG_CONSOLE` | 是否输出到控制台 | boolean | `true` | `true`, `false` |
| `LOG_FILE` | 是否输出到文件 | boolean | `true` | `true`, `false` |
| `LOG_FILE_PATTERN` | 日志文件名模式 | string | `transfusion-detector-{date}.log` | `{date}` 会替换为日期 |
| `LOG_RETENTION_DAYS` | 日志保留天数 | number | `30` | >= 1 |

### 规则配置（时间窗口）

**单位：毫秒**

| 变量名 | 说明 | 类型 | 默认值 | 取值范围 |
|--------|------|------|--------|----------|
| `MIN_SPECIMEN_WINDOW_MS` | 最短采样时间窗：输血结束后至少多久才能采样 | number | `1800000` (30分钟) | >= 0 |
| `MAX_SPECIMEN_WINDOW_MS` | 最长采样时间窗：输血结束后多久内必须采样 | number | `86400000` (24小时) | > 0 |
| `REACTION_TOLERANCE_MS` | 输血反应记录容差：反应时间比输血开始早的容差 | number | `300000` (5分钟) | >= 0 |

**配置示例：**

```bash
# 最短采样间隔改为 1 小时
MIN_SPECIMEN_WINDOW_MS=3600000

# 最长采样间隔改为 48 小时
MAX_SPECIMEN_WINDOW_MS=172800000
```

### 规则启用配置

| 变量名 | 说明 | 类型 | 默认值 | 对应规则 |
|--------|------|------|--------|----------|
| `ENABLE_RULE_SPECIMEN_BEFORE_TRANSFUSION` | 检验采样在输血前 | boolean | `true` | 规则1 |
| `ENABLE_RULE_REACTION_TIME_REVERSED` | 输血反应时间倒置 | boolean | `true` | 规则2 |
| `ENABLE_RULE_SPECIMEN_TIME_WINDOW_TOO_SHORT` | 采样时间窗过短 | boolean | `true` | 规则3 |
| `ENABLE_RULE_SEVERE_ABNORMAL_NO_REACTION` | 严重异常但无反应记录 | boolean | `true` | 规则4 |
| `ENABLE_RULE_TRANSFUSION_OVERLAP` | 输血事件重叠 | boolean | `true` | 规则5 |
| `ENABLE_RULE_SPECIMEN_TIME_EXCEEDS_LIMIT` | 采样时间超过上限 | boolean | `true` | 规则6 |

**禁用特定规则的示例：**

```bash
# 禁用规则4（严重异常但无反应记录）
ENABLE_RULE_SEVERE_ABNORMAL_NO_REACTION=false
```

### 严重异常配置

| 变量名 | 说明 | 类型 | 默认值 |
|--------|------|------|--------|
| `SEVERE_ABNORMAL_FLAGS` | 严重异常标志列表（逗号分隔） | string | `H,L,HH,LL,CRITICAL,PANIC` |

**配置示例：**

```bash
# 自定义严重异常标志
SEVERE_ABNORMAL_FLAGS=H,HH,CRITICAL,PANIC,panic
```

### 告警阈值配置

| 变量名 | 说明 | 类型 | 默认值 | 取值范围 |
|--------|------|------|--------|----------|
| `CRITICAL_COUNT_THRESHOLD` | Critical 告警数量阈值（超过时输出警告） | number | `10` | >= 0 |
| `WARNING_COUNT_THRESHOLD` | Warning 告警数量阈值（超过时输出警告） | number | `50` | >= 0 |

### 运行模式配置

| 变量名 | 说明 | 类型 | 默认值 | 取值范围 |
|--------|------|------|--------|----------|
| `STRICT_MODE` | 严格模式：数据问题强制阻断 | boolean | `false` | `true`, `false` |
| `ENABLE_LLM` | 启用 LLM 调嘱建议（mock 实现） | boolean | `false` | `true`, `false` |
| `INTERACTIVE_MODE` | 交互式报告浏览模式 | boolean | `false` | `true`, `false` |
| `BATCH_MODE` | 批量处理模式 | boolean | `false` | `true`, `false` |

### 高级配置

| 变量名 | 说明 | 类型 | 默认值 |
|--------|------|------|--------|
| `CONFIG_PATH` | JSON 配置文件路径（优先级高于默认配置） | string | - |
| `CUSTOM_RULES_PATH` | 自定义规则配置文件路径 | string | - |

---

## JSON 配置文件

JSON 配置文件用于更复杂的配置场景，通过 `CONFIG_PATH` 环境变量指定。

### 完整配置结构

```json
{
  "dataSource": {
    "transfusionRecordsPath": "./data/transfusion_records.csv",
    "labResultsPath": "./data/lab_results.csv",
    "nursingRecordsPath": "./data/nursing_records.csv",
    "supportedFormats": ["csv", "json", "xlsx"]
  },
  "output": {
    "htmlReportDir": "./output/html",
    "csvAlertDir": "./output/csv",
    "jsonAlertDir": "./output/json",
    "svgTimelineDir": "./output/svg",
    "generateSummary": true,
    "generateAlertDetails": true
  },
  "logging": {
    "level": "info",
    "logDir": "./logs",
    "consoleEnabled": true,
    "fileEnabled": true,
    "filePattern": "transfusion-detector-{date}.log",
    "retentionDays": 30
  },
  "rules": {
    "timeWindows": {
      "minSpecimenWindowMs": 1800000,
      "maxSpecimenWindowMs": 86400000,
      "reactionToleranceMs": 300000
    },
    "rulesEnabled": {
      "specimenBeforeTransfusion": true,
      "reactionTimeReversed": true,
      "specimenTimeWindowTooShort": true,
      "severeAbnormalNoReaction": true,
      "transfusionOverlap": true,
      "specimenTimeExceedsLimit": true
    },
    "severeAbnormal": {
      "flags": ["H", "L", "HH", "LL", "CRITICAL", "PANIC"],
      "caseSensitive": false
    }
  },
  "alertLevelThresholds": {
    "criticalCountThreshold": 10,
    "warningCountThreshold": 50
  }
}
```

### 配置项详细说明

#### dataSource（数据源配置）

| 字段 | 说明 | 类型 | 必填 |
|------|------|------|------|
| `transfusionRecordsPath` | 输血记录文件路径 | string | 是 |
| `labResultsPath` | 检验结果文件路径 | string | 是 |
| `nursingRecordsPath` | 护理记录文件路径（可选） | string | 否 |
| `supportedFormats` | 支持的文件格式 | string[] | 是 |

#### output（输出配置）

| 字段 | 说明 | 类型 | 默认值 |
|------|------|------|--------|
| `htmlReportDir` | HTML 报告输出目录 | string | `./output/html` |
| `csvAlertDir` | CSV 告警明细输出目录 | string | `./output/csv` |
| `jsonAlertDir` | JSON 告警明细输出目录 | string | `./output/json` |
| `svgTimelineDir` | SVG 时间线输出目录 | string | `./output/svg` |
| `generateSummary` | 是否生成汇总报告 | boolean | `true` |
| `generateAlertDetails` | 是否生成详细告警页 | boolean | `true` |

#### logging（日志配置）

| 字段 | 说明 | 类型 | 默认值 | 取值范围 |
|------|------|------|--------|----------|
| `level` | 日志级别 | string | `info` | `error`, `warn`, `info`, `debug` |
| `logDir` | 日志输出目录 | string | `./logs` | - |
| `consoleEnabled` | 是否输出到控制台 | boolean | `true` | - |
| `fileEnabled` | 是否输出到文件 | boolean | `true` | - |
| `filePattern` | 日志文件名模式 | string | `transfusion-detector-{date}.log` | - |
| `retentionDays` | 日志保留天数 | number | `30` | >= 1 |

#### rules.timeWindows（时间窗配置）

| 字段 | 说明 | 类型 | 默认值 | 说明 |
|------|------|------|--------|------|
| `minSpecimenWindowMs` | 最短采样时间窗 | number | 1800000 | 30分钟，输血结束后至少多久才能采样 |
| `maxSpecimenWindowMs` | 最长采样时间窗 | number | 86400000 | 24小时，输血结束后多久内必须采样 |
| `reactionToleranceMs` | 输血反应容差时间 | number | 300000 | 5分钟，反应时间比输血开始早的容差 |

#### rules.rulesEnabled（规则启用配置）

| 字段 | 说明 | 类型 | 默认值 | 对应规则 |
|------|------|------|--------|----------|
| `specimenBeforeTransfusion` | 检验采样在输血前 | boolean | `true` | 规则1：时间倒置（Critical） |
| `reactionTimeReversed` | 输血反应时间倒置 | boolean | `true` | 规则2：因果倒置（Critical） |
| `specimenTimeWindowTooShort` | 采样时间窗过短 | boolean | `true` | 规则3：时间窗不足（Warning） |
| `severeAbnormalNoReaction` | 严重异常但无反应记录 | boolean | `true` | 规则4：疑似漏报（Warning） |
| `transfusionOverlap` | 输血事件重叠 | boolean | `true` | 规则5：事件重叠（Critical） |
| `specimenTimeExceedsLimit` | 采样时间超过上限 | boolean | `true` | 规则6：超时（Warning） |

#### rules.severeAbnormal（严重异常配置）

| 字段 | 说明 | 类型 | 默认值 |
|------|------|------|--------|
| `flags` | 严重异常标志列表 | string[] | `["H", "L", "HH", "LL", "CRITICAL", "PANIC"]` |
| `caseSensitive` | 是否区分大小写 | boolean | `false` |

#### alertLevelThresholds（告警阈值）

| 字段 | 说明 | 类型 | 默认值 | 说明 |
|------|------|------|--------|------|
| `criticalCountThreshold` | Critical 告警数量阈值 | number | 10 | 超过此数量时输出警告 |
| `warningCountThreshold` | Warning 告警数量阈值 | number | 50 | 超过此数量时输出警告 |

---

## 自定义规则配置

自定义规则允许用户添加自己的检测逻辑，通过 `CUSTOM_RULES_PATH` 环境变量指定。

### 自定义规则文件格式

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

### 字段说明

| 字段 | 说明 | 类型 | 必填 | 取值范围 |
|------|------|------|------|----------|
| `id` | 规则唯一标识 | string | 是 | - |
| `name` | 规则名称 | string | 是 | - |
| `description` | 规则描述 | string | 是 | - |
| `level` | 告警级别 | string | 是 | `critical`, `warning`, `info` |
| `expression` | 表达式 | string | 是 | 见表达式语法 |
| `enabled` | 是否启用 | boolean | 否 | 默认 `true` |

### 表达式语法

支持以下比较运算符：
- `>` 大于
- `<` 小于
- `>=` 大于等于
- `<=` 小于等于
- `==` 等于
- `!=` 不等于
- `&&` 逻辑与
- `||` 逻辑或

### 可用字段

**输血记录字段：**

| 字段名 | 说明 | 类型 |
|--------|------|------|
| `patient_id` | 患者ID | string |
| `transfusion_id` | 输血记录ID | string |
| `start_time` | 开始时间 | string |
| `end_time` | 结束时间 | string |
| `blood_product` | 血制品类型 | string |
| `volume_ml` | 输血量(ml) | number |
| `reaction_recorded` | 是否有反应记录 | boolean |
| `reaction_time` | 反应时间 | string |
| `reaction_type` | 反应类型 | string |

**检验记录字段：**

| 字段名 | 说明 | 类型 |
|--------|------|------|
| `patient_id` | 患者ID | string |
| `specimen_id` | 标本ID | string |
| `test_item` | 检验项目 | string |
| `specimen_time` | 采样时间 | string |
| `result_time` | 结果时间 | string |
| `result_value` | 结果值 | string |
| `result_unit` | 结果单位 | string |
| `abnormal_flag` | 异常标志 | string |

### 表达式示例

```json
{
  "rules": [
    {
      "id": "high_volume",
      "name": "大剂量输血告警",
      "description": "单次输血量超过500ml",
      "level": "warning",
      "expression": "volume_ml > 500",
      "enabled": true
    },
    {
      "id": "low_volume",
      "name": "小剂量输血告警",
      "description": "单次输血量低于100ml",
      "level": "info",
      "expression": "volume_ml < 100",
      "enabled": true
    },
    {
      "id": "high_hemoglobin",
      "name": "血红蛋白异常偏高",
      "description": "血红蛋白结果异常高",
      "level": "warning",
      "expression": "test_item == 'Hb' && result_value > 180",
      "enabled": true
    },
    {
      "id": "combined_rule",
      "name": "大剂量+异常标志",
      "description": "大剂量输血且有异常标志",
      "level": "critical",
      "expression": "volume_ml > 400 && abnormal_flag != ''",
      "enabled": true
    }
  ]
}
```

---

## 配置优先级

配置项的优先级（从高到低）：

1. **命令行参数**（最高）
2. **环境变量**（`.env` 文件）
3. **JSON 配置文件**（通过 `CONFIG_PATH` 指定）
4. **默认配置**（最低）

示例：同时设置了 `DATA_DIR` 环境变量和 `dataSource.transfusionRecordsPath` JSON 配置项，环境变量的优先级更高。

---

## 配置验证

配置加载时会自动进行验证，包括：

- 时间窗配置合理性检查（最短时间窗不能大于最长时间窗）
- 日志级别有效性检查
- 阈值非负性检查
- 严重异常标志列表非空检查

验证失败时，程序会输出详细的错误信息并退出。
