#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PID_FILE="$ROOT_DIR/.sudokufun-dev.pid"
cd "$ROOT_DIR"

is_windows() {
  [[ "$(uname -s)" == MINGW* || "$(uname -s)" == MSYS* || "$(uname -s)" == CYGWIN* ]]
}

stop_process_tree() {
  local process_id="$1"
  if ! kill -0 "$process_id" >/dev/null 2>&1; then
    return
  fi

  echo "Stopping existing Sudoku Fun instance (PID $process_id)..."
  if is_windows && command -v taskkill.exe >/dev/null 2>&1; then
    taskkill.exe //PID "$process_id" //T //F >/dev/null 2>&1 || true
    return
  fi

  if command -v pkill >/dev/null 2>&1; then
    pkill -TERM -P "$process_id" >/dev/null 2>&1 || true
  fi
  kill -TERM "$process_id" >/dev/null 2>&1 || true
}

stop_recorded_instance() {
  if [[ ! -f "$PID_FILE" ]]; then
    return
  fi

  local process_id
  process_id="$(tr -d '[:space:]' < "$PID_FILE")"
  if [[ "$process_id" =~ ^[0-9]+$ ]]; then
    stop_process_tree "$process_id"
  fi
  rm -f "$PID_FILE"
}

stop_orphaned_project_vite() {
  if is_windows && command -v powershell.exe >/dev/null 2>&1; then
    export SUDOKU_FUN_ROOT_WINDOWS
    SUDOKU_FUN_ROOT_WINDOWS="$(cygpath -w "$ROOT_DIR")"
    powershell.exe -NoProfile -NonInteractive -Command '
      $root = $env:SUDOKU_FUN_ROOT_WINDOWS
      Get-CimInstance Win32_Process |
        Where-Object { $_.CommandLine -like ("*" + $root + "*node_modules*vite*") } |
        ForEach-Object { taskkill.exe /PID $_.ProcessId /T /F | Out-Null }
    ' >/dev/null 2>&1 || true
    return
  fi

  if command -v pgrep >/dev/null 2>&1; then
    while read -r process_id; do
      [[ -n "$process_id" ]] && stop_process_tree "$process_id"
    done < <(pgrep -f "$ROOT_DIR/node_modules/vite/bin/vite.js" || true)
  fi
}

cleanup() {
  if [[ -f "$PID_FILE" ]] && [[ "$(tr -d '[:space:]' < "$PID_FILE")" == "$$" ]]; then
    rm -f "$PID_FILE"
  fi
}

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "Sudoku Fun requires Node.js and npm." >&2
  exit 1
fi

if [[ ! -d node_modules ]]; then
  npm ci
fi

stop_recorded_instance
stop_orphaned_project_vite

echo "$$" > "$PID_FILE"
trap cleanup EXIT INT TERM

npm run dev