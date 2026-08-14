@echo off
rem ========================================
rem  figma-export-tool launcher (Windows)
rem  NOTE: keep this file pure ASCII to avoid
rem  batch-parsing issues on any code page.
rem  chcp 65001 is applied right before each
rem  Node step so the scripts' UTF-8 (Chinese)
rem  output displays correctly, while the menu
rem  prompt (set /p) keeps working even with
rem  redirected input.
rem ========================================
setlocal enabledelayedexpansion

set "SCRIPTS_DIR=%~dp0scripts"
set "ASSETS_DIR=%~dp0public\figma-assets"

rem Auto-detect Node.js from PATH.
rem To pin a fixed path, replace with:
rem   set "NODE_EXE=C:\Program Files\nodejs\node.exe"
set "NODE_EXE=node"
where node > nul 2> nul
if errorlevel 1 (
    echo [ERROR] node not found in PATH.
    echo         Install Node.js ^(https://nodejs.org/^) and make sure
    echo         "node" is on your PATH, or edit NODE_EXE at the top
    echo         of this script to point to the full node path.
    echo.
    pause
    exit /b 1
)

:MENU
cls
echo ========================================
echo   Figma Export Tool
echo ========================================
echo.
echo   1. Step 1 - Fetch node data (fetch-nodes)
echo       Input : scripts/export.config.json
echo       Output: public/figma-assets/figma-data.json + per-frame JSON
echo.
echo   2. Step 2 - Fetch image URL mapping (fetch-image-urls)
echo       Output: public/figma-assets/image-url-mapping.json
echo.
echo   3. Step 3 - Generate PixiJS manifest (generate-manifest)
echo       Input : figma-data.json, image-url-mapping.json
echo       Output: public/figma-assets/pixi-manifest.json + per-frame manifest
echo.
echo   4. Step 4 - Download images (download-images)
echo       Output: public/figma-assets/{Frame_name}/{imageRef}.png
echo.
echo   5. Full pipeline - run all steps in order (1 - 2 - 3 - 4)
echo.
echo   0. Exit
echo.

set "choice="
set /p choice=Select an option (0-5): 

if "%choice%"=="0" goto :EXIT
if "%choice%"=="1" goto :STEP1
if "%choice%"=="2" goto :STEP2
if "%choice%"=="3" goto :STEP3
if "%choice%"=="4" goto :STEP4
if "%choice%"=="5" goto :FULL

echo.
echo Invalid choice, please enter 0-5
pause
goto :MENU

:STEP1
echo.
echo ========== Step 1: Fetch node data ==========
echo.
if not exist "%SCRIPTS_DIR%\export.config.json" (
    echo [ERROR] export.config.json not found.
    echo         Path: %SCRIPTS_DIR%\export.config.json
    echo         Hint: copy export.config.example.json and fill it in.
    pause
    goto :MENU
)
echo Running: figma-step1-fetch-nodes.mjs
echo.
chcp 65001 > nul
"%NODE_EXE%" "%SCRIPTS_DIR%\figma-step1-fetch-nodes.mjs"
echo.
echo ========== Step 1 done ==========
pause
goto :MENU

:STEP2
echo.
echo ========== Step 2: Fetch image URL mapping ==========
echo.
echo Running: figma-step2-fetch-image-urls.mjs
echo.
chcp 65001 > nul
"%NODE_EXE%" "%SCRIPTS_DIR%\figma-step2-fetch-image-urls.mjs"
echo.
echo ========== Step 2 done ==========
pause
goto :MENU

:STEP3
echo.
echo ========== Step 3: Generate PixiJS manifest ==========
echo.
set "missing="
if not exist "%ASSETS_DIR%\figma-data.json" (
    echo [ERROR] figma-data.json not found.
    set "missing=1"
)
if not exist "%ASSETS_DIR%\image-url-mapping.json" (
    echo [ERROR] image-url-mapping.json not found.
    set "missing=1"
)
if defined missing (
    echo         Please run Step 1 and Step 2 first.
    pause
    goto :MENU
)
echo Running: figma-step3-generate-manifest.mjs
echo.
chcp 65001 > nul
"%NODE_EXE%" "%SCRIPTS_DIR%\figma-step3-generate-manifest.mjs"
echo.
echo ========== Step 3 done ==========
pause
goto :MENU

:STEP4
echo.
echo ========== Step 4: Download images ==========
echo.
if not exist "%ASSETS_DIR%\pixi-manifest.json" (
    echo [ERROR] pixi-manifest.json not found.
    echo         Please run Step 3 first.
    pause
    goto :MENU
)
echo Running: figma-step4-download-images.mjs
echo.
chcp 65001 > nul
"%NODE_EXE%" "%SCRIPTS_DIR%\figma-step4-download-images.mjs"
echo.
echo ========== Step 4 done ==========
pause
goto :MENU

:FULL
echo.
echo ========== Full pipeline start ==========
echo.

echo --- Step 1: fetch node data ---
echo.
if not exist "%SCRIPTS_DIR%\export.config.json" (
    echo [ERROR] export.config.json not found.
    pause
    goto :MENU
)
chcp 65001 > nul
"%NODE_EXE%" "%SCRIPTS_DIR%\figma-step1-fetch-nodes.mjs"
echo.

echo --- Step 2: fetch image URL mapping ---
echo.
chcp 65001 > nul
"%NODE_EXE%" "%SCRIPTS_DIR%\figma-step2-fetch-image-urls.mjs"
echo.

echo --- Step 3: generate PixiJS manifest ---
echo.
set "missing="
if not exist "%ASSETS_DIR%\figma-data.json" (
    echo [ERROR] figma-data.json not found ^(Step 1 may have failed^).
    set "missing=1"
)
if not exist "%ASSETS_DIR%\image-url-mapping.json" (
    echo [ERROR] image-url-mapping.json not found ^(Step 2 may have failed^).
    set "missing=1"
)
if defined missing (
    pause
    goto :MENU
)
chcp 65001 > nul
"%NODE_EXE%" "%SCRIPTS_DIR%\figma-step3-generate-manifest.mjs"
echo.

echo --- Step 4: download images ---
echo.
if not exist "%ASSETS_DIR%\pixi-manifest.json" (
    echo [ERROR] pixi-manifest.json not found ^(Step 3 may have failed^).
    pause
    goto :MENU
)
chcp 65001 > nul
"%NODE_EXE%" "%SCRIPTS_DIR%\figma-step4-download-images.mjs"
echo.

echo ========== Full pipeline done ==========
pause
goto :MENU

:EXIT
echo.
echo ========================================
echo   Exit
echo ========================================
endlocal
