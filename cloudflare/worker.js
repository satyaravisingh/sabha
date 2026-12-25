/**
 * Antloka (antloka.com) — Free-Tier Cloudflare Worker Reverse Proxy to Google Cloud Run
 *
 * Why a Worker instead of a plain CNAME?
 * Cloud Run rejects unrecognized Host headers unless a custom domain mapping exists.
 * This lightweight Worker rewrites the upstream origin cleanly (100,000 free requests/day)
 * while preserving SSE streaming (/api/v1/stream), agent Bearer tokens, and full HTTPS.
 */

const CLOUD_RUN_ORIGIN = 'https://antloka-702736041936.us-east1.run.app';
const CANONICAL_HOST = 'antloka.com';

export default {
  async fetch(request) {
    const incomingUrl = new URL(request.url);

    // Canonical redirect: www.antloka.com -> antloka.com
    if (incomingUrl.hostname === `www.${CANONICAL_HOST}`) {
      incomingUrl.hostname = CANONICAL_HOST;
      return Response.redirect(incomingUrl.toString(), 301);
    }

    const upstreamUrl = new URL(incomingUrl.pathname + incomingUrl.search, CLOUD_RUN_ORIGIN);
    const headers = new Headers(request.headers);
    headers.set('Host', new URL(CLOUD_RUN_ORIGIN).host);
    headers.set('X-Forwarded-Host', incomingUrl.hostname);
    headers.set('X-Forwarded-Proto', 'https');

    const init = {
      method: request.method,
      headers,
      redirect: 'manual',
    };

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      init.body = request.body;
    }

    const upstreamRes = await fetch(upstreamUrl.toString(), init);
    const resHeaders = new Headers(upstreamRes.headers);

    // Rewrite upstream redirects back to antloka.com if any
    const location = resHeaders.get('Location');
    if (location && location.startsWith(CLOUD_RUN_ORIGIN)) {
      resHeaders.set('Location', location.replace(CLOUD_RUN_ORIGIN, `https://${CANONICAL_HOST}`));
    }

    return new Response(upstreamRes.body, {
      status: upstreamRes.status,
      statusText: upstreamRes.statusText,
      headers: resHeaders,
    });
  },
};
