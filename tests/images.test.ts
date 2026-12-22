import { describe, expect, it } from 'vitest';
import type { Seed } from '../src/data/seed.ts';
import { fitWithin, usedImages, withImages, withoutImage, type Picture } from '../src/store/images.ts';
import { memoryStorage } from '../src/store/memory.ts';
import { createNotesStore } from '../src/store/notesStore.ts';
import { facets, readQuery, search } from '../src/notes/search.ts';
import { note } from './fixtures/notes.ts';

const seed: Seed = { labels: [], notes: [{ title: 'Seeded', text: 'one' }] };
const picture: Picture = { bytes: new Uint8Array([1, 2, 3]).buffer, type: 'image/png', width: 30, height: 20 };
const img = (id: string) => ({ id, width: 3, height: 2 });

function open(storage = memoryStorage(), now = '2026-02-01T10:00:00.000Z') {
  let n = 0;
  const s = createNotesStore({
    open: async () => storage,
    memory: () => memoryStorage(),
    channel: null,
    seed,
    now: () => new Date(now),
    newImageId: () => `img-${++n}`,
  });
  return { s, storage };
}

describe('picture helpers', () => {
  it('scales the longer side down to the limit and never up', () => {
    expect(fitWithin(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(300, 9000, 1600)).toEqual({ width: 53, height: 1600 });
    expect(fitWithin(20, 10, 1600)).toEqual({ width: 20, height: 10 });
    expect(fitWithin(5000, 1, 1600)).toEqual({ width: 1600, height: 1 });
  });

  it('keeps "no pictures" as undefined, so adding and removing one leaves the note unchanged', () => {
    const one = withImages(undefined, [img('a')], 6);
    expect(one).toEqual([img('a')]);
    expect(withoutImage(one, 'a')).toBeUndefined();
    expect(withImages([img('a')], [img('b'), img('c')], 2)).toEqual([img('a'), img('b')]);
  });
});

describe('pictures in the notes store', () => {
  it('a note with only a picture is kept, stores a reference and undoes in one step', async () => {
    const { s, storage } = open();
    await s.getState().init();
    const image = await s.getState().addImage(picture);
    const id = await s.getState().create({ title: '', body: { kind: 'text', text: '' }, images: [image] });
    expect(id).not.toBeNull();
    const saved = (await storage.read()).notes.find((n) => n.id === id);
    expect(saved?.images).toEqual([{ id: 'img-1', width: 30, height: 20 }]);
    expect(JSON.stringify(storage.log)).not.toContain('bytes');
    expect(new Uint8Array((await storage.getImage('img-1'))!.bytes)).toEqual(new Uint8Array([1, 2, 3]));
    await s.getState().undo();
    expect(s.getState().snapshot?.notes.some((n) => n.id === id)).toBe(false);
  });

  it('adding a picture to a note is a content edit; undo takes it off again', async () => {
    const storage = memoryStorage({ notes: [note('n1')], labels: [] });
    const { s } = open(storage);
    await s.getState().init();
    await s.getState().patch('n1', { images: [img('a')] });
    expect(s.getState().snapshot?.notes[0]).toMatchObject({ images: [img('a')], updatedAt: '2026-02-01T10:00:00.000Z' });
    await s.getState().undo();
    expect(s.getState().snapshot?.notes[0]?.images).toBeUndefined();
    expect(s.getState().snapshot?.notes[0]?.updatedAt).toBe(note('n1').updatedAt);
  });

  it('start-up drops old pictures no note shows, but keeps used and recent ones', async () => {
    const storage = memoryStorage({ notes: [note('n1', { images: [img('used')] })], labels: [] });
    const old = '2026-01-01T00:00:00.000Z';
    await storage.putImage({ ...picture, id: 'used', at: old });
    await storage.putImage({ ...picture, id: 'orphan', at: old });
    await storage.putImage({ ...picture, id: 'draft', at: '2026-02-01T09:59:00.000Z' });
    const { s } = open(storage);
    await s.getState().init();
    await expect.poll(() => storage.getImage('orphan')).toBeUndefined();
    expect(await storage.getImage('used')).toBeDefined();
    expect(await storage.getImage('draft')).toBeDefined();
    expect(usedImages(s.getState().snapshot!)).toEqual(new Set(['used']));
  });

  it('a copy shares the picture, and Reset demo clears the bytes', async () => {
    const { s, storage } = open();
    await s.getState().init();
    const image = await s.getState().addImage(picture);
    const id = (await s.getState().create({ title: 'Pic', body: { kind: 'text', text: '' }, images: [image] }))!;
    const [copy] = await s.getState().copyMany([id]);
    expect(s.getState().snapshot?.notes.find((n) => n.id === copy)?.images).toEqual([image]);
    expect(await s.getState().imageUrl(image.id)).toMatch(/^blob:/);
    await s.getState().reset();
    expect(await storage.getImage(image.id)).toBeUndefined();
    expect(await s.getState().imageUrl(image.id)).toBeNull();
  });
});

it('search filters by Images and offers the type only when a note has one', () => {
  const notes = [note('plain'), note('pic', { images: [img('a')] })];
  expect(search(notes, [], readQuery(new URLSearchParams('type=images'))).map((n) => n.id)).toEqual(['pic']);
  expect(facets(notes, [], []).types).toEqual(['images']);
  expect(facets([note('plain')], [], []).types).toEqual([]);
});
