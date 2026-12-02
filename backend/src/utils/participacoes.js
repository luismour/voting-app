const crypto = require('crypto');
const { UniqueConstraintError } = require('sequelize');
const { sequelize, Assembleia, Usuario, Participacao } = require('../models');

// Resolve o evento de destino: id explícito (404 se não existir) ou, na ausência dele,
// o evento marcado como ativo (mantém a compatibilidade com chamadas antigas).
async function resolverAssembleia(id) {
  if (id !== undefined && id !== null && String(id).trim() !== '') {
    return Assembleia.findByPk(String(id).trim());
  }
  return Assembleia.findOne({ where: { ativa: true } });
}

// Token de 6 hex, único em TODAS as participações (assim o token já identifica o evento).
async function gerarTokenUnico(transaction) {
  for (let attempt = 0; attempt < 50; attempt++) {
    const t = crypto.randomBytes(3).toString('hex').toUpperCase();
    // eslint-disable-next-line no-await-in-loop
    const clash = await Participacao.findOne({ where: { token: t }, attributes: ['id'], transaction });
    if (!clash) return t;
  }
  throw new Error('Não foi possível gerar um token único.');
}

async function proximoIdUsuario(grupo, transaction) {
  const existentes = await Usuario.findAll({ where: { grupo }, attributes: ['id'], transaction });
  let prox = 1;
  if (existentes.length) {
    const nums = existentes.map((u) => parseInt(String(u.id).split('-')[1], 10)).filter((n) => !Number.isNaN(n));
    prox = (nums.length ? Math.max(...nums) : existentes.length) + 1;
  }
  return `${grupo}-${prox}`;
}

// Cria a participação (token + check-in próprios) de um usuário em um evento.
async function criarParticipacao({ usuarioId, assembleiaId, checkin = false, transaction }) {
  for (let attempt = 0; attempt < 5; attempt++) {
    // eslint-disable-next-line no-await-in-loop
    const token = await gerarTokenUnico(transaction);
    try {
      // eslint-disable-next-line no-await-in-loop
      return await Participacao.create(
        { assembleia_id: assembleiaId, usuario_id: usuarioId, token, checkin, checkin_em: checkin ? new Date() : null },
        { transaction }
      );
    } catch (err) {
      // Colisão de token em corrida: tenta de novo. Colisão (evento, usuário): propaga.
      const campos = err instanceof UniqueConstraintError ? Object.keys(err.fields || {}) : [];
      if (!(err instanceof UniqueConstraintError) || !campos.includes('token')) throw err;
    }
  }
  throw new Error('Não foi possível criar a participação.');
}

// Cria Usuario + Participacao na mesma transação, com retry se o id `grupo-n` colidir.
async function criarUsuarioComParticipacao({ dados, assembleiaId, checkin = false }) {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      // eslint-disable-next-line no-await-in-loop
      return await sequelize.transaction(async (t) => {
        const id = await proximoIdUsuario(dados.grupo, t);
        const usuario = await Usuario.create({ ...dados, id }, { transaction: t });
        const participacao = await criarParticipacao({ usuarioId: id, assembleiaId, checkin, transaction: t });
        return { usuario, participacao };
      });
    } catch (err) {
      const campos = err instanceof UniqueConstraintError ? Object.keys(err.fields || {}) : [];
      if (!(err instanceof UniqueConstraintError) || campos.includes('assembleia_id')) throw err;
    }
  }
  throw new Error('Não foi possível gerar o ID do delegado.');
}

// Formato "plano" usado pelo painel (mesmos campos de antes + dados do evento).
function serializarParticipante(part, usuario = part.Usuario) {
  return {
    id: usuario.id,
    nome: usuario.nome,
    grupo: usuario.grupo,
    cpf: usuario.cpf,
    email: usuario.email,
    token: part.token,
    checkin: part.checkin,
    checkin_em: part.checkin_em,
    last_seen: part.last_seen,
    assembleia_id: part.assembleia_id,
  };
}

module.exports = {
  resolverAssembleia,
  gerarTokenUnico,
  proximoIdUsuario,
  criarParticipacao,
  criarUsuarioComParticipacao,
  serializarParticipante,
};
