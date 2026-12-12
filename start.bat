@echo off
cd /d "%~dp0"
echo Starting Zenithal Labs website...
start "" http://localhost:5000
python server.py
pause
