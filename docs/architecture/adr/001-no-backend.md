# ADR 001: Browser-only architecture with no backend

**Status:** Accepted

## Context

Omni-Eyes aggregates nine live data streams onto a 3D globe. The question was whether to build a backend service that fetches data server-side and serves it to the client, or to have the browser fetch everything directly.

A backend would solve CORS issues cleanly and could cache data centrally. A pure browser implementation requires workarounds for CORS-restricted APIs and has no shared cache between users.

## Decision

Browser-only. No backend. Data is fetched directly from public APIs via `fetch()`. CORS-blocked APIs are handled with a Vite dev-server proxy (and would need a real proxy in production).

## Alternatives considered

### Option A: Node.js API server

A small Express or Hono server that fetches from all nine APIs, normalises the data, and serves a single unified endpoint to the client. The client only talks to one origin.

Pros: Clean CORS handling. Could aggregate and cache data for multiple users. Easier to add auth, rate limiting, analytics.

Cons: Adds deployment complexity (hosting, scaling, uptime monitoring). Costs money to run. Adds a failure point. Overkill for a personal visualisation tool.

### Option B: Browser-only (chosen)

The browser fetches directly from public APIs. Vite proxy handles the two CORS-blocked APIs (NHC, JPL). Client-side cache (`localStorage` + memory) covers single-user access patterns.

Pros: No infrastructure. Deployable as static files (GitHub Pages, Netlify, Cloudflare Pages). Zero operating cost. Simpler codebase.

Cons: Vite proxy only works in dev. Production needs nginx or Cloudflare Workers for NHC/JPL proxy. Each browser instance has its own cache (no shared caching).

## Rationale

This is a visualisation tool for a single user (or small audience). There are no multi-user requirements, no auth requirements, and no need for server-side aggregation. The public APIs provide sufficient data as-is. The two APIs that need a proxy (NHC, JPL) can be handled by a Cloudflare Worker or nginx rewrite in production without a full application server.

## Trade-offs

Production deployment requires configuring proxy rules for two endpoints. This is documented in [configuration reference](../../reference/configuration.md). Serving from GitHub Pages directly without proxy configuration means storms and meteors won't load in production.

## Consequences

Every service file is a standalone browser module. Adding new data sources requires evaluating CORS support upfront and potentially adding a proxy rule. No shared state between browser sessions.
