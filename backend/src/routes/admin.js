const express = require('express');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { Op } = require('sequelize');
const ExcelJS = require('exceljs');
const { body, param, validationResult } = require('express-validator');

const { sequelize, Admin, Assembleia, Usuario, Participacao, Pauta, Voto } = require('../models');
const {
  resolverAssembleia,
  criarParticipacao,
  criarUsuarioComParticipacao,
  serializarParticipante,
} = require('../utils/participacoes');
const { enviarTokenEmail } = require('../utils/email');
const { criarTokenAcesso, verificarAdmin } = require('../middleware/auth');
const { adminLoginLimiter } = require('../middleware/rateLimiters');

const router = express.Router();
const BCRYPT_ROUNDS = 12;

function handleValidation(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ detail: errors.array()[0].msg });
  }
  next();
}

// Remove UMA participação (e os votos dessa pessoa nas pautas DAQUELE evento).
// A pessoa só é apagada se não tiver mais nenhuma participação em outro evento.
async function removerParticipacao(part) {
  const pautas = await Pauta.findAll({ where: { assembleia_id: part.assembleia_id }, attributes: ['id'] });
  if (pautas.length) {
    await Voto.destroy({ where: { usuario_id: part.usuario_id, pauta_id: pautas.map((p) => p.id) } });
  }
  await part.destroy();
  const restantes = await Participacao.count({ where: { usuario_id: part.usuario_id } });
  if (restantes === 0) await Usuario.destroy({ where: { id: part.usuario_id } });
}

// Lê o evento da query/body (opcional). Sem id, usa o evento ativo.
async function eventoDaRequisicao(req, res, fonte = 'query') {
  const id = fonte === 'body' ? req.body.assembleia_id : req.query.assembleia_id;
  const asm = await resolverAssembleia(id);
  if (!asm) {
    res.status(id ? 404 : 400).json({ detail: id ? 'Evento não encontrado' : 'Sem assembleia' });
    return null;
  }
  return asm;
}

// Truncate before hashing, matching bcrypt's 72-byte input limit handling
// from the original (it capped at 70 chars to stay safely under that).
function truncate(pw) {
  return typeof pw === 'string' ? pw.slice(0, 70) : pw;
}

// --- AUTH ---
router.post(
  '/admin/login',
  adminLoginLimiter,
  body('usuario').isString().trim().notEmpty(),
  body('senha').isString().notEmpty(),
  handleValidation,
  async (req, res) => {
    const usuario = req.body.usuario.trim();
    const senha = truncate(req.body.senha.trim());

    const adm = await Admin.findByPk(usuario);
    if (!adm) return res.status(400).json({ detail: 'Usuário ou senha incorretos' });

    const ok = await bcrypt.compare(senha, adm.senha_hash);
    if (!ok) return res.status(400).json({ detail: 'Usuário ou senha incorretos' });

    return res.json({ token: criarTokenAcesso(adm.usuario) });
  }
);

router.post('/admin/logout', (req, res) => res.json({ msg: 'ok' }));

