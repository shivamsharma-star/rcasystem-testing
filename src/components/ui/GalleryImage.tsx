'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image, { type ImageProps } from 'next/image';
import { resolveMediaUrl } from '@/lib/mediaUrl';

export function GalleryImage({ className = '', alt, src, unoptimized, ...props }: ImageProps) {
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const normalizedSrc = typeof src === 'string' ? resolveMediaUrl(src) : src;
  const safeSrc = normalizedSrc || '/images/gallery-hero.svg';
  const resolvedSrc = errored ? '/images/gallery-hero.svg' : safeSrc;
  const isRemote =
    typeof resolvedSrc === 'string' &&
    (/^https?:\/\//i.test(resolvedSrc) || resolvedSrc.startsWith('/api/media/'));

  useEffect(() => {
    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      setLoaded(true);
      return;
    }
    const timer = window.setTimeout(() => setLoaded(true), 600);
    return () => window.clearTimeout(timer);
  }, [resolvedSrc]);

  return (
    <>
      {!loaded && <span aria-hidden="true" className="absolute inset-0 rca-shimmer" />}
      <Image
        ref={imgRef}
        {...props}
        src={resolvedSrc}
        alt={alt}
        unoptimized={unoptimized ?? isRemote}
        onLoad={(e) => {
          setLoaded(true);
          props.onLoad?.(e);
        }}
        onError={(e) => {
          setErrored(true);
          setLoaded(true);
          props.onError?.(e);
        }}
        className={`${className} transition-opacity duration-500 ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </>
  );
}
