// The pictures of a note, above its title. One picture shows whole; more form
// a two-column grid. Width and height are known before the bytes load, so the
// masonry never jumps. In a draft each picture has a Remove button (H11).
import { useEffect, useState } from 'react';
import ui from '../data/ui.json';
import type { NoteImage } from '../store/model.ts';
import { actions } from '../store/useNotes.ts';
import { IconButton } from '../ui/IconButton.tsx';
import styles from './NoteImages.module.css';

type Props = {
  images: NoteImage[] | undefined;
  place: 'card' | 'draft';
  onRemove?: (id: string) => void;
};

export function NoteImages({ images, place, onRemove }: Props) {
  if (!images?.length) return null;
  return (
    <div className={styles.images} data-place={place} data-count={images.length} data-testid="note-images">
      {images.map((image, i) => {
        const name = image.alt ?? ui.images.alt.replace('{i}', String(i + 1)).replace('{n}', String(images.length));
        return (
          <div key={image.id} className={styles.frame}>
            <Picture image={image} alt={name} />
            {onRemove && (
              <IconButton
                icon="delete"
                label={ui.images.remove.replace('{name}', name)}
                size="small"
                className={styles.remove}
                onClick={() => onRemove(image.id)}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function Picture({ image, alt }: { image: NoteImage; alt: string }) {
  const [src, setSrc] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    void actions()
      .imageUrl(image.id)
      .catch(() => null)
      .then((url) => live && setSrc(url));
    return () => {
      live = false;
    };
  }, [image.id]);
  const box = { aspectRatio: `${image.width} / ${image.height}` };
  if (!src) {
    return (
      <div className={styles.waiting} style={box}>
        {src === null && ui.images.missing}
      </div>
    );
  }
  return (
    <img
      className={styles.picture}
      style={box}
      src={src}
      alt={alt}
      width={image.width}
      height={image.height}
      draggable={false}
      onError={() => setSrc(null)}
    />
  );
}
