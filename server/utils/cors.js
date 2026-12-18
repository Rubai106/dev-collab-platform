// Exact-origin CORS allowlist shared by Express and Socket.IO.
//
// Defaults cover the production frontend and local Vite/CRA dev servers.
// Extra origins (e.g. a preview deployment you actually control) can be
// added with CLIENT_URL as a comma-separated list of exact origins:
//   CLIENT_URL=https://my-preview.example.com,http://localhost:5173
// Wildcards are deliberately not honoured: a pattern like *.vercel.app
// would let any stranger's deployment call this API with a browser.
const DEFAULT_ALLOWED_ORIGINS = [
  'https://dev-collab-platform.vercel.app',
  'http://localhost:5173',
  'http://localhost:3000',
];

const parseOrigins = (value) =>
  (value || '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

const buildAllowedOrigins = (envValue) => [
  ...new Set([...DEFAULT_ALLOWED_ORIGINS, ...parseOrigins(envValue)]),
];

const makeIsAllowedOrigin = (allowedOrigins) => (origin) => {
  // Non-browser clients (curl, health checks) send no Origin header.
  if (!origin) return true;
  return allowedOrigins.includes(origin.replace(/\/+$/, ''));
};

module.exports = { DEFAULT_ALLOWED_ORIGINS, parseOrigins, buildAllowedOrigins, makeIsAllowedOrigin };
