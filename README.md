# Assembleia App — Migrated to Node.js + React

Migrated from the original Python/FastAPI + Jinja2 app to:
- **Backend:** Node.js + Express + Sequelize (Postgres in prod, SQLite for local dev)
- **Frontend:** React SPA (Vite), calling the backend as a REST API

## Design
Frontend v2: Tailwind CSS v4 (`@tailwindcss/vite`), tokens no bloco `@theme`, cores da marca extraídas do Manual de Identidade Visual dos Escoteiros do Brasil, tema claro/escuro, telão de alto contraste e PWA (`vite-plugin-pwa`; a API nunca é cacheada). Detalhes, tokens e pontos que exigem validação da marca em `frontend/DESIGN.md`.

## Project layout
```
backend/   Express REST API
frontend/  React SPA (Vite)
```

## Running locally

### Backend
```bash
cd backend
cp .env.example .env
# edit .env: set JWT_SECRET, BOOTSTRAP_ADMIN_USER/PASSWORD, SMTP creds
npm install
npm install --save-dev sqlite3   # only needed for local dev without DATABASE_URL
npm run dev
```
The first startup creates one admin account from `BOOTSTRAP_ADMIN_USER` /
`BOOTSTRAP_ADMIN_PASSWORD` in `.env`, but only if no admin exists yet.
Change that password after your first login (there's no self-service
password change UI yet — use the admin API or add one).

### Frontend
```bash
cd frontend
cp .env.example .env    # points VITE_API_URL at your backend
npm install
npm run dev
```
Routes: `/` delegate login+voting, `/cadastro` self-registration,
`/admin` admin dashboard, `/telao` public results screen.

## Production deploy
- Set `DATABASE_URL` to a real Postgres connection string — the server
  **refuses to start** in `NODE_ENV=production` without it (see below).
- Set a strong `JWT_SECRET` (32+ random chars) — the server refuses to
  start without one.
- Serve the frontend's `npm run build` output from a static host / CDN,
  or behind the same reverse proxy as the API.
- Put the API behind HTTPS (e.g. via your reverse proxy/load balancer).

## Security fixes made during migration

The original app had several issues that are fixed here, not just carried
over:

1. **Hardcoded secret key fallback.** The Python app fell back to a
   hardcoded `SECRET_KEY` if the env var was unset, meaning anyone who
   read the source could forge admin JWTs. This app now refuses to boot
   in production without a real `JWT_SECRET`.

2. **Admin login backdoor.** The original login endpoint had a code path
   that accepted a hardcoded username/password fallback and would
   silently (re)create/overwrite the admin account on every login attempt
   matching it. That path is removed entirely — admin accounts only come
   from an explicit bootstrap step at server startup or from an
   authenticated admin creating another one.

3. **TLS certificate verification disabled for SMTP.** The original set
   `ssl.CERT_NONE` / disabled hostname checking when sending email,
   making the token-delivery email vulnerable to interception via
   man-in-the-middle. Certificate verification is left on (Node/nodemailer
   default) here.

4. **No rate limiting anywhere.** Admin login, delegate login (a 6-char
   token + CPF — both brute-forceable), and self-registration had no
   throttling. Added `express-rate-limit` on all of these.

5. **Passwords hashed with bcrypt** (via `bcryptjs`, pure JS — see note
   below) at cost factor 12, same as intended in the original, but now
   consistently applied and truncated safely before hashing.

6. **Input validation added.** The original mostly trusted request bodies
   directly. All admin and delegate endpoints now validate/sanitize input
   with `express-validator` (types, lengths, allowed enums) before hitting
   the database.

7. **A live SQLite database file was committed to the original repo.**
   Do not commit `backend/sql_app.db` (or any real `.env`) in this
   project — both are covered by `.gitignore`. Rotate/replace all
   delegate tokens and admin credentials if the old committed DB or any
   old `.env` was ever pushed to a public or shared repository — it
   should be treated as already compromised.

8. **CORS is explicit and restrictive** — configured via `CORS_ORIGINS`
   in `.env` rather than allowing all origins.

9. **Centralized error handler** — unhandled errors return a generic
   500 message instead of leaking stack traces to the client.

### Note on `bcryptjs`
This project uses `bcryptjs` (pure JavaScript) instead of the native
`bcrypt` package to avoid requiring a C++ build toolchain at install
time. It's slower per-hash than native bcrypt but uses the same
algorithm and is a common, accepted substitution; swap to `bcrypt` if
your deploy environment has build tools and you want faster hashing
under high login volume.

### Still recommended (not implemented here — flagging for follow-up)
- Add a password-change / admin self-service flow (currently admin
  password rotation requires DB access or an new admin creation +
  deletion of the old one).
- Consider short-lived JWTs with a refresh flow if admin sessions need
  to last longer than a few hours without re-login.
- Add structured logging/audit trail for admin actions (create/delete
  delegates, open/close votes) if you need an audit record.
- Add automated tests (none were in the original repo either).

## Eventos e participações (token e check-in por evento)

Cada evento (assembleia ou fórum) tem seus próprios participantes. A tabela `participacoes` liga uma pessoa (`usuarios`) a um evento (`assembleias`) e guarda **`token`, `checkin`, `checkin_em` e `last_seen` daquele evento**.

- A mesma pessoa pode estar em vários eventos, com um token diferente em cada um.
- Check-in, login e voto valem só para o evento do token. Votar numa pauta de outro evento retorna 403.
- O painel tem um seletor **Evento em foco** (Pautas, Grupos, Exportar) e a aba Grupos permite adicionar, **vincular pessoas já cadastradas** e reenviar o código por e-mail.
- Links úteis: `/cadastro?evento=<id>` (autocadastro de um evento) e `/telao?evento=<id>` (telão de um evento). Sem o parâmetro, valem o evento padrão (o "ativo").
- Migração automática no primeiro start: veja `backend/src/migrations/participacoes.js`.
