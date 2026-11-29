@echo off
set "APPDIR=%~dp0"
set "STARTUP=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$s=(New-Object -ComObject WScript.Shell).CreateShortcut('%STARTUP%\NEXUS DASH.lnk'); $s.TargetPath='%APPDIR%launch-dashboard.vbs'; $s.WorkingDirectory='%APPDIR%'; $s.Description='Launch NEXUS DASH at sign-in'; $s.Save()"
if errorlevel 1 (
  echo Could not create the startup shortcut.
) else (
  echo NEXUS DASH will open when you sign in to Windows.
)
pause