// --- TELÃO (public results) ---
router.get('/telao-dados', async (req, res) => {
  // ?assembleia_id=<id> escolhe o evento; sem ele, usa o evento ativo (como antes).
  const asm = await resolverAssembleia(req.query.assembleia_id);
  if (req.query.assembleia_id && !asm) return res.status(404).json({ detail: 'Evento não encontrado' });
  const nome = asm ? asm.titulo : 'Assembleia';
  if (!asm) return res.json({ evento: nome, pauta: null });

  let pauta = await Pauta.findOne({ where: { assembleia_id: asm.id, status: 'ABERTA' } });
  if (!pauta) {
    pauta = await Pauta.findOne({ where: { assembleia_id: asm.id }, order: [['id', 'DESC']] });
  }
  if (!pauta) return res.json({ evento: nome, pauta: null });

  const votos = await Voto.findAll({ where: { pauta_id: pauta.id } });
  const candidatos = pauta.candidatos_str ? JSON.parse(pauta.candidatos_str) : [];

  let cont;
  if (pauta.tipo === 'SIMPLES') {
    cont = { favor: 0, contra: 0, abstencao: 0 };
    for (const v of votos) {
      const val = JSON.parse(v.escolha_str);
      if (val in cont) cont[val] += 1;
    }
  } else {
    cont = Object.fromEntries(candidatos.map((c) => [c, 0]));
    for (const v of votos) {
      const vals = JSON.parse(v.escolha_str);
      if (Array.isArray(vals)) {
        for (const c of vals) if (c in cont) cont[c] += 1;
      } else if (vals in cont) {
        cont[vals] += 1;
      }
    }
  }

  let res_ = 'ANDAMENTO';
  if (pauta.status === 'ENCERRADA') {
    if (pauta.tipo === 'SIMPLES') {
      if (votos.length === 0) res_ = 'SEM VOTOS';
      else if (cont.favor > cont.contra) res_ = 'APROVADA';
      else if (cont.contra > cont.favor) res_ = 'REPROVADA';
      else res_ = 'EMPATE';
    } else {
      res_ = 'ELEIÇÃO CONCLUÍDA';
    }
  }

  return res.json({
    evento: nome,
    evento_id: asm.id,
    pauta: {
      id: pauta.id,
      titulo: pauta.titulo,
      status: pauta.status,
      tipo: pauta.tipo,
      max_escolhas: pauta.max_escolhas,
      total_votos: votos.length,
      resultados: cont,
      resultado_final: res_,
    },
  });
});

// --- ASSEMBLEIAS ---
router.get('/assembleias', verificarAdmin, async (req, res) => {
  const lista = await Assembleia.findAll();
  const ativa = await Assembleia.findOne({ where: { ativa: true } });
  res.json({ lista, ativa: ativa ? ativa.id : null });
});

router.post(
  '/assembleias',
  verificarAdmin,
  body('titulo').isString().trim().isLength({ min: 1, max: 200 }),
  handleValidation,
  async (req, res) => {
    const nova = await Assembleia.create({ id: uuidv4(), titulo: req.body.titulo });
    const existeAtiva = await Assembleia.findOne({ where: { ativa: true } });
    if (!existeAtiva) {
      nova.ativa = true;
      await nova.save();
    }
    res.json(nova);
  }
);

router.put(
  '/assembleias/:id',
  verificarAdmin,
  param('id').isString(),
  body('titulo').isString().trim().isLength({ min: 1, max: 200 }),
  handleValidation,
  async (req, res) => {
    const asm = await Assembleia.findByPk(req.params.id);
    if (!asm) return res.status(404).json({ detail: 'Evento não encontrado' });
    asm.titulo = req.body.titulo;
    await asm.save();
    res.json({ msg: 'ok', titulo: asm.titulo });
  }
);

router.delete('/assembleias/:id', verificarAdmin, param('id').isString(), handleValidation, async (req, res) => {
  const asm = await Assembleia.findByPk(req.params.id);
  if (!asm) return res.status(404).json({ detail: 'Evento não encontrado' });
  const pautas = await Pauta.findAll({ where: { assembleia_id: req.params.id } });
  for (const p of pautas) {
    await Voto.destroy({ where: { pauta_id: p.id } });
    await p.destroy();
  }
  await Participacao.destroy({ where: { assembleia_id: req.params.id } });
  await asm.destroy();
  res.json({ msg: 'ok' });
});

router.post('/assembleias/:id/ativar', verificarAdmin, param('id').isString(), handleValidation, async (req, res) => {
  await Assembleia.update({ ativa: false }, { where: {} });
  const target = await Assembleia.findByPk(req.params.id);
  if (target) {
    target.ativa = true;
    await target.save();
  }
  res.json({ msg: 'Ok' });
});

