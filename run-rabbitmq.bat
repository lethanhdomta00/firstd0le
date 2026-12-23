@echo off
title ERP RabbitMQ Server (D:\RabbitMQ)
set "ERLANG_HOME=D:\RabbitMQ\erlang"
set "RABBITMQ_BASE=D:\RabbitMQ\data"
set "HOME=D:\RabbitMQ\data"
set "RABBITMQ_NODENAME=rabbit@localhost"
set "PATH=%ERLANG_HOME%\bin;%ERLANG_HOME%\erts-15.2\bin;D:\RabbitMQ\rabbitmq_server-4.0.5\sbin;%PATH%"

if not exist "%RABBITMQ_BASE%" mkdir "%RABBITMQ_BASE%"

echo [ERP] Khoi dong Erlang Port Mapper Daemon (epmd)...
start /B "" "%ERLANG_HOME%\erts-15.2\bin\epmd.exe" -daemon
ping -n 2 127.0.0.1 >nul

echo [ERP] Dang khoi dong RabbitMQ Server tren o D...
echo [ERP] Web UI: http://localhost:15672  (admin / admin123)
echo [ERP] AMQP Port: 5672
call "D:\RabbitMQ\rabbitmq_server-4.0.5\sbin\rabbitmq-server.bat"
