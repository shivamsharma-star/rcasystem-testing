import { NextResponse } from 'next/server';
import {
  getDriveAccessToken,
  invalidateDriveTokenCache,
  resolveGoogleDriveCredentials,
} from '@/lib/google/drive';

const FILE_ID_RE = /^[A-Za-z0-9_-]{10,120}$/;

const MAX_CACHEABLE_FILE_BYTES = 20 * 1024 * 1024; // 20 MB per file
const MAX_TOTAL_CACHE_BYTES = 50 * 1024 * 1024; // 50 MB total RAM cache
const CACHE_TTL_MS = 15 * 60 * 1000;

interface CachedDriveMedia {
  buffer: Buffer;
  contentType: string;
  expiresAt: number;
}

const mediaCache = new Map<string, CachedDriveMedia>();
let totalCachedBytes = 0;

function getCachedMedia(fileId: string): CachedDriveMedia | null {
  const entry = mediaCache.get(fileId);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    mediaCache.delete(fileId);
    totalCachedBytes -= entry.buffer.byteLength;
    return null;
  }
  // Refresh LRU order
  mediaCache.delete(fileId);
  mediaCache.set(fileId, entry);
  return entry;
}

function setCachedMedia(fileId: string, buffer: Buffer, contentType: string): void {
  if (buffer.byteLength === 0 || buffer.byteLength > MAX_CACHEABLE_FILE_BYTES) return;
  const existing = mediaCache.get(fileId);
  if (existing) {
    mediaCache.delete(fileId);
    totalCachedBytes -= existing.buffer.byteLength;
  }
  while (totalCachedBytes + buffer.byteLength > MAX_TOTAL_CACHE_BYTES && mediaCache.size > 0) {
    const oldestKey = mediaCache.keys().next().value;
    if (!oldestKey) break;
    const oldest = mediaCache.get(oldestKey);
    mediaCache.delete(oldestKey);
    if (oldest) totalCachedBytes -= oldest.buffer.byteLength;
  }
  mediaCache.set(fileId, {
    buffer,
    contentType,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
  totalCachedBytes += buffer.byteLength;
}

function parseByteRange(
  rangeHeader: string | null,
  totalLength: number
): { start: number; end: number } | null {
  if (!rangeHeader || !rangeHeader.startsWith('bytes=')) return null;
  const rawRange = rangeHeader.slice(6).split(',')[0].trim();
  const [startStr, endStr] = rawRange.split('-');
  if (startStr === '' && endStr) {
    const suffix = Number.parseInt(endStr, 10);
    if (!Number.isFinite(suffix) || suffix <= 0) return null;
    const start = Math.max(0, totalLength - suffix);
    return { start, end: totalLength - 1 };
  }
  const start = Number.parseInt(startStr, 10);
  if (!Number.isFinite(start) || start < 0 || start >= totalLength) return null;
  const parsedEnd = endStr ? Number.parseInt(endStr, 10) : totalLength - 1;
  const end = Number.isFinite(parsedEnd)
    ? Math.min(totalLength - 1, Math.max(start, parsedEnd))
    : totalLength - 1;
  return { start, end };
}

function serveFromCache(
  cached: CachedDriveMedia,
  rangeHeader: string | null,
  method: 'GET' | 'HEAD'
): NextResponse {
  const total = cached.buffer.byteLength;
  const baseHeaders: Record<string, string> = {
    'Content-Type': cached.contentType,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
  };

  const range = parseByteRange(rangeHeader, total);
  if (range) {
    const chunk = cached.buffer.subarray(range.start, range.end + 1);
    return new NextResponse(method === 'HEAD' ? null : new Uint8Array(chunk), {
      status: 206,
      headers: {
        ...baseHeaders,
        'Content-Range': `bytes ${range.start}-${range.end}/${total}`,
        'Content-Length': String(chunk.byteLength),
      },
    });
  }

  return new NextResponse(method === 'HEAD' ? null : new Uint8Array(cached.buffer), {
    status: 200,
    headers: {
      ...baseHeaders,
      'Content-Length': String(total),
    },
  });
}

function buildForwardHeaders(upstream: Response): Headers {
  const headers = new Headers();
  const contentType = upstream.headers.get('content-type') || 'application/octet-stream';
  headers.set('Content-Type', contentType);
  headers.set('Accept-Ranges', upstream.headers.get('accept-ranges') || 'bytes');
  headers.set('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');

  const contentLength = upstream.headers.get('content-length');
  if (contentLength) headers.set('Content-Length', contentLength);

  const contentRange = upstream.headers.get('content-range');
  if (contentRange) headers.set('Content-Range', contentRange);

  return headers;
}

function isFullFileResponse(upstream: Response): number | null {
  if (upstream.status === 200) {
    const len = Number.parseInt(upstream.headers.get('content-length') || '', 10);
    return Number.isFinite(len) && len > 0 && len <= MAX_CACHEABLE_FILE_BYTES ? len : null;
  }
  if (upstream.status === 206) {
    const cr = upstream.headers.get('content-range') || '';
    const m = cr.match(/^bytes\s+0-(\d+)\/(\d+)$/i);
    if (m) {
      const end = Number.parseInt(m[1], 10);
      const total = Number.parseInt(m[2], 10);
      if (end === total - 1 && total > 0 && total <= MAX_CACHEABLE_FILE_BYTES) {
        return total;
      }
    }
  }
  return null;
}

async function fetchDriveUpstream(
  fileId: string,
  rangeHeader: string | null,
  method: 'GET' | 'HEAD'
): Promise<Response | null> {
  const baseHeaders: Record<string, string> = {};
  if (rangeHeader) baseHeaders.Range = rangeHeader;

  // 1. Try authenticated Google Drive API v3 (supports private/domain/drive.file assets + Range streaming)
  try {
    let creds = await resolveGoogleDriveCredentials();
    if (creds) {
      let token = await getDriveAccessToken(creds);
      const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`;
      let res = await fetch(url, {
        method,
        headers: {
          ...baseHeaders,
          Authorization: `Bearer ${token}`,
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(15_000),
      });
      if (res.status === 401) {
        invalidateDriveTokenCache();
        creds = await resolveGoogleDriveCredentials();
        if (creds) {
          token = await getDriveAccessToken(creds);
          res = await fetch(url, {
            method,
            headers: {
              ...baseHeaders,
              Authorization: `Bearer ${token}`,
            },
            cache: 'no-store',
            signal: AbortSignal.timeout(15_000),
          });
        }
      }
      if (res.ok || res.status === 206) {
        return res;
      }
    }
  } catch {
    // Fall through to public Drive download endpoints
  }

  // 2. Fallback to public Google Drive direct download endpoints (for "anyone with link" files)
  const publicUrls = [
    `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download&confirm=t`,
    `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}&confirm=t`,
  ];

  for (const url of publicUrls) {
    try {
      const res = await fetch(url, {
        method,
        headers: {
          ...baseHeaders,
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        },
        redirect: 'follow',
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      });
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      // Skip Google's HTML virus-scan/login interstitial pages
      if ((res.ok || res.status === 206) && !ct.includes('text/html')) {
        return res;
      }
    } catch {
      // Try next public URL
    }
  }

  return null;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ fileId: string }> }
) {
  const { fileId } = await params;
  if (!FILE_ID_RE.test(fileId)) {
    return NextResponse.json({ error: 'Invalid Drive file ID' }, { status: 400 });
  }

  const rangeHeader = request.headers.get('range');
  const cached = getCachedMedia(fileId);
  if (cached) {
    return serveFromCache(cached, rangeHeader, 'GET');
  }

  const upstream = await fetchDriveUpstream(fileId, rangeHeader, 'GET');

  if (!upstream || !upstream.body) {
    return NextResponse.json(
      { error: 'Unable to load Google Drive media. Ensure Drive is connected or file sharing is enabled.' },
      { status: 404 }
    );
  }

  const headers = buildForwardHeaders(upstream);
  const cacheableLen = isFullFileResponse(upstream);
  if (cacheableLen) {
    const [clientStream, cacheStream] = upstream.body.tee();
    const contentType = headers.get('Content-Type') || 'application/octet-stream';
    void (async () => {
      try {
        const reader = cacheStream.getReader();
        const chunks: Uint8Array[] = [];
        let received = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            received += value.byteLength;
            if (received > MAX_CACHEABLE_FILE_BYTES) {
              await reader.cancel();
              return;
            }
            chunks.push(value);
          }
        }
        if (received > 0) {
          setCachedMedia(fileId, Buffer.concat(chunks), contentType);
        }
      } catch {
        // Ignore background cache fill failure
      }
    })();

    return new NextResponse(clientStream, {
      status: upstream.status,
      headers,
    });
  }

  return new NextResponse(upstream.body, {
    status: upstream.status,
    headers,
  });
}

export async function HEAD(
  request: Request,
  { params }: { params: Promise<{ fileId: string }> }
) {
  const { fileId } = await params;
  if (!FILE_ID_RE.test(fileId)) {
    return new NextResponse(null, { status: 400 });
  }

  const rangeHeader = request.headers.get('range');
  const cached = getCachedMedia(fileId);
  if (cached) {
    return serveFromCache(cached, rangeHeader, 'HEAD');
  }

  const upstream = await fetchDriveUpstream(fileId, rangeHeader, 'HEAD');
  if (!upstream) {
    return new NextResponse(null, { status: 404 });
  }

  return new NextResponse(null, {
    status: upstream.status,
    headers: buildForwardHeaders(upstream),
  });
}
