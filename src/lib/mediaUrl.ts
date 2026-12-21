/**
 * Extracts a Google Drive file ID from common Drive URLs:
 * - /api/media/drive/<id>
 * - https://lh3.googleusercontent.com/d/<id>
 * - https://drive.google.com/file/d/<id>/view
 * - https://drive.google.com/uc?export=download&id=<id>
 * - https://drive.usercontent.google.com/download?id=<id>
 */
export function extractGoogleDriveFileId(rawUrl: string | null | undefined): string | null {
  const clean = (rawUrl || '').trim();
  if (!clean) return null;

  const localProxyMatch = clean.match(/^\/api\/media\/drive\/([A-Za-z0-9_-]{10,120})(?:\?.*)?$/);
  if (localProxyMatch?.[1]) return localProxyMatch[1];

  const lh3Match = clean.match(/lh3\.googleusercontent\.com\/d\/([A-Za-z0-9_-]{10,120})/i);
  if (lh3Match?.[1]) return lh3Match[1];

  const filePathMatch = clean.match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]{10,120})/i);
  if (filePathMatch?.[1]) return filePathMatch[1];

  const queryIdMatch = clean.match(
    /(?:drive\.google\.com|drive\.usercontent\.google\.com)\/[^\s]*[?&]id=([A-Za-z0-9_-]{10,120})/i
  );
  if (queryIdMatch?.[1]) return queryIdMatch[1];

  return null;
}

/**
 * Normalizes Google Drive image/video URLs to the same-origin `/api/media/drive/<fileId>`
 * streaming proxy so images and Range-streamed videos always load reliably in browsers.
 */
export function resolveMediaUrl(rawUrl: string | null | undefined): string {
  const clean = (rawUrl || '').trim();
  if (!clean) return '';
  const driveId = extractGoogleDriveFileId(clean);
  if (driveId) {
    return `/api/media/drive/${driveId}`;
  }
  return clean;
}

const LEGACY_OR_DEFAULT_LOGOS = new Set([
  '/api/media/drive/1X6bNUw92dp3CbQyDhnd5SrTdJjf9lyJS',
  '/images/rca-logo-crest.svg',
  '/images/rca-logo-light.png',
  '/images/rca-logo-dark.png',
  '/logo.png',
]);

export interface ResolvedBrandLogo {
  isCustom: boolean;
  lightSrc: string;
  darkSrc: string;
}

/**
 * Hybrid brand logo resolver:
 * - Uses the processed transparent local RCA lockup variants for light & dark surfaces
 *   when no custom logo is set in Firebase (or while still pointing to the old placeholder).
 * - Automatically switches to any new logo URL uploaded in Admin / Firebase.
 */
export function resolveBrandLogo(rawUrl: string | null | undefined): ResolvedBrandLogo {
  const resolved = resolveMediaUrl(rawUrl);
  if (!resolved || LEGACY_OR_DEFAULT_LOGOS.has(resolved)) {
    return {
      isCustom: false,
      lightSrc: '/images/rca-logo-light.png',
      darkSrc: '/images/rca-logo-dark.png',
    };
  }
  return {
    isCustom: true,
    lightSrc: resolved,
    darkSrc: resolved,
  };
}
