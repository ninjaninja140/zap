@echo off
rem standalone cmd installer: uses the powershell installer next to it when
rem present (release asset), otherwise fetches it first
set "RUN=%~dp0install-zap.ps1"
if exist "%RUN%" goto run
set "RUN=%TEMP%\zap-install\install-zap.ps1"
if not exist "%TEMP%\zap-install" mkdir "%TEMP%\zap-install" >nul
set "URL=https://raw.githubusercontent.com/ninjaninja140/zap/main/installers/windows-powershell.ps1"
if not "%~1"=="" set "URL=https://github.com/ninjaninja140/zap/releases/download/v%~1/install-zap.ps1"
echo ^> downloading installer...
curl -fsSL "%URL%" -o "%RUN%"
if errorlevel 1 (
  echo failed to download the installer, check your connection or use: irm https://zap.nn140.uk/install.ps1 ^| iex 1>&2
  exit /b 1
)
:run
powershell -NoProfile -ExecutionPolicy Bypass -File "%RUN%" %*
exit /b %errorlevel%
