# Transfusion-Lab Temporal Contradiction Detection Engine

Aligns transfusion event timelines with lab result timestamps to detect temporal contradictions (e.g., lab specimen collected before transfusion, reaction time reversal, etc.), outputting HTML alert cards and CSV details to assist the blood transfusion department/medical affairs office in proactive verification.

## Features

- **Multi-format Data Loading**: Supports importing transfusion records, lab results, and nursing records in CSV, JSON, and Excel formats
- **Timeline Modeling**: Unified timeline event modeling from different sources, supporting multiple datetime formats
- **Contradiction Detection Rule Engine**: Contains 6 core detection rules covering common temporal contradiction scenarios
- **HTML Visual Report**: Outputs highly readable alert summaries, statistical overviews, and timeline visualizations
- **CLI Interactive Tool**: Supports full workflow including data import, rule configuration, and report generation
- **Data Validation**: Input data quality assessment with data quality checks before detection

## Tech Stack

- Node.js / TypeScript
- CSV Parsing: csv-parse
- Excel Parsing: xlsx
- CLI Framework: commander
- Logging: winston
- Testing: Jest

## Project Structure

```
transfusion-time-detector/
├── src/                    # Source code
│   ├── loaders/           # Data loaders
│   ├── timeline/           # Timeline modeling
│   ├── rules/             # Contradiction detection rule engine
│   ├── config/            # Configuration management
│   ├── reports/           # HTML report generator
│   ├── exports/           # CSV/JSON export
│   ├── cli/               # Command-line tool
│   ├── logging/           # Logging module
│   ├── preprocess/        # Data preprocessing
│   ├── core/              # Core alert handling
│   ├── visualization/      # SVG visualization
│   └── validation/         # Data validation
├── data/                  # Sample data
├── README.md
└── package.json
```

## Usage

### Installation

```bash
npm install
```

### Build

```bash
npx tsc
```

### Quick Start (Step-by-Step)

**Step 1: Install Dependencies**

```bash
cd transfusion-time-detector
npm install
```

**Step 2: Compile TypeScript**

```bash
npx tsc
```

**Step 3: Prepare Data**

Place your transfusion records, lab results, and nursing records into the `./data/` directory (or use built-in synthetic data for demo):

```bash
# Using built-in synthetic data (contains various contradiction examples)
ls data/synthetic/
# Output:
# synthetic_transfusion_records.csv  synthetic_lab_results.csv  synthetic_nursing_records.csv
```

**Step 4: Run Detection**

```bash
node dist/index.js detect --data ./data/synthetic
```

**Step 5: View Report**

After detection completes, the following files are generated in the `output/` directory:

```
output/
├── alerts.html    # HTML alert report (main report, open in browser)
├── alerts.csv     # CSV alert details (importable into Excel for analysis)
└── alerts.json    # JSON format alert data (for other system integration)
```

**Report Preview (ASCII diagram):**

```
┌──────────────────────────────────────────────────────────────────┐
│           Transfusion-Lab Temporal Contradiction Detection Report │
├──────────────────────────────────────────────────────────────────┤
│  Detection Time: 2024-02-01 14:30:00                              │
│  Data Range: 2024-02-01 ~ 2024-02-07                               │
├──────────────────────────────────────────────────────────────────┤
│  📊 Statistical Overview                                          │
│  ─────────────────────────────────────────────────────────────   │
│  Total Transfusion Records:    50    Total Lab Records:    120     │
│  ─────────────────────────────────────────────────────────────   │
│  ⚠️ Critical Alerts:   5    ⚡ Warning Alerts:   8                │
├──────────────────────────────────────────────────────────────────┤
│  🔴 Critical Alert Details                                         │
│  ─────────────────────────────────────────────────────────────   │
│  PatientID  │ TransfusionID │ Contradiction Type       │ Time    │
│  ─────────────────────────────────────────────────────────────   │
│  S010      │ SN010        │ Lab specimen before transfusion │ Transfusion 10:00 Lab 08:00│
│  S023      │ SN023        │ Event timeline overlap         │ 47min overlap   │
│  ...                                                              │
└──────────────────────────────────────────────────────────────────┘
```

**Terminal Output Example:**

```
$ node dist/index.js detect --data ./data/synthetic

[INFO] Starting data loading...
[INFO] Loaded transfusion records: 50
[INFO] Loaded lab records: 120
[INFO] Loaded nursing records: 45
[INFO] Data validation complete, valid records: 215
[INFO] Starting contradiction detection...
[INFO] Detection complete, found 5 Critical alerts, 8 Warning alerts
[INFO] Report generated: output/alerts.html
[INFO] CSV details exported: output/alerts.csv
```

