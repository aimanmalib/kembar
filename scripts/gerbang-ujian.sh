#!/usr/bin/env bash
# Heavy gate (run on Depot CI after `npm ci`): typecheck -> unit -> build -> e2e; in the kit repository also the
# finale starter dry run and laporan. The starter carries this same script but neither tool (ADR 0055).
# Fails when any step fails, and when zero e2e tests ran (empty suites never pass).
set -euo pipefail
cd "$(dirname "$0")/.."

echo "== typecheck"; npm run typecheck
echo "== unit"
unit=$(node -p 'require("./alat/gerbang/config.json").report.unitJson')
npx vitest run --reporter=dot --reporter=json --outputFile.json="$unit"
echo "== build"; npx vite build
echo "== browsers"; npx playwright install --with-deps chromium webkit firefox
echo "== e2e"; CI=1 npx playwright test

n=$(node -e 'const r=require("./test-results/e2e.json");let n=0;const w=s=>{for(const x of s.suites||[])w(x);for(const sp of s.specs||[])for(const t of sp.tests||[])n+=t.results.length?1:0};w(r);console.log(n)')
[ "${n:-0}" -gt 0 ] || { echo "gerbang-ujian: 0 e2e tests ran"; exit 1; }
if [ -d alat/benih ]; then
  echo "== benih"; node alat/benih/cli.ts --uji-kering --e2e
  echo "== laporan"; npm run laporan
fi
echo "gerbang-ujian: OK ($n e2e test runs)"
