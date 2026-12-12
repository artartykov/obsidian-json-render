#!/usr/bin/env bash
set -eu

usage() {
  echo 'Usage: pnpm codex [--env ENV_ID] "prompt"' >&2
  echo '       pnpm codex implement|triage <NUMBER>' >&2
  exit 2
}

case "${1-}" in
  ''|implement-auto|triage-auto) usage ;;
  implement|triage) skill=$1-auto ;;
  *) skill='' ;;
esac

if [[ -n $skill ]]; then
  [[ $# == 2 && $2 =~ ^[1-9][0-9]*$ ]] || usage
  set -- "\$$skill $2"
fi

if ! command -v jq >/dev/null; then
  echo 'Install jq to read Codex Cloud events.' >&2
  exit 1
fi

log=$(mktemp)
trap 'unlink "$log"' EXIT
nohup codex exec --cloud --model gpt-6.3-astra --json "$@" </dev/null >"$log" 2>&1 &
pid=$!

started() {
  grep -q '"type"[[:space:]]*:[[:space:]]*"turn\.started"' "$log"
}

while kill -0 "$pid" 2>/dev/null && ! started; do
  sleep 0.1
done

if ! started; then
  cat "$log" >&2
  echo 'Codex Cloud did not confirm task startup.' >&2
  exit 1
fi

jq -Rner '
  first(inputs | fromjson? | select(.type == "thread.started") | .thread_id | select(length > 0))
  | "https://chatgpt.com/local/\(.)"
' "$log"