**View HTML Report:**

```bash
# macOS
open output/alerts.html

# Windows
start output/alerts.html

# Linux
xdg-open output/alerts.html
```

### Run Detection

```bash
# Basic usage
node dist/index.js detect --data ./data

# Specify output directory
node dist/index.js detect --data ./data --output ./output

# View help
node dist/index.js --help
```

### Generate Report

```bash
node dist/index.js report --input ./output/alerts.json
```

## Input Data Format

### Transfusion Records (transfusion_records.csv)

| Field | Description |
|-------|-------------|
| patient_id | Patient ID |
| transfusion_id | Transfusion Record ID |
| start_time | Start time |
| end_time | End time |
| blood_product | Blood product type |
| volume_ml | Transfusion volume (ml) |
| reaction_recorded | Reaction recorded flag |
| reaction_time | Reaction time |
| reaction_type | Reaction type |

### Lab Results (lab_results.csv)

| Field | Description |
|-------|-------------|
| patient_id | Patient ID |
| specimen_id | Specimen ID |
| test_item | Test item |
| specimen_time | Specimen collection time |
| result_time | Result time |
| result_value | Result value |
| result_unit | Result unit |
| abnormal_flag | Abnormal flag |

### Nursing Records (nursing_records.csv)

| Field | Description |
|-------|-------------|
| patient_id | Patient ID |
| record_id | Record ID |
| event_type | Event type |
| event_time | Event time |
| description | Description |

## Detection Rules

1. **Specimen collection time < Transfusion start time** (Critical) - Temporal reversal
2. **Transfusion reaction time < Transfusion start time** (Critical) - Causality reversal
3. **Transfusion end + time window > Specimen collection time** (Warning) - Specimen time window too short
4. **Severe abnormal but no transfusion reaction recorded** (Warning) - Suspected missing report
5. **Transfusion event timeline overlap** (Critical) - Event overlap
6. **Time from transfusion end to specimen collection exceeds reasonable limit** (Warning)

## Configuration

Configuration file is located at `data/sample_config.json`, adjustable parameters:

### Time Window Parameters

| Parameter | Description | Default |
|-----------|-------------|---------|
| `specimen_window_minutes` | Minimum specimen interval after transfusion end (minutes) | 30 |
| `max_specimen_interval_hours` | Maximum time from transfusion end to specimen collection (hours) | 72 |
| `overlap_tolerance_minutes` | Transfusion event overlap tolerance (minutes) | 5 |

### Alert Thresholds

| Parameter | Description | Default |
|-----------|-------------|---------|
| `critical_threshold` | Critical level alert threshold | 1 |
| `warning_threshold` | Warning level alert threshold | 1 |

### Rule Enable/Disable

Each detection rule can be enabled/disabled as needed:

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

### Custom Rules

Supports adding custom detection rules via expression configuration.

#### Custom Rule File Format

Define in `data/custom_rules.json`:

```json
{
  "rules": [
    {
      "id": "high_volume_transfusion",
      "name": "High Volume Transfusion Alert",
      "description": "Triggers alert when single transfusion volume exceeds 500ml",
      "level": "warning",
      "expression": "volume_ml > 500",
      "enabled": true
    }
  ]
}
```

#### Field Description

| Field | Description | Required |
|-------|-------------|----------|
| id | Rule unique identifier | Yes |
| name | Rule name | Yes |
| description | Rule description | Yes |
| level | Alert level (critical/warning/info) | Yes |
| expression | Expression, supports > < >= <= == != && \|\| | Yes |
| enabled | Whether enabled | No (default true) |

#### Supported Fields

Any fields from transfusion records and lab records can be used in expressions:

**Transfusion Record Fields**: patient_id, transfusion_id, start_time, end_time, blood_product, volume_ml, reaction_recorded, reaction_time, reaction_type

**Lab Record Fields**: patient_id, specimen_id, test_item, specimen_time, result_time, result_value, result_unit, abnormal_flag

#### Expression Examples

```
volume_ml > 500                    # Transfusion volume greater than 500ml
volume_ml < 100                   # Transfusion volume less than 100ml
abnormal_flag == "H"              # Abnormal flag equals H
blood_product == "红细胞悬液"     # Blood product type match
```

#### CLI Manage Custom Rules

