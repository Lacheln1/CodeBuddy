#!/usr/bin/env bash
# 심어 둔 버그 diff에 /codebuddy:review를 N번 실행하고 결과를 results/run-<n>/에 모은다.
# 사용: bash eval/seeded-review/run.sh <작업 디렉터리> [횟수=3] [세션 모델=sonnet]
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
PLUGIN="$HERE/../../plugins/codebuddy"
WORK="${1:?작업 디렉터리를 지정하세요 (레포 밖 임시 폴더)}"
RUNS="${2:-3}"
MODEL="${3:-sonnet}"

for n in $(seq 1 "$RUNS"); do
  dir="$WORK/run-$n"
  rm -rf "$dir" && cp -r "$HERE/base" "$dir"
  (cd "$dir" && git init -q && git add -A && git -c user.name=eval -c user.email=eval@example.com commit -qm "base")
  cp -r "$HERE/change/." "$dir/"
  echo "== run $n ($(date +%H:%M:%S))"
  (cd "$dir" && env -u CLAUDECODE claude -p "/codebuddy:review" \
    --plugin-dir "$PLUGIN" --model "$MODEL" --permission-mode acceptEdits \
    --allowedTools "Bash(git:*)" "Bash(node:*)" "Bash(mkdir:*)" "Bash(date:*)" "Bash(echo:*)" "Bash(cat:*)" "Bash(ls:*)" "Bash(mv:*)" "Bash(printf:*)" "Bash(rm .codebuddy/current-run)" \
    --max-turns 60 > "$dir/claude.log" 2>&1) || echo "run $n: claude 종료 코드 $?"
  out="$HERE/results/run-$n"; mkdir -p "$out"
  report=$(ls "$dir"/.codebuddy/runs/*/report.json 2>/dev/null | head -1 || true)
  if [ -n "$report" ]; then
    cp "$report" "$out/report.json"
    node "$HERE/score.mjs" "$out/report.json" | tee "$out/score.txt"
  else
    echo "run $n: report.json 없음 (claude.log 확인)"; tail -20 "$dir/claude.log"
  fi
done
