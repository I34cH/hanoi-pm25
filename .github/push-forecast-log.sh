#!/usr/bin/env bash
# Đẩy forecasts.csv lên nhánh forecast-log. Chỉ được nối thêm: dòng cũ bị đổi hoặc mất thì dừng.
set -euo pipefail
new=$(realpath "$1")
work=$(mktemp -d)

code=0
git ls-remote --exit-code --heads origin forecast-log > /dev/null || code=$?
if [ "$code" = 0 ]; then
  git fetch -q --depth 1 origin forecast-log
  git worktree add -q --detach "$work/log" FETCH_HEAD
  old="$work/log/forecasts.csv"
  if ! cmp -s "$old" <(head -c "$(wc -c < "$old")" "$new"); then
    echo "::error::forecasts.csv mới không giữ nguyên các dòng cũ"
    exit 1
  fi
elif [ "$code" = 2 ]; then
  git worktree add -q --orphan -b forecast-log "$work/log"
else
  exit "$code"
fi

cd "$work/log"
cp "$new" forecasts.csv
git add forecasts.csv
if git diff --cached --quiet; then
  echo "Không có dự báo mới"
  exit 0
fi
git -c user.name="github-actions[bot]" -c user.email="41898282+github-actions[bot]@users.noreply.github.com" \
  commit -q -m "Dự báo $(TZ=Asia/Ho_Chi_Minh date +%F)"
git push -q origin HEAD:refs/heads/forecast-log
