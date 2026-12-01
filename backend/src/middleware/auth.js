const jwt = require('jsonwebtoken');
const { Admin } = require('../models');

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '2h';

function criarTokenAcesso(usuario) {
  return jwt.sign({ sub: usuario }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN, algorithm: 'HS256' });
}

/**
 * Verifies the admin JWT and re-checks that the referenced admin still
 * exists in the database (so a deleted admin's still-valid token is
 * rejected immediately, instead of only "sub === admin" being trusted).
 */
async function verificarAdmin(req, res, next) {
  const token = req.header('x-admin-token') || req.query.token;
  if (!token) return res.status(401).json({ detail: 'Token required' });

  try {
    const payload = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    const usuario = payload.sub;
    const admin = await Admin.findByPk(usuario);
    if (!admin) return res.status(401).json({ detail: 'Invalid' });
    req.adminUser = usuario;
    next();
  } catch (err) {
    return res.status(401).json({ detail: 'Invalid' });
  }
}

module.exports = { criarTokenAcesso, verificarAdmin, JWT_SECRET, JWT_EXPIRES_IN };
