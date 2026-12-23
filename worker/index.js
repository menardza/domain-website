// Serves /api/* for the static site; everything else falls through to the files.
import { goodreads } from './goodreads.js';
import { plan } from './plan.js';

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/goodreads') return goodreads(request, env, ctx);
    if (pathname === '/api/plan') return plan(request, env);
    if (pathname.startsWith('/api/')) return new Response('Not found', { status: 404 });
    return env.ASSETS.fetch(request);
  }
};
