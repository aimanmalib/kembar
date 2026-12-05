#!/usr/bin/env node
// `npm run laporan` (PRD K11) writes laporan/pariti.json + laporan/gerbang.json.
// The generator is built in slice P0d; until then this exits non-zero so no
// caller mistakes an empty report for a real one.
console.error('laporan: report generator not built yet (planned with alat/gerbang).');
process.exit(1);