```bash
# View custom rules
node dist/index.js config custom-rules view -c ./data/custom_rules.json

# Add custom rule
node dist/index.js config custom-rules add \
  -c ./data/custom_rules.json \
  -i high_volume \
  -n "High Volume Transfusion Alert" \
  -d "Single transfusion exceeding 500ml" \
  -l warning \
  -e "volume_ml > 500"

# Remove custom rule
node dist/index.js config custom-rules remove -c ./data/custom_rules.json -i high_volume

# Enable/disable rule
node dist/index.js config custom-rules toggle -c ./data/custom_rules.json -i high_volume
```

#### Using Custom Rules in Detection

```bash
# Specify custom rules file
node dist/index.js detect -d ./data --custom-rules ./data/custom_rules.json

# View help
node dist/index.js detect --help
```

### .env Environment Variables

Copy `.env.example` to `.env`, configurable:

| Variable | Description | Default |
|----------|-------------|---------|
| `DATA_DIR` | Data file directory | `./data` |
| `OUTPUT_DIR` | Output directory | `./output` |
| `LOG_LEVEL` | Log level | `info` |
| `STRICT_MODE` | Strict mode (data issues force abort) | `false` |

For detailed configuration instructions, refer to [CONFIG.md](CONFIG.md).

## Output

- `alerts.html` - HTML alert report
- `alerts.csv` - CSV alert details
- `alerts.json` - JSON alert data

## FAQ

### Q1: What are the requirements for data file formats?

Supported formats:
- **CSV**: UTF-8 encoding, comma-separated, first row as header
- **JSON**: Standard JSON array format
- **Excel**: `.xlsx` or `.xls` files

### Q2: What datetime formats are supported?

Supported formats:
- ISO8601: `2024-01-15T10:30:00`
- Standard format: `2024-01-15 10:30:00`
- Slash-separated: `2024/01/15 10:30:00`
- Unix timestamp (milliseconds): `1705315800000`

### Q3: How to handle data format mismatches?

Use `field_mapper` configuration for custom field mapping:

```bash
node dist/index.js detect --data ./data --field-map ./my_field_mapping.json
```

### Q4: How are alert levels distinguished?

- **Critical**: Must be verified immediately, such as temporal reversal, event overlap
- **Warning**: Requires attention, such as abnormal specimen time window, suspected missing reports

### Q5: How to export reports?

```bash
# Generate HTML report
node dist/index.js report --input ./output/alerts.json

# Export CSV details
node dist/index.js report --input ./output/alerts.json --format csv

# Export Excel
node dist/index.js report --input ./output/alerts.json --format excel
```

### Q6: Batch process multiple data directories?

```bash
node dist/index.js detect --batch --directory ./data_dirs
```

### Q7: Enable strict mode (data issues force abort)?

```bash
node dist/index.js detect --data ./data --strict
```

### Q8: How to view detailed logs?

```bash
LOG_LEVEL=debug node dist/index.js detect --data ./data
```

## Troubleshooting

### Common Errors and Solutions

#### Error 1: `Error: ENOENT: no such file or directory`

**Symptoms:**
```
[ERROR] Data file does not exist: ./data/transfusion_records.csv
```

**Cause:** Required data files are missing from the specified data directory.

**Solution:**
- Verify the data file path is correct
- Check filename spelling (case-sensitive)
- Ensure CSV file exists and has read permissions

```bash
# Check data directory contents
ls -la ./data/

# Use built-in synthetic data for testing
node dist/index.js detect --data ./data/synthetic
```

---

#### Error 2: `Error: Failed to parse CSV`

**Symptoms:**
```
[ERROR] CSV parsing failed: Invalid or unexpected token
```

**Cause:** CSV file format is incorrect, common causes:
- Encoding is not UTF-8
- Commas inside field values not quoted
- Inconsistent column count

**Solution:**
- Convert file to UTF-8 encoding (use Notepad/VS Code Save As)
- Check that each row in CSV file has consistent column count
- Ensure no unescaped special characters in fields

```bash
# Verify CSV file format (view first 5 lines)
head -5 ./data/transfusion_records.csv
```

---

#### Error 3: `Error: Invalid date format`

**Symptoms:**
```
[ERROR] Date parsing failed: 2024/13/45 10:99:00
```

**Cause:** Date field value is outside reasonable range.

**Solution:**
- Check if datetime format is supported (ISO8601, yyyy-MM-dd HH:mm:ss, yyyy/MM/dd HH:mm:ss, Unix timestamp)
- Confirm date and time values are reasonable (e.g., month 1-12, hour 0-23)

