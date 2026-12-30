#!/usr/bin/env node
// Turns a recording into the silent film in video/demo.mp4 (ADR 0071): the
// caption strips and the end card, the ffmpeg command that cuts the scenes
// together, and the measurements of the finished file in video/JANA.json.
// Usage: node alat/video/cut.ts --config alat/video/round1.json   (measure; needs ffprobe)

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Browser } from '@playwright/test';
import type { Mark } from './film.ts';
import type { FilmConfig, Scene, VideoConfig } from './plan.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (path: string) => readFileSync(join(ROOT, path));

const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;');

/** One still per scene: the caption under the app, or the whole frame when nothing was recorded for the scene. */
export function stillHtml(film: FilmConfig, scene: Scene, recorded: boolean, label: string): string {
  const face = (weight: number) =>
    `@font-face{font-family:F;font-weight:${weight};src:url(data:font/woff2;base64,${read(`${film.fontDir}/roboto-latin-${weight}-normal.woff2`).toString('base64')})}`;
  const style =
    `<style>${face(400)}${face(500)}*{margin:0;box-sizing:border-box}` +
    `body{width:${film.width}px;font-family:F;color:${film.ink};background:${film.paper}}` +
    `.strip{height:${film.stripPx}px;display:flex;align-items:center;padding:0 48px;font-size:${film.fontPx}px;font-weight:500;border-top:2px solid ${film.line}}` +
    `.card{height:${film.height}px;display:flex;flex-direction:column;justify-content:center;padding:0 160px}` +
    `.card img{width:150px}h1{font-size:120px;font-weight:500;margin:24px 0 8px}p{font-size:44px;line-height:1.5}small{font-size:30px;margin-top:56px}</style>`;
  if (recorded) return `${style}<div class="strip">${escape(scene.sari)}</div>`;
  const logo = read('brand/logo.svg').toString('base64');
  const lines = [scene.sari, ...film.links].map((l) => `<p>${escape(l)}</p>`).join('');
  return `${style}<div class="card"><img src="data:image/svg+xml;base64,${logo}"><h1>${escape(film.title)}</h1>${lines}<small>${escape(label)}</small></div>`;
}

export async function drawStills(browser: Browser, config: VideoConfig, film: FilmConfig, outDir: string): Promise<void> {
  const label = (JSON.parse(read('src/data/label.json').toString('utf8')) as { text: string }).text;
  const page = await browser.newPage({ viewport: { width: film.width, height: film.height } });
  for (const scene of config.scenes) {
    const recorded = config.phases[scene.phase]?.engine !== 'none';
    await page.setContent(stillHtml(film, scene, recorded, label));
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const wide = await page.evaluate(() => document.documentElement.scrollWidth);
    const tall = await page.evaluate(() => document.querySelector('div')!.scrollHeight);
    const height = recorded ? film.stripPx : film.height;
    if (wide > film.width || tall > height) throw new Error(`film: the text of ${scene.id} does not fit`);
    await page.screenshot({ path: join(outDir, `still-${scene.id}.png`), clip: { x: 0, y: 0, width: film.width, height } });
  }
  await page.close();
}

/** Cuts every scene at its own mark, so page loads between scenes fall out; the speed is never changed. */
export function cutCommand(config: VideoConfig, film: FilmConfig, marks: Mark[]): string {
  const files = [...new Set(marks.map((m) => m.file))];
  if (files.length !== 1) throw new Error('film: scenes must come from one recording');
  // The clock starts before the first frame. Both stop together, so the difference in length is the shift.
  const stopped = marks[0]?.stopped;
  if (stopped === undefined) throw new Error('film: the recording does not say when it stopped');
  const shift = `shift=$(ffprobe -v error -show_entries format=duration -of csv=p=0 ${files[0]} | awk '{printf "%.3f", ${stopped} - $1}')`;
  const inputs = [`-itsoffset $shift -i ${files[0]}`];
  const parts: string[] = [];
  config.scenes.forEach((scene, n) => {
    if (config.phases[scene.phase]?.engine === 'none') {
      inputs.push(`-loop 1 -framerate ${film.fps} -t ${scene.seconds} -i still-${scene.id}.png`);
      parts.push(`[${n + 1}:v]format=yuv420p,setsar=1[s${n}]`);
      return;
    }
    const mark = marks.find((m) => m.id === scene.id);
    if (!mark) throw new Error(`film: ${scene.id} is not in the recording`);
    inputs.push(`-i still-${scene.id}.png`);
    parts.push(
      `[0:v]fps=${film.fps},trim=start=${mark.start.toFixed(3)}:duration=${scene.seconds},setpts=PTS-STARTPTS,` +
        `pad=${film.width}:${film.height}:0:0[a${n}];[a${n}][${n + 1}:v]overlay=0:${film.height - film.stripPx},format=yuv420p,setsar=1[s${n}]`,
    );
  });
  const joined = config.scenes.map((_, n) => `[s${n}]`).join('');
  const graph = `${parts.join(';')};${joined}concat=n=${config.scenes.length}:v=1:a=0[v]`;
  return (
    `${shift}\necho "the first frame comes $shift s after the clock"\nffmpeg -v error -y ${inputs.join(' ')} -filter_complex "${graph}" -map "[v]" -r ${film.fps} ` +
    `-c:v libx264 -preset slow -crf ${film.crf} -pix_fmt yuv420p -movflags +faststart ${basename(film.file)}`
  );
}

function measure(config: VideoConfig, film: FilmConfig): void {
  const probe = JSON.parse(
    execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,width,height,avg_frame_rate:format=duration', '-of', 'json', join(ROOT, film.file)], {
      encoding: 'utf8',
    }),
  ) as { streams: { codec_type: string; width: number; height: number; avg_frame_rate: string }[]; format: { duration: string } };
  const [picture] = probe.streams;
  if (!picture || probe.streams.length !== 1 || picture.codec_type !== 'video') throw new Error('film: expected one picture track and no sound');
  const bytes = read(film.file);
  const jana = {
    enjin: 'alat/video/cut.ts',
    mp4: film.file,
    sha256_mp4: createHash('sha256').update(bytes).digest('hex'),
    bait_mp4: bytes.length,
    ukur: { tempoh_video: Number(probe.format.duration), lebar: picture.width, tinggi: picture.height, bingkai_sesaat: Number(picture.avg_frame_rate.split('/')[0]) },
    suara: { penjana: 'tiada' },
    babak: config.scenes.map((s) => ({ id: s.id, saat: s.seconds, sari: s.sari })),
  };
  writeFileSync(join(ROOT, 'video/JANA.json'), `${JSON.stringify(jana, null, 1)}\n`);
  console.log(`film: ${jana.ukur.tempoh_video} s, ${jana.bait_mp4} bytes, no sound -> video/JANA.json`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const at = process.argv.indexOf('--config');
  const file = process.argv[at + 1];
  if (at === -1 || !file) throw new Error('film: --config <file> is required');
  const config = JSON.parse(readFileSync(resolve(file), 'utf8')) as VideoConfig;
  if (!config.film) throw new Error(`film: ${file} has no "film" block`);
  measure(config, config.film);
}
