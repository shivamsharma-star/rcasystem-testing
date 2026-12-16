import { NextResponse } from 'next/server';
import { getDriveAccessToken, resolveGoogleDriveCredentials } from '@/lib/google/drive';

const FILE_ID_RE = /^[A-Za-z0-9_-]{10,120}$/;

function buildForwardHeaders(upstream: Response): Headers {
  const headers = new Headers();
  const contentType = upstream.headers.get('content-type') || 'application/octet-stream';
  headers.set('Content-Type', contentType);
  headers.set('Accept-Ranges', upstream.headers.get('accept-ranges') || 'bytes');
  headers.set('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');

  const contentLength = upstream.headers.get('content-length');
  if (contentLength) headers.set('Content-Length', contentLength);

  const contentRange = upstream.headers.get('content-range');
  if (contentRange) headers.set('Content-Range', contentRange);

  return headers;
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
    const creds = await resolveGoogleDriveCredentials();
    if (creds) {
      const token = await getDriveAccessToken(creds);
      const res = await fetch(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`,
        {
          method,
          headers: {
            ...baseHeaders,
            Authorization: `Bearer ${token}`,
          },
          cache: 'no-store',
        }
      );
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
  const upstream = await fetchDriveUpstream(fileId, rangeHeader, 'GET');

  if (!upstream) {
    return NextResponse.json(
      { error: 'Unable to load Google Drive media. Ensure Drive is connected or file sharing is enabled.' },
      { status: 404 }
    );
  }

  return new NextResponse(upstream.body, {
    status: upstream.status,
    headers: buildForwardHeaders(upstream),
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
  const upstream = await fetchDriveUpstream(fileId, rangeHeader, 'HEAD');
  if (!upstream) {
    return new NextResponse(null, { status: 404 });
  }

  return new NextResponse(null, {
    status: upstream.status,
    headers: buildForwardHeaders(upstream),
  });
}
