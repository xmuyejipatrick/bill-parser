#!/bin/bash

echo "🚀 启动PDF账单解析工具..."
echo ""

echo "📦 启动后端服务器 (端口 3001)..."
cd server && npm start &
SERVER_PID=$!

echo "🎨 启动前端开发服务器 (端口 3000)..."
cd client && npm run dev &
CLIENT_PID=$!

echo ""
echo "✅ 服务已启动！"
echo "📊 前端地址: http://localhost:3000"
echo "🔌 后端地址: http://localhost:3001"
echo ""
echo "按 Ctrl+C 停止所有服务"

wait
