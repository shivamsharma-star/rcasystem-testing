import { NextResponse } from 'next/server';

const INSTAGRAM_PATH_RE = /^\/(reel|reels|p|tv)\/([A-Za-z0-9_-]+)/;
const INSTAGRAM_PROFILE_RE = /^\/([A-Za-z0-9._]+)\/?$/;
const IG_WEB_APP_ID = '936619743392459';

const BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9',
};

function decodeEscapedUrl(raw: string): string {
  return raw
    .replace(/\\u0026/gi, '&')
    .replace(/\\x26/gi, '&')
    .replace(/&amp;/gi, '&')
    .replace(/\\\//g, '/')
    .trim();
}

function extractMp4FromText(html: string): { mp4Url: string | null; posterUrl: string | null } {
  const videoPatterns: RegExp[] = [
    /"video_url"\s*:\s*"([^"]+)"/i,
    /"playback_url"\s*:\s*"([^"]+)"/i,
    /"video_versions"\s*:\s*\[\s*\{[^}]*"url"\s*:\s*"([^"]+)"/i,
    /"contentUrl"\s*:\s*"([^"]+\.mp4[^"]*)"/i,
    /<meta[^>]+property=["']og:video(?::secure_url)?["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:video(?::secure_url)?["']/i,
    /<video[^>]+src=["']([^"']+)["']/i,
    /(https?:\\?\/\\?\/[^"'\s<>]+\.mp4[^"'\s<>]*)/i,
  ];

  const posterPatterns: RegExp[] = [
    /"display_url"\s*:\s*"([^"]+)"/i,
    /"thumbnail_src"\s*:\s*"([^"]+)"/i,
    /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
  ];

  let mp4Url: string | null = null;
  for (const re of videoPatterns) {
    const match = html.match(re);
    if (match?.[1]) {
      const candidate = decodeEscapedUrl(match[1]);
      if (candidate.startsWith('https://') || candidate.startsWith('http://')) {
        mp4Url = candidate;
        break;
      }
    }
  }

  let posterUrl: string | null = null;
  for (const re of posterPatterns) {
    const match = html.match(re);
    if (match?.[1]) {
      const candidate = decodeEscapedUrl(match[1]);
      if (candidate.startsWith('https://') || candidate.startsWith('http://')) {
        posterUrl = candidate;
        break;
      }
    }
  }

  return { mp4Url, posterUrl };
}

function toStreamPayload(mp4Url: string | null, posterUrl: string | null) {
  if (!mp4Url) return { mp4Url: null, streamUrl: null, posterUrl };
  return {
    mp4Url,
    streamUrl: `/api/instagram/stream?url=${encodeURIComponent(mp4Url)}`,
    posterUrl,
  };
}

async function resolveShortcodeViaGraphql(
  shortcode: string
): Promise<{ mp4Url: string | null; posterUrl: string | null }> {
  const docIds = ['8845758582119845', '10015901848480474'];
  for (const docId of docIds) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const graphqlUrl = `https://www.instagram.com/graphql/query/?doc_id=${docId}&variables=${encodeURIComponent(
        JSON.stringify({ shortcode })
      )}`;
      const res = await fetch(graphqlUrl, {
        signal: controller.signal,
        headers: {
          ...BROWSER_HEADERS,
          Accept: 'application/json',
          'X-IG-App-ID': IG_WEB_APP_ID,
          Referer: `https://www.instagram.com/reel/${shortcode}/`,
        },
        cache: 'no-store',
      });
      clearTimeout(timer);
      if (!res.ok) continue;
      const text = await res.text();
      const extracted = extractMp4FromText(text);
      if (extracted.mp4Url) return extracted;
    } catch {
      // Try next source
    }
  }
  return { mp4Url: null, posterUrl: null };
}

