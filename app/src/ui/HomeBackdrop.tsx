import { useEffect, useState } from 'react';
import { loadModels } from '../game/models/models.js';
import { topDownOverview } from '../game/overview/topDownOverview.js';

const captured = Object.values(import.meta.glob<string>('../assets/city-overview.*', { eager: true, query: '?url', import: 'default' }))[0] ?? null;
let fallback: Promise<string | null> | null = null;

/** Until `npm run capture:overview` has written an image, Home draws the flat map instead. */
function flatMap(): Promise<string | null> {
  fallback ??= loadModels().then(() => new Promise((resolve) => topDownOverview().toBlob((blob) => resolve(blob ? URL.createObjectURL(blob) : null), 'image/png')));
  return fallback;
}

export function HomeBackdrop() {
  const [url, setUrl] = useState(captured);

  useEffect(() => {
    if (captured) return;
    let live = true;
    const timer = window.setTimeout(() => void flatMap().then((made) => live && setUrl(made)), 0);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, []);

  return <div className="home__backdrop">{url && <img src={url} alt="" />}</div>;
}
