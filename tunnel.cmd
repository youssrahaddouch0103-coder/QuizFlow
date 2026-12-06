@echo off
rem Lance le tunnel HTTPS vers QuizFlow (voir scripts\tunnel.ps1). "tunnel stop" pour l'arreter.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\tunnel.ps1" %*
