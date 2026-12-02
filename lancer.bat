@echo off
rem Lance CRASH LAB : petit serveur local puis ouverture du navigateur
cd /d "%~dp0"
start "" http://localhost:8181
node serve.js 8181
