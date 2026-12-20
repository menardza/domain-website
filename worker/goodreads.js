// Natalie's Goodreads shelves, read from Goodreads' public RSS feeds (their API is retired).
// Returns { currently: [...], read: [...], want: [...] } and caches it for an hour.

const SHELVES = { currently: 'currently-reading', read: 'read', want: 'to-read' };
const MAX_PAGES = { currently: 1, read: 10, want: 2 };
const TTL = 3600;

const json = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', ...extra }
});

const decode = s => s
  .replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/, '$1')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&amp;/g, '&')
  .trim();

function tag(xml, name) {
  const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`));
  return m ? decode(m[1].trim()) : '';
}

const isoDate = s => { const d = s ? new Date(s) : null; return d && !isNaN(d) ? d.toISOString().slice(0, 10) : null; };
const strip = s => s.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').trim();

// Goodreads' small default covers are placeholders: treat them as no cover.
const cover = url => (!url || /nophoto/.test(url)) ? null : url.replace(/\._S[XY]\d+_\./, '._SY475_.');

export function parseItems(xml) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, it]) => ({
    id: tag(it, 'book_id'),
    title: tag(it, 'title'),
    author: tag(it, 'author_name'),
    link: tag(it, 'link'),
    cover: cover(tag(it, 'book_large_image_url') || tag(it, 'book_medium_image_url') || tag(it, 'book_image_url')),
    rating: +tag(it, 'user_rating') || null,
    readAt: isoDate(tag(it, 'user_read_at')),
    addedAt: isoDate(tag(it, 'user_date_added')),
    review: strip(tag(it, 'user_review')).slice(0, 600) || null,
    published: tag(it, 'book_published') || null,
    avg: +tag(it, 'average_rating') || null
  }));
}

class GoodreadsError extends Error {}

async function shelf(userId, name, maxPages) {
  const books = [];
  for (let page = 1; page <= maxPages; page++) {
    const url = `https://www.goodreads.com/review/list_rss/${userId}?shelf=${name}&page=${page}`;
    const r = await fetch(url, {
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; personal-site-bookshelf/1.0)', accept: 'application/rss+xml, application/xml' },
      redirect: 'manual',
      // Only cache good answers, so a blocked or private response isn't stuck for an hour.
      cf: { cacheTtlByStatus: { '200-299': TTL, '300-599': 0 }, cacheEverything: true }
    });
    // Goodreads answers 404 for an empty shelf or a page past the end.
    if (r.status === 404) {
      if (page === 1) books.notFound = true;
      break;
    }
    const body = r.status >= 300 && r.status < 400 ? '' : await r.text();
    if (!r.ok || !/<rss[\s>]/.test(body)) {
      const why = r.status >= 300 && r.status < 400 ? `redirect to ${r.headers.get('location')}` : `${r.status} ${r.headers.get('content-type') || ''} ${body.slice(0, 120).replace(/\s+/g, ' ')}`;
      throw new GoodreadsError(`${name}: ${why}`);
    }
    const items = parseItems(body);
    const fresh = items.filter(b => !books.some(x => x.id === b.id));
    books.push(...fresh);
    if (!fresh.length || items.length < 20) break;
  }
  return books;
}

export async function goodreads(request, env, ctx) {
  const userId = String(env.GOODREADS_USER_ID || '').trim();
  if (!/^\d+$/.test(userId)) return json({ error: 'not-configured' }, 503);

  const cache = caches.default;
  const key = new Request(new URL(`/api/goodreads?u=${userId}`, request.url).toString());
  const hit = await cache.match(key);
  if (hit) return hit;

  // Each shelf loads on its own, so one bad shelf doesn't hide the others.
  const results = await Promise.allSettled(Object.entries(SHELVES).map(([k, name]) => shelf(userId, name, MAX_PAGES[k])));
  const data = {}, errors = [];
  Object.keys(SHELVES).forEach((k, i) => {
    const r = results[i];
    data[k] = r.status === 'fulfilled' ? r.value : [];
    if (r.status === 'rejected') {
      console.error(r.reason);
      errors.push(r.reason instanceof GoodreadsError ? r.reason.message : String(r.reason));
    }
  });
  // Every shelf "not found" means Goodreads won't share them: the profile isn't public.
  if (!errors.length && results.every(r => r.value && r.value.notFound))
    return json({ error: 'goodreads-private', detail: 'Goodreads says her shelves are not found' }, 502, { 'cache-control': 'no-store' });
  if (errors.length === results.length)
    return json({ error: 'goodreads-unavailable', detail: errors.join('; ') }, 502, { 'cache-control': 'no-store' });

  data.read.sort((a, b) => (b.readAt || b.addedAt || '').localeCompare(a.readAt || a.addedAt || ''));
  data.profile = `https://www.goodreads.com/user/show/${userId}`;
  data.updated = new Date().toISOString();
  if (errors.length) data.errors = errors;
  const res = json(data, 200, { 'cache-control': `public, max-age=${errors.length ? 300 : TTL}` });
  if (!errors.length) ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}
