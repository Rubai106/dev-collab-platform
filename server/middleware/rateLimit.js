// Minimal in-memory fixed-window rate limiter for auth endpoints.
// Single-instance only (same caveat as the in-process Socket.IO setup);
// it exists to slow credential stuffing, not as a distributed limiter.
const makeRateLimiter = ({ windowMs = 15 * 60 * 1000, max = 30 } = {}) => {
  const hits = new Map();

  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    const entry = hits.get(key);

    if (!entry || now - entry.start >= windowMs) {
      hits.set(key, { start: now, count: 1 });
      return next();
    }

    entry.count += 1;
    if (entry.count > max) {
      const retryAfter = Math.ceil((windowMs - (now - entry.start)) / 1000);
      res.set('Retry-After', String(retryAfter));
      return res.status(429).json({ message: 'Too many attempts, please try again later' });
    }
    return next();
  };
};

module.exports = { makeRateLimiter };
