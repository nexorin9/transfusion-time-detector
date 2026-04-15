@echo off
chcp 65001 >nul
REM 输血-检验时间序矛盾检测引擎示例运行脚本

echo ========================================
echo 输血-检验时间序矛盾检测引擎 - 示例运行
echo ========================================
echo.

cd /d "%~dp0"

REM 清理旧的输出目录
echo [清理] 删除旧的输出目录...
if exist output rmdir /s /q output
if exist data\output rmdir /s /q data\output

REM 确保dist目录存在（已编译）
if not exist "dist" (
    echo [编译] TypeScript 代码...
    call npm run build
)

REM 创建输出目录
if not exist "output" mkdir output

echo.
echo [检测] 开始时间序矛盾检测...
echo.

REM 运行检测（HTML报告默认生成，无需 --html 标志）
node dist/index.js detect -d ./data -o ./output --format csv,json

echo.
echo ========================================
echo 检测完成！
echo ========================================
echo.
echo 输出文件:
echo   - HTML报告: output\html\index.html
echo   - CSV告警:  output\alerts\alerts_*.csv
echo   - JSON告警: output\alerts\alerts_*.json
echo   - 检测结果: output\detection_result.json
echo.

REM 验证输出文件是否存在
if exist "output\html\index.html" (
    echo [验证] HTML报告已生成 OK
) else (
    echo [验证] HTML报告未生成 FAIL
    exit /b 1
)

REM 查找最新的CSV文件
for /f "delims=" %%f in ('dir /b /o-d "output\alerts\alerts_*.csv" 2^>nul') do (
    set "CSV_FILE=%%f"
    goto :found_csv
)
:found_csv
if defined CSV_FILE (
    echo [验证] CSV告警文件已生成 OK (!CSV_FILE!)
) else (
    echo [验证] CSV告警文件未生成 FAIL
    exit /b 1
)

REM 统计JSON中的告警数量
if exist "output\detection_result.json" (
    findstr /c:"\"level\":\"critical\"" output\detection_result.json >nul 2>&1
    for /f %%i in ('findstr /c:"\"level\":\"critical\"" output\detection_result.json ^| find /c /v ""') do set CRIT_COUNT=%%i

    findstr /c:"\"level\":\"warning\"" output\detection_result.json >nul 2>&1
    for /f %%i in ('findstr /c:"\"level\":\"warning\"" output\detection_result.json ^| find /c /v ""') do set WARN_COUNT=%%i

    set /a TOTAL_ALERTS=CRIT_COUNT + WARN_COUNT
    echo.
    echo [统计] 告警数量:
    echo        - Critical: !CRIT_COUNT!
    echo        - Warning: !WARN_COUNT!
    echo        - 总计: !TOTAL_ALERTS!

    REM 统计CSV数据行（减去表头）
    for /f %%i in ('find /c /v "" ^< "output\alerts\!CSV_FILE!"') do set CSV_LINES=%%i
    set /a CSV_DATA_LINES=CSV_LINES - 1
    echo        - CSV数据行: !CSV_DATA_LINES!

    echo.
    echo [比对] CSV行数与JSON告警总数...
    if !CSV_DATA_LINES! == !TOTAL_ALERTS! (
        echo [通过] CSV行数与JSON告警总数一致: !TOTAL_ALERTS!
    ) else (
        echo [注意] CSV行数与JSON告警总数可能存在差异
    )
)

echo.
echo ========================================
echo 示例运行完成！
echo ========================================

exit /b 0