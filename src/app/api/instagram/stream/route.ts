import { NextResponse } from 'next/server';

const ALLOWED_CDN_HOSTS = [
  /\.cdninstagram\.com$/i,
  /\.fbcdn\.net$/i,
  /^instagram\.[a-z0-9-]+\.fna\.fbcdn\.net$/i,
];

function isAllowedMediaUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    if (!ALLOWED_CDN_HOSTS.some((re) => re.test(host))) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawUrl = searchParams.get('url') || '';
  const target = isAllowedMediaUrl(rawUrl);

  if (!target) {
    return NextResponse.json({ error: 'Invalid media host' }, { status: 400 });
  }

  const upstreamHeaders: Record<string, string> = {
    'User-Agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    Accept: '*/*',
    Referer: 'https://www.instagram.com/',
  };

  const rangeHeader = request.headers.get('range');
  if (rangeHeader) {
    upstreamHeaders.Range = rangeHeader;
  }

  try {
    const upstream = await fetch(target.toString(), {
      headers: upstreamHeaders,
      cache: 'no-store',
    });

    if (!upstream.ok && upstream.status !== 206) {
      return NextResponse.json(
        { error: `Upstream returned ${upstream.status}` },
        { status: upstream.status }
      );
    }

    const resHeaders = new Headers();
    resHeaders.set('Content-Type', upstream.headers.get('content-type') || 'video/mp4');
    resHeaders.set('Accept-Ranges', upstream.headers.get('accept-ranges') || 'bytes');
    resHeaders.set('Cache-Control', 'public, max-age=1800');

    const contentLength = upstream.headers.get('content-length');
    if (contentLength) resHeaders.set('Content-Length', contentLength);

    const contentRange = upstream.headers.get('content-range');
    if (contentRange) resHeaders.set('Content-Range', contentRange);

    return new NextResponse(upstream.body, {
      status: upstream.status,
      headers: resHeaders,
    });
  } catch {
    return NextResponse.json({ error: 'Video stream proxy failed' }, { status: 502 });
  }
}