// --- EMAIL LIST (bulk) ---
// Participantes COM e-mail de um evento (?assembleia_id=, padrão: evento ativo), com o token DAQUELE evento.
router.get('/admin/lista-para-email', verificarAdmin, async (req, res) => {
  const asm = await eventoDaRequisicao(req, res);
  if (!asm) return;
  const parts = await Participacao.findAll({ where: { assembleia_id: asm.id }, include: [Usuario] });
  res.json(
    parts
      .filter((p) => p.Usuario && p.Usuario.email)
      .map((p) => ({ nome: p.Usuario.nome, email: p.Usuario.email, token: p.token, id: p.Usuario.id, evento: asm.titulo }))
  );
});

// --- ADMINS CRUD ---
router.get('/admins', verificarAdmin, async (req, res) => {
  const admins = await Admin.findAll({ attributes: ['usuario'] });
  res.json(admins);
});

router.post(
  '/admins',
  verificarAdmin,
  body('usuario').isString().trim().isLength({ min: 3, max: 50 }),
  body('senha').isString().isLength({ min: 8, max: 200 }),
  handleValidation,
  async (req, res) => {
    const existing = await Admin.findByPk(req.body.usuario);
    if (existing) return res.status(400).json({ detail: 'Exists' });
    const hash = await bcrypt.hash(truncate(req.body.senha), BCRYPT_ROUNDS);
    await Admin.create({ usuario: req.body.usuario, senha_hash: hash });
    res.json({ msg: 'Ok' });
  }
);

router.delete('/admins/:nome', verificarAdmin, param('nome').isString(), handleValidation, async (req, res) => {
  if (req.params.nome === req.adminUser) return res.status(400).json({ detail: 'Self delete' });
  await Admin.destroy({ where: { usuario: req.params.nome } });
  res.json({ msg: 'Ok' });
});

// --- GRUPOS / PARTICIPANTES (sempre no contexto de UM evento) ---
router.post(
  '/grupos',
  verificarAdmin,
  body('numero').isString().trim().notEmpty(),
  body('nomes').isArray({ min: 1 }),
  body('nomes.*').isString().trim().isLength({ min: 1, max: 200 }),
  body('assembleia_id').optional({ values: 'falsy' }).isString(),
  handleValidation,
  async (req, res) => {
    const asm = await eventoDaRequisicao(req, res, 'body');
    if (!asm) return;
    const { numero, nomes } = req.body;

    const novos = [];
    for (const nome of nomes) {
      // Cada nome vira uma pessoa nova + uma participação (token/check-in próprios) neste evento.
      // eslint-disable-next-line no-await-in-loop
      const { usuario, participacao } = await criarUsuarioComParticipacao({
        dados: { nome: nome.trim(), grupo: numero, cpf: '', email: '' },
        assembleiaId: asm.id,
      });
      novos.push(serializarParticipante(participacao, usuario));
    }
    res.json({ msg: 'ok', delegados: novos });
  }
);

router.get('/grupos', verificarAdmin, async (req, res) => {
  const asm = await resolverAssembleia(req.query.assembleia_id);
  if (req.query.assembleia_id && !asm) return res.status(404).json({ detail: 'Evento não encontrado' });
  if (!asm) return res.json([]);

  const parts = await Participacao.findAll({ where: { assembleia_id: asm.id }, include: [Usuario] });
  const agg = {};
  for (const part of parts) {
    if (!part.Usuario) continue;
    const grupo = part.Usuario.grupo;
    if (!agg[grupo]) agg[grupo] = [];
    agg[grupo].push(serializarParticipante(part));
  }
  const lst = Object.entries(agg).map(([numero, delegados]) => ({
    numero,
    quantidade: delegados.length,
    delegados,
  }));
  lst.sort((a, b) => {
    const na = parseInt(a.numero, 10);
    const nb = parseInt(b.numero, 10);
    if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
    return String(a.numero).localeCompare(String(b.numero));
  });
  res.json(lst);
});

