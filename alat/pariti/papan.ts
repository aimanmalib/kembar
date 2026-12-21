// Static HTML parity board: one self-contained file, no scripts, no network.

import type { ParityConfig, ParityDoc, ParityItem } from './schema.ts';
import { isCounted, isPassed, score } from './score.ts';

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function itemState(item: ParityItem, config: ParityConfig): 'pass' | 'fail' | 'todo' | 'uncounted' {
  if (!isCounted(item, config)) return 'uncounted';
  if (isPassed(item, config)) return 'pass';
  return item.status === 'fail' ? 'fail' : 'todo';
}

function list(values: string[]): string {
  return values.length === 0 ? '—' : values.map(escapeHtml).join('<br>');
}

function pct(value: number | null): string {
  return value === null ? 'n/a' : `${value}%`;
}

export function renderBoard(doc: ParityDoc, config: ParityConfig, generatedAt: string): string {
  const s = score(doc, config);
  const c = config.board.colors;
  const colorVars = Object.entries(c)
    .map(([key, value]) => `--${key.replace(/[^a-z0-9-]/gi, '')}:${value.replace(/[^#a-z0-9(),.% ]/gi, '')}`)
    .join(';');

  const summary = s.categories
    .map(
      (cat) =>
        `<tr><th scope="row">${escapeHtml(cat.id)} · ${escapeHtml(cat.name)}</th><td>${cat.weight}</td>` +
        `<td>${cat.passed} / ${cat.counted}</td><td>${cat.items}</td>` +
        `<td>${cat.ratio === null ? 'n/a' : `${Math.round(cat.ratio * 1000) / 10}%`}</td></tr>`,
    )
    .join('');

  const rows = doc.item
    .map((item) => {
      const state = itemState(item, config);
      return (
        `<tr class="s-${state}"><th scope="row">${escapeHtml(item.id)}</th>` +
        `<td>${escapeHtml(item.keterangan)}</td><td>${escapeHtml(item.viewport.join(', '))}</td>` +
        `<td><span class="tag">${state}</span></td><td>${list(item.bukti.e2e)}</td>` +
        `<td>${list(item.bukti.kita)}</td><td>${list(item.bukti.rujukan)}</td></tr>`
      );
    })
    .join('');

  const unproven =
    s.unproven.length > 0
      ? `<p class="warn">Marked pass without full evidence (not scored): ${s.unproven.map(escapeHtml).join(', ')}</p>`
      : '';

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escapeHtml(config.board.title)}</title>
<style>
:root{${colorVars}}
body{margin:0;padding:32px 16px;background:var(--background);color:var(--text);font:16px/1.5 system-ui,sans-serif}
main{max-width:1280px;margin:0 auto}
h1{font-size:2rem;margin:0 0 8px}
.big{font-size:3rem;font-weight:700;color:var(--accent);margin:0}
table{border-collapse:collapse;width:100%;margin:24px 0}
.wrap{overflow-x:auto}
th,td{border-bottom:1px solid var(--border);padding:8px;text-align:left;vertical-align:top}
.tag{font-weight:600}
.s-pass .tag{color:var(--pass)}.s-fail .tag{color:var(--fail)}.s-todo .tag{color:var(--todo)}.s-uncounted .tag{color:var(--uncounted)}
.warn{color:var(--fail)}
</style>
</head>
<body>
<main>
<h1>${escapeHtml(config.board.title)}</h1>
<p class="big">${pct(s.percent)}</p>
<p>Weighted parity over measured categories. Coverage ${s.coverage}% of category weight · ${s.passed} passed · ${s.counted} counted · ${s.items} items. Items without a reference capture are not counted. Generated ${escapeHtml(generatedAt)} from ${escapeHtml(doc.sumber)}.</p>
${unproven}
<div class="wrap"><table>
<thead><tr><th scope="col">Category</th><th scope="col">Weight</th><th scope="col">Passed / counted</th><th scope="col">Items</th><th scope="col">Ratio</th></tr></thead>
<tbody>${summary}</tbody>
</table></div>
<div class="wrap"><table>
<thead><tr><th scope="col">ID</th><th scope="col">Item</th><th scope="col">Viewport</th><th scope="col">State</th><th scope="col">E2E</th><th scope="col">Our capture</th><th scope="col">Reference ID</th></tr></thead>
<tbody>${rows}</tbody>
</table></div>
</main>
</body>
</html>
`;
}
