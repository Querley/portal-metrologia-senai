import React from 'react';
import { resolverUrlMidia } from '../utils/midiaUrl';

export function VideoAutoPlayMudo({
  src,
  poster,
  rotulo,
}: {
  src: string;
  poster?: string;
  rotulo: string;
}) {
  const srcResolvido = resolverUrlMidia(src) ?? src;
  const posterResolvido = resolverUrlMidia(poster);

  return (
    <video
      key={srcResolvido}
      ref={(el) => {
        if (el) {
          el.muted = true;
          el.defaultMuted = true;
        }
      }}
      src={srcResolvido}
      poster={posterResolvido}
      aria-label={rotulo}
      autoPlay
      muted
      loop
      playsInline
      controls
      preload="metadata"
      onLoadedMetadata={(e) => {
        const vid = e.currentTarget;
        vid.muted = true;
        void vid.play().catch(() => undefined);
      }}
      style={{
        width: '100%',
        height: '100%',
        objectFit: 'contain',
        backgroundColor: '#061f30',
        display: 'block',
      }}
    />
  );
}
