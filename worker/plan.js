// Shared weekly menu + grocery list for the Kitchen page, stored in Cloudflare KV.
// GET  /api/plan  -> the saved plan ({} if none yet)
// PUT  /api/plan  -> save it; needs header X-Kitchen-Code matching the KITCHEN_CODE secret
// Without a KITCHEN KV binding this answers 501 and the page keeps the plan on each phone instead.

const KEY = 'plan';
const MAX = 64 * 1024;

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
});

function sameCode(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function plan(request, env) {
  if (!env.KITCHEN) return json({ error: 'not-configured' }, 501);

  if (request.method === 'GET') {
    return json((await env.KITCHEN.get(KEY, 'json')) || {});
  }

  if (request.method === 'PUT') {
    // Find the secret even if its name was typed with stray spaces or in lower case.
    const name = Object.keys(env).find(k => k.trim().toUpperCase() === 'KITCHEN_CODE');
    const secret = name == null ? '' : String(env[name]).trim().toLowerCase();
    // Names only (never values), so a setup problem can be read off the page.
    if (!secret) return json({ error: 'no-code-set', empty: name != null, sees: Object.keys(env).map(k => JSON.stringify(k)).join(', ') }, 501);
    const code = (request.headers.get('x-kitchen-code') || '').trim().toLowerCase();
    if (!sameCode(code, secret)) return json({ error: 'wrong-code' }, 401);
    const text = await request.text();
    if (text.length > MAX) return json({ error: 'too-big' }, 413);
    let body;
    try { body = JSON.parse(text); } catch { return json({ error: 'bad-json' }, 400); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ error: 'bad-plan' }, 400);
    body.updated = new Date().toISOString();
    await env.KITCHEN.put(KEY, JSON.stringify(body));
    return json(body);
  }

  return json({ error: 'method-not-allowed' }, 405);
}
