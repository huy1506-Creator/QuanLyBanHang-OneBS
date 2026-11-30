@echo off
title OneBS Web Server (PostgreSQL)
cd /d "%~dp0"
echo Dang khoi dong he thong OneBS ket noi PostgreSQL...
start http://localhost:3000
node server.js
pause
