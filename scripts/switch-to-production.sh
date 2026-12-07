#!/usr/bin/env bash
# 把 1panel 的 node 容器从 `npx vite`（dev server）切到 node-server 生产产物。
#
# 在服务器上执行（需要 root）：
#   bash /home/myweb/scripts/switch-to-production.sh           # 只看当前配置
#   bash /home/myweb/scripts/switch-to-production.sh --apply   # 真正切换，失败自动回滚
#
# 背景：容器 CMD 是 `bash /run.sh`，1panel 用 /opt/1panel/runtime/node/timetable/.env
# 里的 CUSTOM_SCRIPT/EXEC_SCRIPT 决定跑什么。run.sh 会 source 这个文件，所以
# EXEC_SCRIPT 的值必须带引号，否则里面的 && 会被当成命令执行。
set -euo pipefail

ENV_FILE=/opt/1panel/runtime/node/timetable/.env
CONTAINER=timetable
PORT=3000
apply=0
[[ "${1:-}" == "--apply" ]] && apply=1

echo "容器：$CONTAINER  配置文件：$ENV_FILE"
echo "当前运行方式："
grep -E '^(CUSTOM_SCRIPT|RUN_INSTALL|EXEC_SCRIPT|PACKAGE_MANAGER)=' "$ENV_FILE" || true

if [[ $apply -ne 1 ]]; then
  echo
  echo "只预览，不改动。加 --apply 执行切换。"
  exit 0
fi

backup="$ENV_FILE.bak.$(date +%s)"
cp -f "$ENV_FILE" "$backup"
{
  grep -vE '^(CUSTOM_SCRIPT|RUN_INSTALL|EXEC_SCRIPT)=' "$ENV_FILE"
  echo 'CUSTOM_SCRIPT=1'
  echo 'RUN_INSTALL=0'
  echo "EXEC_SCRIPT='cd /app && NITRO_PRESET=node-server npm run build && exec node .output/server/index.mjs'"
} > "$ENV_FILE.new"
mv "$ENV_FILE.new" "$ENV_FILE"
echo "已写入生产运行方式，配置备份在 $backup"

docker restart "$CONTAINER"
ok=0
for _ in $(seq 1 70); do
  sleep 4
  if curl -sf --max-time 5 "http://127.0.0.1:$PORT/" > /tmp/cuhksz-prod.html 2>/dev/null; then
    ok=1
    break
  fi
done

if [[ $ok -ne 1 ]]; then
  echo "生产产物没有起来，回滚到原运行方式"
  cp -f "$backup" "$ENV_FILE"
  docker restart "$CONTAINER"
  docker logs --tail 60 "$CONTAINER" || true
  exit 1
fi

echo "已切换到生产模式，页面大小 $(wc -c < /tmp/cuhksz-prod.html) 字节"
docker exec "$CONTAINER" cat /proc/1/cmdline | tr '\0' ' '
echo
