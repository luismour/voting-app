const { QueryTypes } = require('sequelize');
const { sequelize, Assembleia, Voto, Pauta, Participacao } = require('../models');
const { gerarTokenUnico } = require('../utils/participacoes');

/**
 * Migração de dados legados: antes o token/check-in/last_seen ficavam em `usuarios` (globais).
 * Agora ficam em `participacoes` (um por evento).
 *
 * Regras (idempotente: só atua em usuários que ainda têm `usuarios.token` preenchido):
 *  - Evento principal = evento ATIVO (ou, sem ativo, o único evento / o 1º em que o usuário votou /
 *    o 1º evento da tabela). Nele a participação herda o token, o check-in e o last_seen antigos.
 *  - Cada OUTRO evento em que o usuário já tenha votos recebe uma participação com token novo e
 *    check-in = true (ele já votou ali, logo estava credenciado).
 *  - Os valores antigos são copiados para `usuarios_legacy_backup` e as colunas legadas ficam NULL
 *    (é isso que torna a migração idempotente). As colunas NÃO são removidas.
 *  - Se não existir nenhum evento, nada é alterado (tenta de novo no próximo start).
 */
async function migrarParaParticipacoes() {
  const qi = sequelize.getQueryInterface();
  const cols = await qi.describeTable('usuarios');
  if (!cols.token) return { migrados: 0 };

  const legados = await sequelize.query('SELECT id, token, checkin, last_seen FROM usuarios WHERE token IS NOT NULL', {
    type: QueryTypes.SELECT,
  });
  if (legados.length === 0) return { migrados: 0 };

  const eventos = await Assembleia.findAll();
  if (eventos.length === 0) {
    console.warn('[migração] Existem usuários com token legado, mas nenhum evento. Migração adiada.');
    return { migrados: 0 };
  }

  const ativa = eventos.find((e) => e.ativa);
  const pautas = await Pauta.findAll({ attributes: ['id', 'assembleia_id'] });
  const eventoDaPauta = Object.fromEntries(pautas.map((p) => [p.id, p.assembleia_id]));
  const votos = await Voto.findAll({ attributes: ['usuario_id', 'pauta_id'] });
  const eventosDoUsuario = {};
  for (const v of votos) {
    const ev = eventoDaPauta[v.pauta_id];
    if (!ev) continue;
    (eventosDoUsuario[v.usuario_id] ||= new Set()).add(ev);
  }

  await sequelize.transaction(async (t) => {
    await sequelize.query(
      'CREATE TABLE IF NOT EXISTS usuarios_legacy_backup (id VARCHAR(255), token VARCHAR(255), checkin BOOLEAN, last_seen TIMESTAMP)',
      { transaction: t }
    );

    for (const u of legados) {
      const votou = [...(eventosDoUsuario[u.id] || [])];
      const principal =
        (ativa && ativa.id) || (eventos.length === 1 ? eventos[0].id : null) || votou[0] || eventos[0].id;

      const jaExiste = await Participacao.findOne({ where: { token: u.token }, transaction: t });
      if (!jaExiste) {
        await Participacao.create(
          {
            assembleia_id: principal,
            usuario_id: u.id,
            token: u.token,
            checkin: Boolean(u.checkin),
            checkin_em: u.checkin ? new Date() : null,
            last_seen: u.last_seen ? new Date(u.last_seen) : null,
          },
          { transaction: t }
        );
      }

      for (const ev of votou) {
        if (ev === principal) continue;
        const existente = await Participacao.findOne({ where: { assembleia_id: ev, usuario_id: u.id }, transaction: t });
        if (existente) continue;
        await Participacao.create(
          { assembleia_id: ev, usuario_id: u.id, token: await gerarTokenUnico(t), checkin: true, checkin_em: new Date() },
          { transaction: t }
        );
      }

      await sequelize.query('INSERT INTO usuarios_legacy_backup (id, token, checkin, last_seen) VALUES (?, ?, ?, ?)', {
        replacements: [u.id, u.token, Boolean(u.checkin), u.last_seen || null],
        transaction: t,
      });
      await sequelize.query('UPDATE usuarios SET token = NULL, checkin = NULL, last_seen = NULL WHERE id = ?', {
        replacements: [u.id],
        transaction: t,
      });
    }
  });

  console.log(`[migração] ${legados.length} usuário(s) migrado(s) para participações por evento.`);
  return { migrados: legados.length };
}

module.exports = { migrarParaParticipacoes };
