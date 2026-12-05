#!/usr/bin/env bash
# Runs the memory comparison for the cases that have not been run yet.
#   scripts/run-memory-comparison.sh traces [case ...]   record (or continue) one full trace per case
#   scripts/run-memory-comparison.sh compare [case ...]  four strategies x three repetitions at each checkpoint
# With no case names it covers lina owen iris ravi zoe eli ada, one after another.
# To run cases side by side, start it in several terminals with different case names.
set -u
cd "$(dirname "$0")/.."
# A shell-level HTTP proxy answers requests to a mistyped host with "502 Bad Gateway", which the actor reads as
# "the site is down" and reports to the user. Without the proxy the same typo fails as an unknown host and the
# actor corrects the address itself. Set KEEP_PROXY=1 if Codex cannot reach its service without the proxy.
[ "${KEEP_PROXY:-}" = 1 ] || unset http_proxy https_proxy HTTP_PROXY HTTPS_PROXY all_proxy ALL_PROXY
stage="${1:-}"; shift || true
cases=("$@"); [ ${#cases[@]} -eq 0 ] && cases=(lina owen iris ravi zoe eli ada)

# Unattended: all seven comparisons in three parallel groups, then two more passes that only fill in whatever
# stopped or errored (a pass with nothing missing calls no model), judge-error retries, and the report.
# Progress goes to evaluation/runs/_overnight/. The machine is kept awake until an hour after it finishes.
if [ "$stage" = overnight ]; then
  log=evaluation/runs/_overnight; mkdir -p "$log"; rm -f "$log/DONE"
  group() { for c in "$@"; do
      echo "=== $(date '+%H:%M:%S') $c"
      npm run --silent memory:eval -- batch --reference "evaluation/runs/$c/core-auto-001" --actor codex || echo "!!! $c stopped"
    done; }
  caffeinate -i -w $$ & 
  for pass in 1 2 3; do
    echo "pass $pass started $(date '+%H:%M:%S')" >> "$log/progress.txt"
    group lina owen iris >> "$log/group-a.log" 2>&1 & a=$!
    group ravi zoe      >> "$log/group-b.log" 2>&1 & b=$!
    group eli ada       >> "$log/group-c.log" 2>&1 & c=$!
    wait "$a" "$b" "$c"
    npm run --silent memory:eval -- rejudge >> "$log/rejudge.log" 2>&1
    echo "pass $pass finished $(date '+%H:%M:%S')" >> "$log/progress.txt"
  done
  npm run --silent memory:eval -- report > "$log/report.md" 2>> "$log/progress.txt"
  date '+finished %H:%M:%S' > "$log/DONE"
  echo "All passes done. Keeping the machine awake for another hour; Ctrl+C is safe now."
  sleep 3600
  exit 0
fi
for c in "${cases[@]}"; do
  root="evaluation/runs/$c/core-auto-001"
  echo "=== $stage $c"
  case "$stage" in
    traces)
      if [ -f "$root/results/evaluation-completion.json" ]; then echo "trace already complete"
      elif [ -d "$root" ]; then npm run --silent memory:eval -- resume --root "$root" --strategy core-interaction --actor codex || echo "!!! $c stopped; see the message above"
      else npm run --silent memory:eval -- run --case "$c" --run-id core-auto-001 --strategy core-interaction --actor codex || echo "!!! $c stopped; see the message above"
      fi ;;
    compare)
      if [ ! -f "$root/results/evaluation-completion.json" ]; then echo "!!! $c has no finished trace yet; run the traces stage first"; continue; fi
      npm run --silent memory:eval -- batch --reference "$root" --actor codex || echo "!!! $c stopped; run the same command again to fill in what is missing" ;;
    *) echo "usage: $0 traces|compare [case ...]"; exit 1 ;;
  esac
done
