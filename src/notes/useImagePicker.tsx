// "Add image" (H11): opens the file dialog, stores the chosen pictures and
// hands them to the draft. The hidden input must stay mounted while the dialog
// is open. A draft that closes while a picture is still being read waits for
// it through `late()`, so a quick Close never drops the picture.
import { useEffect, useRef, type ChangeEvent } from 'react';
import rules from '../data/images.json';
import ui from '../data/ui.json';
import type { NoteImage } from '../store/model.ts';
import { toastStore } from '../store/toast.ts';
import { actions } from '../store/useNotes.ts';
import { readPicture } from './readPicture.ts';

const say = (text: string) => toastStore.getState().show(text, false);

async function storeAll(files: File[], room: number): Promise<NoteImage[]> {
  const stored: NoteImage[] = [];
  let problem = files.length > room ? ui.images.tooMany.replace('{n}', String(rules.maxPerNote)) : null;
  for (const file of files.slice(0, room)) {
    const picture = await readPicture(file).catch(() => null);
    if (!picture) {
      problem = ui.images.unreadable.replace('{mb}', String(Math.round(rules.maxFileBytes / 1_048_576)));
      continue;
    }
    const image = await actions()
      .addImage(picture)
      .catch(() => null);
    if (image) stored.push(image);
    else problem = ui.images.notSaved;
  }
  if (problem) say(problem);
  return stored;
}

export function useImagePicker(count: number, onAdd: (images: NoteImage[]) => void) {
  const input = useRef<HTMLInputElement>(null);
  const reading = useRef<Promise<NoteImage[]> | null>(null);
  const latest = useRef(onAdd);
  const mounted = useRef(true);
  useEffect(() => {
    latest.current = onAdd;
  });
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files ?? [])];
    e.target.value = ''; // the same file can be chosen again
    if (files.length === 0) return;
    const before = reading.current;
    const job = (async () => {
      const earlier = before ? await before : [];
      const stored = await storeAll(files, rules.maxPerNote - count - earlier.length);
      return [...earlier, ...stored];
    })();
    reading.current = job;
    void job.then((images) => {
      if (reading.current !== job) return; // a later choice carries these too
      reading.current = null;
      if (mounted.current && images.length) latest.current(images);
    });
  };

  return {
    open: () => input.current?.click(),
    /** Pictures chosen but not yet on the draft; null when there are none. */
    late: () => reading.current,
    input: (
      <input
        ref={input}
        type="file"
        accept={rules.types.join(',')}
        multiple
        hidden
        aria-label={ui.composer.addImage}
        onChange={onChange}
        data-testid="image-input"
      />
    ),
  };
}
