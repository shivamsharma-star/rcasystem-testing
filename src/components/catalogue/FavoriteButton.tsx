'use client';

import React, { useState } from 'react';
import { Heart } from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';

export function FavoriteButton({
  artworkId,
  className = '',
}: {
  artworkId: string;
  className?: string;
}) {
  const { favorites, toggleFavorite } = useAuth();
  const [busy, setBusy] = useState(false);
  const isFav = favorites.includes(artworkId);

  const handleClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (busy) return;
    setBusy(true);
    try {
      await toggleFavorite(artworkId);
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={busy}
      aria-label={isFav ? 'Remove from favourite artworks' : 'Save to favourite artworks'}
      title={isFav ? 'Saved in Favourites' : 'Save to Favourites'}
      aria-pressed={isFav}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--rca-border)] bg-[var(--rca-card)]/90 backdrop-blur-sm transition-all hover:scale-105 ${
        isFav ? 'text-[#9E2A2B] border-[#9E2A2B]/40' : 'text-[var(--rca-ink-secondary)] hover:text-[var(--rca-ink)]'
      } ${className}`}
    >
      <Heart className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} aria-hidden="true" />
    </button>
  );
}