// Vincula pessoas JÁ cadastradas (de outros eventos) a este evento. Cada vínculo ganha token novo.
router.post(
  '/assembleias/:id/participantes',
  verificarAdmin,
  param('id').isString(),
  body('usuario_ids').isArray({ min: 1, max: 200 }),
  body('usuario_ids.*').isString().trim().notEmpty(),
  handleValidation,
  async (req, res) => {
    const asm = await Assembleia.findByPk(req.params.id);
    if (!asm) return res.status(404).json({ detail: 'Evento não encontrado' });

    const ids = [...new Set(req.body.usuario_ids)];
    const usuarios = await Usuario.findAll({ where: { id: ids } });
    const existentes = await Participacao.findAll({
      where: { assembleia_id: asm.id, usuario_id: usuarios.map((u) => u.id) },
      attributes: ['usuario_id'],
    });
    const jaNoEvento = new Set(existentes.map((e) => e.usuario_id));

    const vinculados = [];
    const ignorados = [];
    for (const u of usuarios) {
      if (jaNoEvento.has(u.id)) {
        ignorados.push(u.id);
        continue;
      }
      // eslint-disable-next-line no-await-in-loop
      const part = await criarParticipacao({ usuarioId: u.id, assembleiaId: asm.id });
      vinculados.push(serializarParticipante(part, u));
      if (u.email) enviarTokenEmail(u.email, u.nome, part.token, u.id, asm.titulo).catch(() => {});
    }
    const achados = new Set(usuarios.map((u) => u.id));
    res.json({ msg: 'ok', vinculados, ignorados, nao_encontrados: ids.filter((i) => !achados.has(i)) });
  }
);

// Busca de pessoas para vincular (sem CPF na resposta). `excluir_assembleia` omite quem já está no evento.
router.get('/admin/pessoas', verificarAdmin, async (req, res) => {
  const q = String(req.query.q || '').trim().replace(/[%_\\]/g, '');
  const conds = [];
  if (q) {
    const like = sequelize.getDialect() === 'postgres' ? Op.iLike : Op.like;
    const pat = `%${q}%`;
    conds.push({ [Op.or]: ['nome', 'id', 'grupo', 'email'].map((c) => ({ [c]: { [like]: pat } })) });
  }
  if (req.query.excluir_assembleia) {
    const ja = await Participacao.findAll({
      where: { assembleia_id: String(req.query.excluir_assembleia) },
      attributes: ['usuario_id'],
    });
    if (ja.length) conds.push({ id: { [Op.notIn]: ja.map((p) => p.usuario_id) } });
  }
  const pessoas = await Usuario.findAll({
    where: conds.length ? { [Op.and]: conds } : undefined,
    order: [['nome', 'ASC']],
    limit: 50,
  });
  const parts = pessoas.length
    ? await Participacao.findAll({ where: { usuario_id: pessoas.map((p) => p.id) }, include: [Assembleia] })
    : [];
  const eventosPor = {};
  for (const part of parts) (eventosPor[part.usuario_id] ||= []).push(part.Assembleia ? part.Assembleia.titulo : '?');
  res.json(
    pessoas.map((u) => ({ id: u.id, nome: u.nome, grupo: u.grupo, email: u.email, eventos: eventosPor[u.id] || [] }))
  );
});

// O token identifica a participação (= o evento): check-in só afeta ESSE evento.
router.post(
  '/usuarios/:token/checkin',
  verificarAdmin,
  param('token').isString(),
  body('assembleia_id').optional({ values: 'falsy' }).isString(),
  handleValidation,
  async (req, res) => {
    const part = await Participacao.findOne({ where: { token: req.params.token } });
    if (!part) return res.status(404).json({});
    if (req.body.assembleia_id && req.body.assembleia_id !== part.assembleia_id) {
      return res.status(404).json({ detail: 'Este código não pertence ao evento selecionado.' });
    }
    part.checkin = !part.checkin;
    part.checkin_em = part.checkin ? new Date() : null;
    await part.save();
    res.json({ msg: 'ok', checkin: part.checkin, checkin_em: part.checkin_em });
  }
);

