// Smoke tests: run with `npm test` (node --test). No database needed —
// server.js only connects/listens when run directly, and every case here
// exercises paths that answer before any DB query.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';
const { server, io, isAllowedOrigin } = require('../server');
const { buildAllowedOrigins, makeIsAllowedOrigin } = require('../utils/cors');
const { cacheMiddleware } = require('../middleware/cache');
const { makeRateLimiter } = require('../middleware/rateLimit');

let base;
before(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  io.close();
  await new Promise((resolve) => server.close(resolve));
});

test('CORS allowlist: own origins pass, other vercel.app sites do not', () => {
  assert.equal(isAllowedOrigin('https://dev-collab-platform.vercel.app'), true);
  assert.equal(isAllowedOrigin('http://localhost:5173'), true);
  assert.equal(isAllowedOrigin('https://someone-elses-app.vercel.app'), false);
  assert.equal(isAllowedOrigin('https://dev-collab-platform.vercel.app.evil.com'), false);
  assert.equal(isAllowedOrigin(undefined), true); // curl / health checks
});

test('CORS allowlist: CLIENT_URL adds exact origins, wildcards stay literal', () => {
  const check = makeIsAllowedOrigin(buildAllowedOrigins('https://preview.example.com/, *.vercel.app'));
  assert.equal(check('https://preview.example.com'), true);
  assert.equal(check('https://anything.vercel.app'), false);
});

test('GET /api/health returns ok', async () => {
  const res = await fetch(`${base}/api/health`);
  assert.equal(res.status, 200);
  assert.equal((await res.json()).status, 'ok');
});

test('unknown API route returns JSON 404', async () => {
  const res = await fetch(`${base}/api/definitely-not-a-route`);
  assert.equal(res.status, 404);
  assert.match((await res.json()).message, /not found/i);
});

test('auth validation rejects bad input before touching the DB', async () => {
  const login = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'not-an-email', password: '' }),
  });
  assert.equal(login.status, 400);

  const register = await fetch(`${base}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: '', email: 'a@b.com', password: '123' }),
  });
  assert.equal(register.status, 400);
});

test('protected routes reject missing token with 401', async () => {
  for (const path of ['/api/tasks', '/api/projects', '/api/auth/me']) {
    const res = await fetch(`${base}${path}`);
    assert.equal(res.status, 401, path);
  }
});

test('CORS headers only for allowlisted origins', async () => {
  const ok = await fetch(`${base}/api/health`, {
    headers: { Origin: 'https://dev-collab-platform.vercel.app' },
  });
  assert.equal(ok.headers.get('access-control-allow-origin'), 'https://dev-collab-platform.vercel.app');

  const denied = await fetch(`${base}/api/health`, {
    headers: { Origin: 'https://someone-elses-app.vercel.app' },
  });
  assert.equal(denied.status, 403);
  assert.equal(denied.headers.get('access-control-allow-origin'), null);
});

test('cache never stores authenticated responses', () => {
  let nexted = false;
  const req = { method: 'GET', originalUrl: '/api/projects', headers: { authorization: 'Bearer x' } };
  cacheMiddleware(req, {}, () => { nexted = true; });
  assert.equal(nexted, true);
});

test('rate limiter blocks after the configured max', () => {
  const limiter = makeRateLimiter({ windowMs: 60_000, max: 2 });
  const req = { ip: '203.0.113.1' };
  let status = null;
  const res = { set() {}, status(code) { status = code; return this; }, json() { return this; } };
  let passed = 0;
  for (let i = 0; i < 3; i += 1) limiter(req, res, () => { passed += 1; });
  assert.equal(passed, 2);
  assert.equal(status, 429);
});
