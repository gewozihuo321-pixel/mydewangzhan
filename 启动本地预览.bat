@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 正在启动作品集本地预览服务器（支持视频任意拖拽进度条）...
echo 预览地址: http://127.0.0.1:4173
start "" http://127.0.0.1:4173
node scripts/serve.mjs
pause