// Reenvia por e-mail o token DESTA participação (com o nome do evento).
router.post('/usuarios/:token/reenviar-email', verificarAdmin, param('token').isString(), handleValidation, async (req, res) => {
  const part = await Participacao.findOne({ where: { token: req.params.token }, include: [Usuario, Assembleia] });
  if (!part) return res.status(404).json({});
  if (!part.Usuario.email) return res.status(400).json({ detail: 'Delegado sem e-mail cadastrado.' });
  const ok = await enviarTokenEmail(part.Usuario.email, part.Usuario.nome, part.token, part.Usuario.id, part.Assembleia.titulo);
  if (!ok) return res.status(502).json({ detail: 'Não foi possível enviar o e-mail. Verifique a configuração do Brevo.' });
  res.json({ msg: 'ok' });
});

// Remove o delegado DESTE evento (participação + votos deste evento). A pessoa só é apagada
// se não participar de nenhum outro evento.
router.delete('/usuarios/:token', verificarAdmin, param('token').isString(), handleValidation, async (req, res) => {
  const part = await Participacao.findOne({ where: { token: req.params.token } });
  if (!part) return res.status(404).json({});
  await removerParticipacao(part);
  res.json({ msg: 'ok' });
});

router.delete('/grupos/:n', verificarAdmin, param('n').isString(), handleValidation, async (req, res) => {
  const asm = await resolverAssembleia(req.query.assembleia_id);
  if (req.query.assembleia_id && !asm) return res.status(404).json({ detail: 'Evento não encontrado' });
  if (!asm) return res.json({ msg: 'ok' });
  const parts = await Participacao.findAll({ where: { assembleia_id: asm.id }, include: [Usuario] });
  for (const part of parts) {
    // eslint-disable-next-line no-await-in-loop
    if (part.Usuario && part.Usuario.grupo === req.params.n) await removerParticipacao(part);
  }
  res.json({ msg: 'ok' });
});

// --- DASHBOARD DATA ---
router.get('/dados-admin', verificarAdmin, async (req, res) => {
  const asm = await resolverAssembleia(req.query.assembleia_id);
  if (req.query.assembleia_id && !asm) return res.status(404).json({ detail: 'Evento não encontrado' });
  if (!asm) return res.json({ pautas: [], assembleia: 'Nenhuma' });

  // "Esperados" = participantes DESTE evento (antes: todos os usuários cadastrados).
  const totalUsers = await Participacao.count({ where: { assembleia_id: asm.id } });
  let pautas = await Pauta.findAll({ where: { assembleia_id: asm.id } });
  pautas = pautas.slice().reverse();

  const allUsers = await Usuario.findAll();
  const usersMap = Object.fromEntries(allUsers.map((u) => [u.id, u]));

  const resultado = [];
  for (const p of pautas) {
    const votos = await Voto.findAll({ where: { pauta_id: p.id } });
    const cands = p.candidatos_str ? JSON.parse(p.candidatos_str) : [];
    const dets = [];
    let cont;

    if (p.tipo === 'SIMPLES') {
      cont = { favor: 0, contra: 0, abstencao: 0 };
      for (const v of votos) {
        const val = JSON.parse(v.escolha_str);
        if (val in cont) cont[val] += 1;
        const usr = usersMap[v.usuario_id];
        dets.push({ credencial: v.usuario_id, nome: usr ? usr.nome : '?', grupo: usr ? usr.grupo : '-', voto: val });
      }
    } else {
      cont = Object.fromEntries(cands.map((c) => [c, 0]));
      for (const v of votos) {
        const vals = JSON.parse(v.escolha_str);
        let vStr;
        if (Array.isArray(vals)) {
          for (const c of vals) if (c in cont) cont[c] += 1;
          vStr = vals.join(', ');
        } else {
          vStr = String(vals);
        }
        const usr = usersMap[v.usuario_id];
        dets.push({ credencial: v.usuario_id, nome: usr ? usr.nome : '?', grupo: usr ? usr.grupo : '-', voto: vStr });
      }
      cont = Object.fromEntries(Object.entries(cont).sort((a, b) => b[1] - a[1]));
    }

    let final = 'ANDAMENTO';
    if (p.status === 'ENCERRADA') {
      if (p.tipo === 'SIMPLES') {
        if (votos.length === 0) final = 'SEM VOTOS';
        else if (cont.favor > cont.contra) final = 'APROVADA';
        else if (cont.contra > cont.favor) final = 'REPROVADA';
        else final = 'EMPATE';
      } else {
        final = 'CONCLUÍDA';
      }
    }

    resultado.push({
      id: p.id,
      titulo: p.titulo,
      status: p.status,
      tipo: p.tipo,
      candidatos: cands,
      max_escolhas: p.max_escolhas,
      total_votos: votos.length,
      esperados: totalUsers,
      resultados: cont,
      resultado_final: final,
      votos_detalhados: dets,
    });
  }

  res.json({ pautas: resultado, assembleia: asm.titulo, assembleia_id: asm.id });
});

