const rateLimit = require('express-rate-limit');

// The original app had zero rate limiting anywhere, including on admin
// login and the delegate token+CPF login - both are brute-forceable
// (6-char hex token, 11-digit CPF). These limiters close that gap.

const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { detail: 'Muitas tentativas de login. Tente novamente mais tarde.' },
});

const delegadoLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { detail: 'Muitas tentativas. Tente novamente mais tarde.' },
});

const generalApiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  limit: 120,
  standardHeaders: true,
  legacyHeaders: false,
});

module.exports = { adminLoginLimiter, delegadoLoginLimiter, generalApiLimiter };
