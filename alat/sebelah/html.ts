// Static side-by-side page: ours | reference | overlay (opacity slider + 8 px
// grid). One self-contained file next to the copied images; the only script is
// the inline slider handler, and nothing is fetched from the network.

import { escapeHtml } from '../pariti/papan.ts';
import type { Pair, SebelahConfig } from './pair.ts';

const cssValue = (v: string) => v.replace(/[^#a-z0-9(),.% ]/gi, '');

function pairBlock(pair: Pair, config: SebelahConfig, index: number): string {
  const head =
    `<h2>${escapeHtml(pair.id)} · ${escapeHtml(pair.viewport)} · ${escapeHtml(pair.state)}</h2>` +
    `<p>${escapeHtml(pair.keterangan)}</p>`;
  const ours = `kita/${encodeURIComponent(pair.ours)}`;
  const ref = pair.references[0];
  if (!ref) {
    return `<section class="pair">${head}<div class="row"><figure><img src="${ours}" alt="Our clone, ${escapeHtml(pair.id)}">` +
      `<figcaption>Ours</figcaption></figure><p class="missing">No reference capture for this item yet.</p></div></section>`;
  }
  const refSrc = `rujukan/${encodeURIComponent(ref)}`;
  const more = pair.references.length > 1 ? ` (+${pair.references.length - 1} more)` : '';
  const id = `o${index}`;
  return (
    `<section class="pair">${head}<div class="row">` +
    `<figure><img src="${ours}" alt="Our clone, ${escapeHtml(pair.id)}"><figcaption>Ours</figcaption></figure>` +
    `<figure><img src="${refSrc}" alt="Reference ${escapeHtml(ref)}"><figcaption>Reference ${escapeHtml(ref)}${escapeHtml(more)}</figcaption></figure>` +
    `<figure><div class="overlay grid-on" id="${id}"><img src="${refSrc}" alt=""><img class="top" src="${ours}" alt="" style="opacity:${config.defaultOpacity}"></div>` +
    `<figcaption><label>Ours opacity <input type="range" min="0" max="1" step="0.05" value="${config.defaultOpacity}" data-target="${id}"></label> ` +
    `<label><input type="checkbox" checked data-grid="${id}"> ${config.gridPx} px grid</label></figcaption></figure>` +
    `</div></section>`
  );
}

export function renderSebelah(pairs: Pair[], config: SebelahConfig, generatedAt: string): string {
  const c = config.colors;
  const vars = Object.entries(c).map(([k, v]) => `--${k.replace(/[^a-z0-9-]/gi, '')}:${cssValue(v)}`).join(';');
  const g = Math.max(1, Math.round(config.gridPx));
  const compared = pairs.filter((p) => p.references.length > 0).length;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>${escapeHtml(config.title)}</title>
<style>
:root{${vars}}
body{margin:0;padding:24px;background:var(--background);color:var(--text);font:16px/1.5 system-ui,sans-serif}
.pair{border-top:1px solid var(--border);padding:16px 0}
h2{font-size:18px;margin:0}
.row{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px;align-items:start}
figure{margin:0;min-width:0}
img{display:block;max-width:100%;height:auto;border:1px solid var(--border)}
.overlay{position:relative}
.overlay .top{position:absolute;inset:0;width:100%;height:100%}
.overlay.grid-on::after{content:"";position:absolute;inset:0;pointer-events:none;
background-image:linear-gradient(to right,var(--grid) 1px,transparent 1px),linear-gradient(to bottom,var(--grid) 1px,transparent 1px);
background-size:${g}px ${g}px}
.missing{color:var(--missing)}
input[type=range]{accent-color:var(--accent)}
</style></head><body>
<h1>${escapeHtml(config.title)}</h1>
<p>${compared} of ${pairs.length} captures have a reference. Generated ${escapeHtml(generatedAt)}. Local review only — this folder is ignored by git.</p>
${pairs.map((p, i) => pairBlock(p, config, i)).join('\n')}
<script>
document.addEventListener('input',function(e){var t=e.target;
if(t.dataset.target){document.querySelector('#'+t.dataset.target+' .top').style.opacity=t.value}
if(t.dataset.grid){document.getElementById(t.dataset.grid).classList.toggle('grid-on',t.checked)}});
</script>
</body></html>
`;
}