// --- PAUTAS CRUD ---
router.post(
  '/pautas',
  verificarAdmin,
  body('titulo').isString().trim().isLength({ min: 1, max: 300 }),
  body('tipo').isIn(['SIMPLES', 'ELEICAO']),
  body('candidatos').isArray(),
  body('max_escolhas').isInt({ min: 1, max: 50 }),
  body('assembleia_id').optional({ values: 'falsy' }).isString(),
  handleValidation,
  async (req, res) => {
    const asm = await eventoDaRequisicao(req, res, 'body');
    if (!asm) return;
    const nova = await Pauta.create({
      id: uuidv4(),
      titulo: req.body.titulo,
      assembleia_id: asm.id,
      tipo: req.body.tipo,
      max_escolhas: req.body.max_escolhas,
      candidatos_str: JSON.stringify(req.body.candidatos),
    });
    res.json(nova);
  }
);

router.put(
  '/pautas/:id',
  verificarAdmin,
  param('id').isString(),
  body('titulo').isString().trim().isLength({ min: 1, max: 300 }),
  body('tipo').isIn(['SIMPLES', 'ELEICAO']),
  body('candidatos').isArray(),
  body('max_escolhas').isInt({ min: 1, max: 50 }),
  handleValidation,
  async (req, res) => {
    const p = await Pauta.findByPk(req.params.id);
    if (!p) return res.status(404).json({});
    p.titulo = req.body.titulo;
    p.tipo = req.body.tipo;
    p.max_escolhas = req.body.max_escolhas;
    p.candidatos_str = JSON.stringify(req.body.candidatos);
    await p.save();
    res.json({ msg: 'ok' });
  }
);

router.delete('/pautas/:id', verificarAdmin, param('id').isString(), handleValidation, async (req, res) => {
  const p = await Pauta.findByPk(req.params.id);
  if (!p) return res.status(404).json({});
  await Voto.destroy({ where: { pauta_id: req.params.id } });
  await p.destroy();
  res.json({ msg: 'ok' });
});

router.post(
  '/pautas/:id/status',
  verificarAdmin,
  param('id').isString(),
  body('status').isIn(['AGUARDANDO', 'ABERTA', 'ENCERRADA']),
  handleValidation,
  async (req, res) => {
    const p = await Pauta.findByPk(req.params.id);
    if (!p) return res.status(404).json({});
    if (req.body.status === 'ABERTA') {
      await Pauta.update(
        { status: 'ENCERRADA' },
        { where: { assembleia_id: p.assembleia_id, status: 'ABERTA' } }
      );
    }
    p.status = req.body.status;
    await p.save();
    res.json({ msg: 'ok' });
  }
);