async function resolveFromProfile(
  username: string,
  index: number
): Promise<{ mp4Url: string | null; posterUrl: string | null }> {
  if (!username || ['reel', 'reels', 'p', 'tv', 'explore', 'accounts'].includes(username)) {
    return { mp4Url: null, posterUrl: null };
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(
      `https://www.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(username)}`,
      {
        signal: controller.signal,
        headers: {
          ...BROWSER_HEADERS,
          Accept: 'application/json',
          'X-IG-App-ID': IG_WEB_APP_ID,
          Referer: `https://www.instagram.com/${username}/`,
        },
        cache: 'no-store',
      }
    );
    clearTimeout(timer);
    if (!res.ok) return { mp4Url: null, posterUrl: null };

    const json = (await res.json()) as {
      data?: {
        user?: {
          edge_owner_to_timeline_media?: {
            edges?: Array<{
              node?: {
                is_video?: boolean;
                video_url?: string;
                display_url?: string;
                shortcode?: string;
              };
            }>;
          };
        };
      };
    };

    const videoNodes = (json.data?.user?.edge_owner_to_timeline_media?.edges || [])
      .map((e) => e.node)
      .filter((n): n is NonNullable<typeof n> => Boolean(n && n.is_video));

    if (videoNodes.length === 0) return { mp4Url: null, posterUrl: null };
    const picked = videoNodes[index % videoNodes.length];
    if (picked.video_url) {
      return { mp4Url: picked.video_url, posterUrl: picked.display_url || null };
    }
    if (picked.shortcode) {
      return resolveShortcodeViaGraphql(picked.shortcode);
    }
    return { mp4Url: null, posterUrl: null };
  } catch {
    return { mp4Url: null, posterUrl: null };
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const target = searchParams.get('url') || '';
  const idxParam = Math.max(0, Number(searchParams.get('idx') || 0) || 0);

  let parsed: URL;
  try {
    parsed = new URL(target.trim());
  } catch {
    return NextResponse.json({ mp4Url: null, streamUrl: null, posterUrl: null });
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== 'instagram.com' && host !== 'www.instagram.com' && host !== 'm.instagram.com') {
    return NextResponse.json({ mp4Url: null, streamUrl: null, posterUrl: null });
  }

  const postMatch = parsed.pathname.match(INSTAGRAM_PATH_RE);
  if (postMatch) {
    const kind = postMatch[1];
    const shortcode = postMatch[2];

    const gqlResult = await resolveShortcodeViaGraphql(shortcode);
    if (gqlResult.mp4Url) {
      return NextResponse.json(toStreamPayload(gqlResult.mp4Url, gqlResult.posterUrl), {
        headers: { 'Cache-Control': 'public, s-maxage=900, stale-while-revalidate=1800' },
      });
    }

    const candidates = [
      `https://www.instagram.com/${kind}/${shortcode}/embed/captioned/`,
      `https://www.instagram.com/${kind}/${shortcode}/embed/`,
      `https://www.instagram.com/${kind}/${shortcode}/`,
    ];

    for (const candidateUrl of candidates) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        const response = await fetch(candidateUrl, {
          signal: controller.signal,
          headers: BROWSER_HEADERS,
          cache: 'no-store',
        });
        clearTimeout(timer);
        if (!response.ok) continue;

        const html = await response.text();
        const extracted = extractMp4FromText(html);
        if (extracted.mp4Url) {
          return NextResponse.json(toStreamPayload(extracted.mp4Url, extracted.posterUrl), {
            headers: { 'Cache-Control': 'public, s-maxage=900, stale-while-revalidate=1800' },
          });
        }
      } catch {
        // Fall through cleanly
      }
    }

    return NextResponse.json({ mp4Url: null, streamUrl: null, posterUrl: null });
  }

  const profileMatch = parsed.pathname.match(INSTAGRAM_PROFILE_RE);
  if (profileMatch?.[1]) {
    const profileRes = await resolveFromProfile(profileMatch[1], idxParam);
    if (profileRes.mp4Url) {
      return NextResponse.json(toStreamPayload(profileRes.mp4Url, profileRes.posterUrl), {
        headers: { 'Cache-Control': 'public, s-maxage=900, stale-while-revalidate=1800' },
      });
    }
  }

  return NextResponse.json({ mp4Url: null, streamUrl: null, posterUrl: null });
}
