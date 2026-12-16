import crypto from 'crypto';

const CAPTCHA_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CAPTCHA_TTL_MS = 10 * 60 * 1000;

function getCaptchaSecret(): string {
  return (
    process.env.CAPTCHA_SECRET ||
    process.env.FIREBASE_ADMIN_PRIVATE_KEY ||
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY ||
    'rca-studio-captcha-hmac-secret'
  );
}

function hashAnswer(answer: string, nonce: string): string {
  return crypto
    .createHmac('sha256', getCaptchaSecret())
    .update(`${nonce}:${answer.trim().toUpperCase()}`)
    .digest('hex');
}

function signPayload(encoded: string): string {
  return crypto.createHmac('sha256', getCaptchaSecret()).update(encoded).digest('base64url');
}

function buildCaptchaSvg(code: string): string {
  const chars = code.split('');
  const width = 190;
  const height = 58;

  const noiseLines = Array.from({ length: 6 }, (_, i) => {
    const x1 = Math.floor(Math.random() * 40);
    const y1 = Math.floor(Math.random() * height);
    const x2 = width - Math.floor(Math.random() * 40);
    const y2 = Math.floor(Math.random() * height);
    const stroke = i % 2 === 0 ? '#B8963E' : '#8B8579';
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-opacity="0.45" stroke-width="1.3" />`;
  }).join('');

  const noiseDots = Array.from({ length: 24 }, () => {
    const cx = Math.floor(Math.random() * width);
    const cy = Math.floor(Math.random() * height);
    return `<circle cx="${cx}" cy="${cy}" r="1.1" fill="#84681F" fill-opacity="0.45" />`;
  }).join('');

  const letters = chars
    .map((ch, idx) => {
      const x = 22 + idx * 31;
      const y = 37 + (idx % 2 === 0 ? -3 : 4);
      const rot = (idx % 2 === 0 ? -1 : 1) * (6 + ((idx * 5) % 10));
      const fill = idx % 2 === 0 ? '#111111' : '#735714';
      return `<text x="${x}" y="${y}" transform="rotate(${rot} ${x} ${y})" font-family="Georgia, serif" font-size="27" font-weight="700" fill="${fill}" letter-spacing="2">${ch}</text>`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <rect width="${width}" height="${height}" rx="3" fill="#FAF8F4" stroke="#C9C3B8" stroke-width="1"/>
    ${noiseLines}
    ${noiseDots}
    ${letters}
  </svg>`;
}

export function createCaptchaChallenge(): { token: string; imageDataUrl: string } {
  let code = '';
  for (let i = 0; i < 5; i += 1) {
    code += CAPTCHA_ALPHABET[crypto.randomInt(0, CAPTCHA_ALPHABET.length)];
  }
  const nonce = crypto.randomBytes(8).toString('hex');
  const exp = Date.now() + CAPTCHA_TTL_MS;
  const payload = {
    nonce,
    exp,
    hash: hashAnswer(code, nonce),
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = signPayload(encoded);
  const svg = buildCaptchaSvg(code);
  const imageDataUrl = `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;

  return {
    token: `${encoded}.${sig}`,
    imageDataUrl,
  };
}

export function verifyCaptchaChallenge(token: string | undefined, input: string | undefined): boolean {
  if (!token || !input || !token.includes('.')) return false;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return false;

  const expectedSig = signPayload(encoded);
  try {
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;

    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      nonce?: string;
      exp?: number;
      hash?: string;
    };
    if (!payload.nonce || !payload.exp || !payload.hash) return false;
    if (Date.now() > payload.exp) return false;

    const candidateHash = hashAnswer(input, payload.nonce);
    const ha = Buffer.from(candidateHash, 'utf8');
    const hb = Buffer.from(payload.hash, 'utf8');
    return ha.length === hb.length && crypto.timingSafeEqual(ha, hb);
  } catch {
    return false;
  }
}
