import { createPool } from '../server/pool.mjs';
import { createPostgresRateLimiter } from '../server/rate-limiter.mjs';
import { createCampaignStore } from '../server/store.mjs';
import { validateSubmission } from '../server/validate.mjs';

const JSON_HEADERS = Object.freeze({
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'private, no-store',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer'
});

function json(status, body) {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

const MAX_BODY_BYTES = 32 * 1024;
const RATE_LIMIT_SCOPE = 'campaign:vira-serie:submit';
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;
const RATE_LIMIT_MAX = 10;

let cachedPool = null;
function getPool() {
  if (!cachedPool) cachedPool = createPool();
  return cachedPool;
}

export async function handleRequest(request) {
  const url = new URL(request.url);
  if (request.method === 'GET' && url.pathname === '/api/health') return json(200, { ok: true });
  if (url.pathname !== '/api/submit') return json(404, { error: 'not_found' });
  if (request.method !== 'POST') return json(405, { error: 'method_not_allowed' });

  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) return json(413, { error: 'request_too_large' });
  let body;
  try { body = JSON.parse(raw); } catch { return json(400, { error: 'invalid_json' }); }

  // Honeypot anti-robo: campo oculto que uma pessoa nunca preenche. Finge sucesso e descarta, sem gravar nada.
  if (body && body.website) return json(200, { ok: true });

  const result = validateSubmission(body);
  if (!result.ok) return json(400, { error: result.error });

  let pool;
  try { pool = getPool(); } catch { return json(503, { error: 'campaign_backend_unavailable' }); }

  const limiter = createPostgresRateLimiter(pool, {
    scope: RATE_LIMIT_SCOPE,
    windowMs: RATE_LIMIT_WINDOW_MS,
    max: RATE_LIMIT_MAX
  });
  const key = result.value.email;
  let gate;
  try { gate = await limiter.check(key); } catch { return json(503, { error: 'campaign_backend_unavailable' }); }
  if (!gate.allowed) return json(429, { error: 'rate_limited', retryAfterSeconds: gate.retryAfterSeconds });

  try { await limiter.hit(key); } catch { return json(503, { error: 'campaign_backend_unavailable' }); }

  try {
    await createCampaignStore(pool).insert(result.value);
  } catch {
    await limiter.forgive(key).catch(() => {});
    return json(503, { error: 'campaign_backend_unavailable' });
  }

  return json(200, { ok: true });
}

export default { fetch: handleRequest };
