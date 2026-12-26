function normalizeLabel(value?: string | null): string {
  return (value || '')
    .toLowerCase()
    .replace(/[—–\-·|/]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function collapseRepeatedWords(value: string): string {
  const parts = value.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  for (const word of parts) {
    const prev = out[out.length - 1];
    if (prev && normalizeLabel(prev) === normalizeLabel(word)) continue;
    out.push(word);
  }
  return out.join(' ');
}

export interface CleanArtworkLabels {
  /** Subtype label ONLY if it does not already repeat inside the artwork name */
  subtypeLabel: string | null;
  /** Concise variation / size count detail without duplicating title or subtype */
  detailLabel: string | null;
}

/**
 * Deduplicates artwork subtype and variation labels so titles like
 * "Lotus Pond — Signature" never repeat "SIGNATURE" on badges or subtitles.
 */
export function getCleanArtworkLabels(params: {
  artworkName: string;
  subtypeName?: string | null;
  variationLabel?: string | null;
  sizeCount?: number;
}): CleanArtworkLabels {
  const normName = normalizeLabel(params.artworkName);
  const rawSubtype = collapseRepeatedWords((params.subtypeName || '').trim());
  const normSubtype = normalizeLabel(rawSubtype);
  const rawVariation = collapseRepeatedWords((params.variationLabel || '').trim());

  const subtypeInName = Boolean(normSubtype && normName.includes(normSubtype));
  const subtypeLabel = rawSubtype && !subtypeInName ? rawSubtype : null;

  let detailLabel: string | null = null;

  if (rawVariation) {
    // Match patterns like "Signature (7 Sizes)" or "Signature — Signature (7 Sizes)"
    const sizeMatch = rawVariation.match(/\(\s*(\d+)\s+sizes?\s*\)/i);
    if (sizeMatch) {
      const count = Number(sizeMatch[1]);
      if (count > 0) {
        detailLabel = count === 1 ? '1 size available' : `${count} sizes available`;
      }
    } else {
      // Split on separators and drop any segment already appearing in artwork name or subtype
      const segments = rawVariation
        .split(/\s*[—–\-·|/]+\s*/)
        .map((s) => s.trim())
        .filter(Boolean);

      const seen = new Set<string>();
      const kept: string[] = [];
      for (const seg of segments) {
        let cleaned = seg;
        if (rawSubtype) {
          cleaned = cleaned
            .replace(new RegExp(`\\b${escapeRegExp(rawSubtype)}\\b`, 'gi'), '')
            .replace(/\s+/g, ' ')
            .trim();
        }
        const normSeg = normalizeLabel(cleaned);
        if (!normSeg) continue;
        if (normSeg === normSubtype || normSeg === normName) continue;
        if (normName.includes(normSeg)) continue;
        if (seen.has(normSeg)) continue;
        seen.add(normSeg);
        kept.push(cleaned);
      }
      if (kept.length > 0) {
        detailLabel = kept.join(' · ');
      }
    }
  } else if (params.sizeCount && params.sizeCount > 0) {
    detailLabel =
      params.sizeCount === 1 ? '1 size available' : `${params.sizeCount} sizes available`;
  }

  return { subtypeLabel, detailLabel };
}
