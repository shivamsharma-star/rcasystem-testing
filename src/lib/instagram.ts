/**
 * Parses an Instagram Reel or Post URL into an official embeddable iframe URL,
 * and detects direct video URLs (.mp4 / .webm / .mov) for native muted mobile autoplay.
 */
export function parseInstagramReel(rawUrl: string): {
  isSpecificPost: boolean;
  isDirectVideo: boolean;
  embedUrl: string | null;
  canonicalUrl: string;
  shortcode: string | null;
} {
  const clean = (rawUrl || '').trim();
  if (!clean) {
    return {
      isSpecificPost: false,
      isDirectVideo: false,
      embedUrl: null,
      canonicalUrl: 'https://www.instagram.com/richa.chandrawanshi.arts?lqvp=MXR0MnAxNG15ajVhaA==',
      shortcode: null,
    };
  }

  const isDirectVideo = /\.(mp4|webm|mov)(\?.*)?$/i.test(clean) || clean.startsWith('data:video/');
  if (isDirectVideo) {
    return {
      isSpecificPost: false,
      isDirectVideo: true,
      embedUrl: null,
      canonicalUrl: clean,
      shortcode: null,
    };
  }

  // Matches both instagram.com/reel/CODE/ and instagram.com/<username>/reel/CODE/
  const match = clean.match(
    /instagram\.com\/(?:[A-Za-z0-9._]+\/)?(reel|reels|p|tv)\/([A-Za-z0-9_-]+)/i
  );
  if (match && match[2]) {
    const rawKind = match[1].toLowerCase();
    const shortcode = match[2];
    const kind = rawKind === 'p' ? 'p' : rawKind === 'tv' ? 'tv' : 'reel';
    return {
      isSpecificPost: true,
      isDirectVideo: false,
      embedUrl: `https://www.instagram.com/${kind}/${shortcode}/embed/captioned/`,
      canonicalUrl: `https://www.instagram.com/${kind}/${shortcode}/`,
      shortcode,
    };
  }

  return {
    isSpecificPost: false,
    isDirectVideo: false,
    embedUrl: null,
    canonicalUrl: clean,
    shortcode: null,
  };
}
