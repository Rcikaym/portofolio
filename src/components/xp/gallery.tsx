import NextImage from "next/image";
import { useEffect, useRef, useState } from "react";

type Photo = { id: number; url: string; width: number; height: number };

export function usePhotos() {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const urls = useRef(new Set<string>());
  const sequence = useRef({ id: 0 });
  const saving = useRef(false);
  const [lastCapture, setLastCapture] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    const owned = urls.current;
    const session = sequence.current;
    return () => {
      session.id++;
      owned.forEach(url => URL.revokeObjectURL(url));
      owned.clear();
    };
  }, []);
  useEffect(() => {
    for (const url of urls.current) {
      if (!photos.some(p => p.url === url)) {
        URL.revokeObjectURL(url);
        urls.current.delete(url);
      }
    }
  }, [photos]);

  function save(frame: HTMLCanvasElement) {
    if (saving.current) return;
    const id = ++sequence.current.id;
    saving.current = true;
    setBusy(true);
    frame.toBlob(blob => {
      if (sequence.current.id !== id) return;
      saving.current = false;
      setBusy(false);
      if (!blob) return setMessage("Photo failed. Try a lower resolution.");
      const url = URL.createObjectURL(blob);
      urls.current.add(url);
      const photo = { id, url, width: frame.width, height: frame.height };
      setPhotos(list => [photo, ...list].slice(0, 12));
      setLastCapture(id);
      setMessage(`Saved photo ${id} to session gallery`);
    }, "image/png");
  }
  return { photos, save, busy, message, lastCapture, remove: (id: number) => setPhotos(list => list.filter(p => p.id !== id)) };
}

export function Gallery({ photos, remove }: Pick<ReturnType<typeof usePhotos>, "photos" | "remove">) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, select] = useState<number>();
  const index = photos.findIndex(p => p.id === selected);
  const photo = photos[index];
  const actions = (p: Photo) => <>
    <a href={p.url} download={`capture-${p.id}.png`}>Save</a>
    <button type="button" onClick={() => {
      if (selected === p.id) {
        select((photos[index + 1] ?? photos[index - 1])?.id);
        if (photos.length === 1) dialog.current?.close();
      }
      remove(p.id);
    }}>Delete</button>
  </>;
  return <>
    {photos.length > 0 && <div className="xp-cam__strip" role="list" aria-label="Captured photos">
      {photos.map(p => <figure className="xp-cam__shot" key={p.id} role="listitem">
        <button className="xp-photo-open" onClick={() => { select(p.id); dialog.current?.showModal(); }}>
          <NextImage unoptimized width={96} height={54} src={p.url} alt={`Capture ${p.id}`} />
        </button>
        <figcaption>{actions(p)}</figcaption>
      </figure>)}
    </div>}
    <dialog className="xp-photo" ref={dialog} aria-label="Photo preview" onClose={() => select(undefined)}>
      {photo && <>
        <div className="xp-paint__fonts-title">Photo {photo.id} · {photo.width}×{photo.height}
          <button aria-label="Close preview" onClick={() => dialog.current?.close()}>✕</button>
        </div>
        <NextImage unoptimized src={photo.url} width={photo.width} height={photo.height} alt={`Photo ${photo.id}`} />
        <div className="xp-cam__toolbar">
          <button className="cmd" disabled={index === 0} onClick={() => select(photos[index - 1].id)}>Previous</button>
          <button className="cmd" disabled={index === photos.length - 1} onClick={() => select(photos[index + 1].id)}>Next</button>
          {actions(photo)}
        </div>
      </>}
    </dialog>
  </>;
}
