# API proxy Worker

Cloudflare Worker that fronts `youtubetrending.gerardomarr.com` for the Pages
site. Purpose: add CORS, hide the upstream host, enforce query defaults, and
cache each unique upstream URL for 60 s on Cloudflare's edge.

## Local dev

```sh
npm install
npm run dev            # wrangler dev on :8787
curl http://localhost:8787/api/countries | head -c 200
```

## Deploy

```sh
npx wrangler login     # first time
npm run deploy         # publishes to workers.dev subdomain
```

Then attach a route so the Pages site hits it as same-origin `/api/*`:

- Dashboard → Workers & Pages → your Worker → Triggers → Add route
- Pattern: `your-pages-domain.com/api/*`
- Zone: whichever domain fronts the Pages project

Without a route, the Worker only serves from `<name>.<subdomain>.workers.dev`
and the browser would still hit a cross-origin URL. The CORS headers work
either way; same-origin is nicer for cookies/cache/DevTools clarity.
