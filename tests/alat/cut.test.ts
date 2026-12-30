// The silent film: how it is cut from a recording, and that the committed file
// is the one its plan and its measurements describe.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { keyName } from '../../alat/video/act.ts';
import { cutCommand, stillHtml } from '../../alat/video/cut.ts';
import { validateVideo } from '../../alat/video/plan.ts';
import type { VideoConfig } from '../../alat/video/plan.ts';

const shipped = JSON.parse(readFileSync('alat/video/round1.json', 'utf8')) as VideoConfig;
const film = shipped.film!;
const config: VideoConfig = {
  ...shipped,
  scenes: [
    { id: 'a', phase: 'desktop', path: '/', seconds: 4, sari: 'One <b> & two.', steps: [] },
    { id: 'b', phase: 'desktop', path: '/about', seconds: 5, sari: 'Two.', steps: [] },
    { id: 'z', phase: 'card', path: '/', seconds: 3, sari: 'End.', steps: [] },
  ],
};
const marks = [
  { id: 'a', file: 'desktop.webm', start: 2.5, seconds: 4, stopped: 15.25 },
  { id: 'b', file: 'desktop.webm', start: 9.75, seconds: 5, stopped: 15.25 },
];

describe('film from a recording', () => {
  it('cuts each scene at its own mark, moved by the time before the first frame, and adds no sound', () => {
    const command = cutCommand(config, film, marks);
    expect(command).toContain('15.25 - $1');
    expect(command).toContain('-itsoffset $shift -i desktop.webm');
    expect(command).toContain('trim=start=2.500:duration=4');
    expect(command).toContain('trim=start=9.750:duration=5');
    expect(command).toContain('-t 3 -i still-z.png');
    expect(command).toContain('concat=n=3:v=1:a=0');
    expect(command).not.toMatch(/setpts=(?!PTS-STARTPTS)/); // never sped up
    expect(() => cutCommand(config, film, marks.slice(0, 1))).toThrow(/b is not in the recording/);
    expect(() => cutCommand(config, film, [marks[0]!, { ...marks[1]!, file: 'mobile.webm' }])).toThrow(/one recording/);
    expect(() => cutCommand(config, film, marks.map(({ stopped: _, ...m }) => m))).toThrow(/when it stopped/);
  });

  it('writes the caption as text, and the event label and both addresses on the end card', () => {
    expect(stillHtml(film, config.scenes[0]!, true, 'label')).toContain('One &lt;b> &amp; two.');
    const card = stillHtml(film, config.scenes[2]!, false, 'the event label');
    for (const words of ['End.', 'the event label', ...film.links]) expect(card).toContain(words);
    expect(['Control+z', 'Shift+J', 'Escape'].map(keyName)).toEqual(['Ctrl + Z', 'Shift + J', 'Escape']);
  });
});

describe('the committed film', () => {
  it('is the file that was measured, as planned, silent, under the size limit and linked from the README', () => {
    expect(validateVideo(shipped)).toEqual([]);
    const jana = JSON.parse(readFileSync('video/JANA.json', 'utf8'));
    const bytes = readFileSync(film.file);
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(jana.sha256_mp4);
    expect(bytes.length).toBeLessThan(film.maxBytes);
    expect(jana.suara).toEqual({ penjana: 'tiada' });
    expect(jana.ukur).toMatchObject({ lebar: film.width, tinggi: film.height, bingkai_sesaat: film.fps });
    const planned = shipped.scenes.reduce((sum, s) => sum + s.seconds, 0);
    expect(Math.abs(jana.ukur.tempoh_video - planned)).toBeLessThan(0.1);
    expect(jana.babak).toEqual(shipped.scenes.map((s) => ({ id: s.id, saat: s.seconds, sari: s.sari })));
    expect(readFileSync('README.md', 'utf8')).toContain(`href="${film.file}"`);
  });
});
