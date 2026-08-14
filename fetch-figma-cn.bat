@echo off
chcp 65001 > nul
setlocal enabledelayedexpansion

set "SCRIPTS_DIR=%~dp0scripts"
set "ASSETS_DIR=%~dp0public\figma-assets"
set "NODE_EXE=D:\Program Files\nodejs\node"

:MENU
cls
echo ========================================
echo   Figma 数据拉取脚本
echo ========================================
echo.
echo   1. 步骤1 - 获取节点数据 (fetch-nodes)
echo      输入: export.config.json
echo      输出: raw-nodes.json
echo.
echo   2. 步骤2 - 获取图片URL映射 (fetch-image-urls)
echo      输入: 无
echo      输出: image-url-mapping.json
echo.
echo   3. 步骤3 - 生成PixiJS Manifest (generate-manifest)
echo      输入: figma-data.json, image-url-mapping.json
echo      输出: pixi-manifest.json
echo.
echo   4. 步骤4 - 下载图片 (download-images)
echo      输入: pixi-manifest.json
echo      输出: {Frame_name}/{imageRef}.png
echo.
echo   5. 完整流程 - 按顺序执行所有步骤 (1→2→3→4)
echo.
echo   0. 退出
echo.

set "choice="
set /p choice=请选择操作 (0-5): 

if "%choice%"=="0" goto :EXIT
if "%choice%"=="1" goto :STEP1
if "%choice%"=="2" goto :STEP2
if "%choice%"=="3" goto :STEP3
if "%choice%"=="4" goto :STEP4
if "%choice%"=="5" goto :FULL

echo.
echo 无效选择，请输入 0-5
pause
goto :MENU

:STEP1
echo.
echo ========== 步骤1: 获取节点数据 ==========
echo.
if not exist "%SCRIPTS_DIR%\export.config.json" (
    echo ❌ 错误: 未找到 export.config.json
    echo        路径: %SCRIPTS_DIR%\export.config.json
    pause
    goto :MENU
)
echo 执行脚本: figma-step1-fetch-nodes.mjs
echo.
"%NODE_EXE%" "%SCRIPTS_DIR%\figma-step1-fetch-nodes.mjs"
echo.
echo ========== 步骤1完成 ==========
pause
goto :MENU

:STEP2
echo.
echo ========== 步骤2: 获取图片URL映射 ==========
echo.
echo 执行脚本: figma-step2-fetch-image-urls.mjs
echo.
"%NODE_EXE%" "%SCRIPTS_DIR%\figma-step2-fetch-image-urls.mjs"
echo.
echo ========== 步骤2完成 ==========
pause
goto :MENU

:STEP3
echo.
echo ========== 步骤3: 生成PixiJS Manifest ==========
echo.
set "missing="
if not exist "%ASSETS_DIR%\figma-data.json" (
    echo ❌ 错误: 未找到 figma-data.json
    set "missing=1"
)
if not exist "%ASSETS_DIR%\image-url-mapping.json" (
    echo ❌ 错误: 未找到 image-url-mapping.json
    set "missing=1"
)
if defined missing (
    echo        请先执行步骤1和步骤2
    pause
    goto :MENU
)
echo 执行脚本: figma-step3-generate-manifest.mjs
echo.
"%NODE_EXE%" "%SCRIPTS_DIR%\figma-step3-generate-manifest.mjs"
echo.
echo ========== 步骤3完成 ==========
pause
goto :MENU

:STEP4
echo.
echo ========== 步骤4: 下载图片 ==========
echo.
if not exist "%ASSETS_DIR%\pixi-manifest.json" (
    echo ❌ 错误: 未找到 pixi-manifest.json
    echo        请先执行步骤3
    pause
    goto :MENU
)
echo 执行脚本: figma-step4-download-images.mjs
echo.
"%NODE_EXE%" "%SCRIPTS_DIR%\figma-step4-download-images.mjs"
echo.
echo ========== 步骤4完成 ==========
pause
goto :MENU

:FULL
echo.
echo ========== 完整流程开始 ==========
echo.

echo --- 执行步骤1: 获取节点数据 ---
echo.
if not exist "%SCRIPTS_DIR%\export.config.json" (
    echo ❌ 错误: 未找到 export.config.json
    pause
    goto :MENU
)
"%NODE_EXE%" "%SCRIPTS_DIR%\figma-step1-fetch-nodes.mjs"
echo.

echo --- 执行步骤2: 获取图片URL映射 ---
echo.
"%NODE_EXE%" "%SCRIPTS_DIR%\figma-step2-fetch-image-urls.mjs"
echo.

echo --- 执行步骤3: 生成PixiJS Manifest ---
echo.
set "missing="
if not exist "%ASSETS_DIR%\figma-data.json" (
    echo ❌ 错误: 未找到 figma-data.json (步骤1可能失败)
    set "missing=1"
)
if not exist "%ASSETS_DIR%\image-url-mapping.json" (
    echo ❌ 错误: 未找到 image-url-mapping.json (步骤2可能失败)
    set "missing=1"
)
if defined missing (
    pause
    goto :MENU
)
"%NODE_EXE%" "%SCRIPTS_DIR%\figma-step3-generate-manifest.mjs"
echo.

echo --- 执行步骤4: 下载图片 ---
echo.
if not exist "%ASSETS_DIR%\pixi-manifest.json" (
    echo ❌ 错误: 未找到 pixi-manifest.json (步骤3可能失败)
    pause
    goto :MENU
)
"%NODE_EXE%" "%SCRIPTS_DIR%\figma-step4-download-images.mjs"
echo.

echo ========== 完整流程完成 ==========
pause
goto :MENU

:EXIT
echo.
echo ========================================
echo   退出
echo ========================================
endlocal