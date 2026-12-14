@echo off
chcp 65001 >nul
set "BASE=%~dp0"

echo [1/5] Kiem tra MySQL...
sc query mysql | findstr /I "RUNNING" >nul 2>&1
if errorlevel 1 (
    echo Dang bat dich vu MySQL...
    powershell -NoProfile -Command "Start-Process cmd -Verb RunAs -Wait -ArgumentList '/c net start mysql'"
)

echo [2/5] Kiem tra Apache va file gg.txt (port 80)...
if not exist "G:\xampp\htdocs\kpah" mkdir "G:\xampp\htdocs\kpah"
if not exist "G:\xampp\htdocs\kpah\gg.txt" (
    echo KPAH:127.0.0.1:19129:0> "G:\xampp\htdocs\kpah\gg.txt"
)
netstat -ano | findstr ":80 " | findstr "LISTENING" >nul 2>&1
if errorlevel 1 (
    if exist "G:\xampp\apache\bin\httpd.exe" (
        echo Dang bat Apache XAMPP...
        start "Apache XAMPP" /MIN /D "G:\xampp\apache" "G:\xampp\apache\bin\httpd.exe"
        timeout /t 2 /nobreak >nul
    )
)

echo [3/5] Kiem tra file hosts (kpah.local.dev)...
set "HOSTS_FILE=%SystemRoot%\System32\drivers\etc\hosts"
findstr /I /C:"kpah.local.dev" "%HOSTS_FILE%" >nul 2>&1
if errorlevel 1 (
    echo Dang them 127.0.0.1 kpah.local.dev vao hosts ^(chon Yes neu co UAC^)...
    powershell -NoProfile -Command "Start-Process cmd -Verb RunAs -Wait -ArgumentList '/c echo.>>\"%HOSTS_FILE%\" & echo 127.0.0.1 kpah.local.dev>>\"%HOSTS_FILE%\"'"
)

echo [4/5] Kiem tra Server KPAH (port 19129)...
netstat -ano | findstr ":19129" | findstr "LISTENING" >nul 2>&1
if errorlevel 1 (
    echo Dang khoi dong Server KPAH...
    start "KPAH Server (Port 19129)" /D "%BASE%KPAH" cmd /k "chcp 65001 >nul & java -jar dist\KPAH.jar"
    echo Dang cho Server mo port 19129...
    for /L %%i in (1,1,20) do (
        netstat -ano | findstr ":19129" | findstr "LISTENING" >nul 2>&1
        if not errorlevel 1 goto :SERVER_READY
        timeout /t 1 /nobreak >nul
    )
)

:SERVER_READY
echo [5/5] Dang mo Client KPAH (kpah_libgdx.exe)...
start "" /D "%BASE%client\kpah_libgdx" "%BASE%client\kpah_libgdx\kpah_libgdx.exe"

echo Hoan tat! Dang nhap bang admin / 123456 hoac test / 123456.
exit /b 0