// --- EXPORT XLSX ---
router.get('/exportar', verificarAdmin, async (req, res) => {
  const asm = await resolverAssembleia(req.query.assembleia_id);
  if (req.query.assembleia_id && !asm) return res.status(404).json({ detail: 'Evento não encontrado' });
  const tn = asm ? asm.titulo : 'Relatorio';

  const wb = new ExcelJS.Workbook();
  const headerFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF002D62' } };
  const headerFont = { bold: true, color: { argb: 'FFFFFFFF' } };
  const center = { horizontal: 'center', vertical: 'middle' };
  const thinBorder = {
    top: { style: 'thin' },
    left: { style: 'thin' },
    bottom: { style: 'thin' },
    right: { style: 'thin' },
  };

  const ws1 = wb.addWorksheet('Resumo');
  ws1.mergeCells('A1:E1');
  ws1.getCell('A1').value = `RELATÓRIO: ${tn.toUpperCase()}`;
  ws1.getCell('A1').font = { size: 14, bold: true, color: { argb: 'FF002D62' } };
  ws1.getCell('A1').alignment = center;
  ws1.addRow(['Ordem', 'Pauta', 'Tipo', 'Status', 'Votos']);
  ws1.getRow(2).eachCell((cell) => {
    cell.font = headerFont;
    cell.fill = headerFill;
    cell.alignment = center;
  });

  const pautas = asm ? await Pauta.findAll({ where: { assembleia_id: asm.id } }) : [];
  let i = 1;
  for (const p of pautas) {
    const vCount = await Voto.count({ where: { pauta_id: p.id } });
    const row = ws1.addRow([i, p.titulo, p.tipo, p.status, vCount]);
    row.eachCell((cell) => {
      cell.border = thinBorder;
      cell.alignment = center;
    });
    i += 1;
  }

  const ws2 = wb.addWorksheet('Detalhamento Votos');
  ws2.addRow(['Pauta', 'ID', 'Nome', 'Grupo', 'Voto']);
  ws2.getRow(1).eachCell((cell) => {
    cell.font = headerFont;
    cell.fill = headerFill;
    cell.alignment = center;
  });
  const allUsers = await Usuario.findAll();
  const usersMap = Object.fromEntries(allUsers.map((u) => [u.id, u]));
  for (const p of pautas) {
    const votos = await Voto.findAll({ where: { pauta_id: p.id } });
    for (const v of votos) {
      const usr = usersMap[v.usuario_id];
      const val = JSON.parse(v.escolha_str);
      let vf;
      if (Array.isArray(val)) {
        vf = val.join(', ');
      } else {
        vf = val === 'favor' ? 'A FAVOR' : String(val).toUpperCase();
      }
      const row = ws2.addRow([p.titulo, v.usuario_id, usr ? usr.nome : '?', `GE ${usr ? usr.grupo : '-'}`, vf]);
      row.eachCell((cell) => {
        cell.border = thinBorder;
      });
    }
  }
  ws2.getColumn(1).width = 40;
  ws2.getColumn(3).width = 35;
  ws2.getColumn(5).width = 50;

  const ws3 = wb.addWorksheet('Credenciados');
  ws3.addRow(['ID', 'Nome', 'Grupo', 'Email', 'CPF', 'Token', 'Check-in', 'Check-in em']);
  ws3.getRow(1).eachCell((cell) => {
    cell.font = headerFont;
    cell.fill = headerFill;
    cell.alignment = center;
  });
  // Credenciados DESTE evento: token e check-in são os da participação.
  const partsEvento = asm ? await Participacao.findAll({ where: { assembleia_id: asm.id }, include: [Usuario] }) : [];
  for (const part of partsEvento) {
    const u = part.Usuario;
    if (!u) continue;
    const row = ws3.addRow([
      u.id,
      u.nome,
      u.grupo,
      u.email,
      u.cpf,
      part.token,
      part.checkin ? 'SIM' : 'NÃO',
      part.checkin_em ? new Date(part.checkin_em).toLocaleString('pt-BR') : '',
    ]);
    row.eachCell((cell) => {
      cell.border = thinBorder;
    });
  }
  ws3.getColumn(2).width = 35;
  ws3.getColumn(4).width = 35;
  ws3.getColumn(5).width = 15;

  res.setHeader('Content-Disposition', `attachment; filename="${tn.replace(/[^a-z0-9-_ ]/gi, '_')}.xlsx"`);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  await wb.xlsx.write(res);
  res.end();
});

module.exports = router;
