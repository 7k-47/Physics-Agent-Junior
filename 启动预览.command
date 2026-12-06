#!/bin/bash
# 相对脚本自身定位项目，移动文件夹后仍可启动。
cd -- "$(dirname -- "$0")" || exit 1
preview_url="http://127.0.0.1:8765/index.html#home"
preview_id=$(printf '%s' "$(pwd -P)" | /usr/bin/shasum -a 256 | cut -d' ' -f1)
if /usr/bin/curl -fsSI --max-time 2 http://127.0.0.1:8765/history-module.html 2>/dev/null | tr -d '\r' | /usr/bin/grep -Fxiq "X-Workbench-Preview: $preview_id"; then
  printf '预览服务已运行：%s\n' "$preview_url"
  if [ "$1" != '--no-open' ]; then /usr/bin/open "$preview_url"; fi
  exit 0
fi
if /usr/sbin/lsof -nP -iTCP:8765 -sTCP:LISTEN >/dev/null 2>&1; then
  printf '8765 端口被其他程序使用，请先关闭占用该端口的程序。\n'
  exit 1
fi
printf 'Physics-Agent-Junior：%s\n' "$preview_url"
printf '保持此窗口运行即可使用预览。按 Ctrl+C 停止。\n'
if [ "$1" != '--no-open' ]; then
  (sleep 1; /usr/bin/open "$preview_url") &
fi
exec python3 tools/preview.py
