#!/bin/sh
# Writes one line every five minutes while the bot runs: memory, heap, goroutines, players, failures.
# For a long run: run.sh -mode play -bots 500 -for 12h, and this next to it.
set -eu
while docker ps --format '{{.Names}}' | grep -qx mcgame-load-bot; do
  curl -s -m 10 http://127.0.0.1:12112/metrics | awk -v at="$(date '+%d %H:%M')" '
    /^process_resident_memory_bytes /{m=$2} /^go_memstats_heap_inuse_bytes /{h=$2} /^go_goroutines /{g=$2}
    /^process_cpu_seconds_total /{c=$2} /^process_open_fds /{f=$2}
    /^mcgame_rpc_requests_total.*outcome="(panic|failed)"/{b+=$2}
    END{printf "%s memory %.0f MB, heap %.0f MB, goroutines %d, files %d, cpu seconds %.0f, faults %d\n",at,m/1e6,h/1e6,g,f,c,b}' || echo "$(date '+%d %H:%M') no answer"
  sleep 300
done