---

#### Error 4: `Error: Missing required field`

**Symptoms:**
```
[ERROR] Transfusion record missing required field: patient_id
```

**Cause:** Required fields are missing from data file.

**Solution:**
- Verify CSV header contains all required fields
- Transfusion record required fields: patient_id, transfusion_id, start_time, end_time
- Lab result required fields: patient_id, specimen_id, test_item, specimen_time
- Can use `field_mapper` for field mapping configuration

```bash
# Specify field mapping file
node dist/index.js detect --data ./data --field-map ./my_field_mapping.json
```

---

#### Error 5: `ts-node: command not found`

**Symptoms:**
```
bash: ts-node: command not found
```

**Cause:** Running TypeScript source file directly without ts-node installed.

**Solution:**
- Compile first then run: `npx tsc && node dist/index.js`
- Or install ts-node globally: `npm install -g ts-node`

---

#### Error 6: Report is empty or has no alerts

**Symptoms:**
Detection succeeds but HTML report has no content, or alert count is 0.

**Causes:**
- Data genuinely has no contradictions (normal situation)
- Time field format inconsistency causing match failure
- Rules are disabled

**Solution:**
- Use built-in synthetic data to verify system works normally:
  ```bash
  node dist/index.js detect --data ./data/synthetic
  ```
- Check if rules are enabled in configuration file (`data/sample_config.json`)
- Confirm data time format is correct (try `LOG_LEVEL=debug` for detailed logs)

---

#### Error 7: Cannot find data files inside Docker container

**Symptoms:**
```
[ERROR] Data directory not found: /app/data
```

**Cause:** Data directory not correctly mounted to container.

**Solution:**
```bash
# Mount data directory with absolute path
docker run -v /absolute/path/to/your/data:/app/data:ro transfusion-time-detector detect --data /app/data

# Check data directory inside container
docker-compose run --rm transfusion-detector ls -la /app/data
```

---

#### Error 8: Build failed with TypeScript errors

**Symptoms:**
```
error TS2307: Cannot find module 'csv-parse'
```

**Cause:** Dependencies not installed correctly.

**Solution:**
```bash
# Clean and reinstall dependencies
rm -rf node_modules package-lock.json
npm install

# Rebuild
npx tsc
```

---

#### Performance Issues

**Slow processing for large data files (>10000 records)?**

Use `--fast` mode for performance optimization:
```bash
node dist/index.js detect --data ./data --fast
```

#### Mock LLM Recommendation Suggestions

Enable Mock LLM recommendation feature to generate suggestion text drafts for Critical alerts:

```bash
node dist/index.js detect --data ./data --enable-llm
```

> **Note**: This is a Mock LLM implementation, does not involve real AI API calls. Suggestion text is generated based on preset rules, for reference only. For actual clinical decisions, please follow standard procedures.

Or enable streaming to reduce memory usage:
```bash
NODE_OPTIONS="--max-old-space-size=4096" node dist/index.js detect --data ./data
```

---

#### Getting Help

```bash
# View all available commands
node dist/index.js --help

# View detection command help
node dist/index.js detect --help

# View report command help
node dist/index.js report --help

# View config command help
node dist/index.js config --help
```

## Docker Deployment

### Build Image

```bash
docker build -t transfusion-time-detector .
```

### Run Detection with docker-compose

```bash
# Start detection service (using data in data/ directory)
docker-compose up transfusion-detector

# Start with web report service
docker-compose --profile web up
```

### Common Commands

```bash
# View alert report (after detection completes)
docker-compose up report-server
# Access http://localhost:8080 to view report

# Specify custom data directory
docker-compose run --rm -v /path/to/my/data:/app/data:ro transfusion-detector detect --data /app/data

# Clean up containers and volumes
docker-compose down -v
```

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `DATA_DIR` | Data directory inside container | `/app/data` |
| `OUTPUT_DIR` | Output directory inside container | `/app/output` |
| `LOG_LEVEL` | Log level | `info` |

### Notes

- Data files are mounted to container via volumes, absolute paths recommended
- Output files are written to named volume `transfusion-output`, use `docker volume inspect transfusion-time-detector_transfusion-output` to find actual storage location
- For custom configuration, mount `data/sample_config.json` to corresponding path inside container

## License

MIT

---

## Support the Author

If you find this project helpful, feel free to buy me a coffee! ☕

![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| Chain | Address |
|-------|---------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
