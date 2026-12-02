require('dotenv').config();

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const bcrypt = require('bcryptjs');

const { sequelize, Admin } = require('./models');
const { generalApiLimiter } = require('./middleware/rateLimiters');
const adminRoutes = require('./routes/admin');
const delegadoRoutes = require('./routes/delegado');
const { migrarParaParticipacoes } = require('./migrations/participacoes');

const PORT = process.env.PORT || 8000;
const isProduction = process.env.NODE_ENV === 'production';

if (isProduction && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
  // The original app shipped a hardcoded fallback SECRET_KEY
  // ("chave-secreta-padrao"), meaning anyone could forge admin JWTs if the
  // env var was ever left unset. We refuse to start instead.
  console.error('FATAL: JWT_SECRET must be set to a strong random value (32+ chars) in production.');
  process.exit(1);
}

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: (process.env.CORS_ORIGINS || 'http://localhost:5173').split(',').map((s) => s.trim()),
    credentials: false,
  })
);
app.use(express.json({ limit: '1mb' }));
app.use('/api', generalApiLimiter);

app.use('/api', adminRoutes);
app.use('/api', delegadoRoutes);

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

// Centralized error handler so unexpected errors never leak stack traces.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ detail: 'Erro interno do servidor' });
});

async function bootstrapAdmin() {
  const existing = await Admin.findOne();
  if (existing) return;

  const user = process.env.BOOTSTRAP_ADMIN_USER;
  const pass = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  if (!user || !pass) {
    console.warn(
      'No admin account exists yet and BOOTSTRAP_ADMIN_USER/BOOTSTRAP_ADMIN_PASSWORD are not set. ' +
        'Set them in .env and restart to create the first admin account.'
    );
    return;
  }
  if (pass.length < 8) {
    console.error('BOOTSTRAP_ADMIN_PASSWORD must be at least 8 characters. Skipping admin creation.');
    return;
  }
  const hash = await bcrypt.hash(pass.slice(0, 70), 12);
  await Admin.create({ usuario: user, senha_hash: hash });
  console.log(`Bootstrap admin account "${user}" created. Change this password after first login.`);
}

async function start() {
  await sequelize.authenticate();
  await sequelize.sync(); // creates tables if they don't exist yet (inclui `participacoes`)
  await migrarParaParticipacoes(); // move token/check-in legados para participações por evento
  await bootstrapAdmin();
  app.listen(PORT, () => console.log(`API listening on port ${PORT}`));
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

module.exports = app;
