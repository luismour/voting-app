const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const ExcelJS = require('exceljs');
const { body, param, validationResult } = require('express-validator');

const { Admin, Assembleia, Usuario, Pauta, Voto } = require('../models');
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
  const asm = await Assembleia.findOne({ where: { ativa: true } });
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
    pauta: {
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
router.get('/admin/lista-para-email', verificarAdmin, async (req, res) => {
  const { Op } = require('sequelize');
  const users = await Usuario.findAll({ where: { email: { [Op.and]: [{ [Op.ne]: null }, { [Op.ne]: '' }] } } });
  res.json(users.map((u) => ({ nome: u.nome, email: u.email, token: u.token, id: u.id })));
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

// --- GRUPOS (batch delegate creation) ---
router.post(
  '/grupos',
  verificarAdmin,
  body('numero').isString().trim().notEmpty(),
  body('nomes').isArray({ min: 1 }),
  body('nomes.*').isString().trim().isLength({ min: 1, max: 200 }),
  handleValidation,
  async (req, res) => {
    const { numero, nomes } = req.body;
    const todos = await Usuario.findAll({ where: { grupo: numero } });
    let prox = 1;
    if (todos.length) {
      try {
        prox = Math.max(...todos.map((x) => parseInt(x.id.split('-')[1], 10))) + 1;
      } catch {
        prox = todos.length + 1;
      }
    }

    const novos = [];
    for (const nome of nomes) {
      const uid = `${numero}-${prox}`;
      let t;
      // Loop bounded to avoid a pathological infinite loop; token space
      // (16.7M combinations) makes collisions here astronomically unlikely.
      for (let attempt = 0; attempt < 50; attempt++) {
        t = crypto.randomBytes(3).toString('hex').toUpperCase();
        // eslint-disable-next-line no-await-in-loop
        const clash = await Usuario.findOne({ where: { token: t } });
        if (!clash) break;
      }
      const usr = await Usuario.create({
        id: uid,
        nome: nome.trim(),
        grupo: numero,
        token: t,
        checkin: false,
        cpf: '',
        email: '',
      });
      novos.push(usr);
      prox += 1;
    }
    res.json({ msg: 'ok', delegados: novos });
  }
);

router.get('/grupos', verificarAdmin, async (req, res) => {
  const users = await Usuario.findAll();
  const agg = {};
  for (const user of users) {
    if (!agg[user.grupo]) agg[user.grupo] = [];
    agg[user.grupo].push(user);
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

router.post('/usuarios/:token/checkin', verificarAdmin, param('token').isString(), handleValidation, async (req, res) => {
  const usr = await Usuario.findOne({ where: { token: req.params.token } });
  if (!usr) return res.status(404).json({});
  usr.checkin = !usr.checkin;
  await usr.save();
  res.json({ msg: 'ok' });
});

router.delete('/usuarios/:token', verificarAdmin, param('token').isString(), handleValidation, async (req, res) => {
  const usr = await Usuario.findOne({ where: { token: req.params.token } });
  if (!usr) return res.status(404).json({});
  await Voto.destroy({ where: { usuario_id: usr.id } });
  await usr.destroy();
  res.json({ msg: 'ok' });
});

router.delete('/grupos/:n', verificarAdmin, param('n').isString(), handleValidation, async (req, res) => {
  const usrs = await Usuario.findAll({ where: { grupo: req.params.n } });
  for (const usr of usrs) {
    await Voto.destroy({ where: { usuario_id: usr.id } });
    await usr.destroy();
  }
  res.json({ msg: 'ok' });
});

// --- DASHBOARD DATA ---
router.get('/dados-admin', verificarAdmin, async (req, res) => {
  const asm = await Assembleia.findOne({ where: { ativa: true } });
  if (!asm) return res.json({ pautas: [], assembleia: 'Nenhuma' });

  const totalUsers = await Usuario.count();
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

  res.json({ pautas: resultado, assembleia: asm.titulo });
});

// --- PAUTAS CRUD ---
router.post(
  '/pautas',
  verificarAdmin,
  body('titulo').isString().trim().isLength({ min: 1, max: 300 }),
  body('tipo').isIn(['SIMPLES', 'ELEICAO']),
  body('candidatos').isArray(),
  body('max_escolhas').isInt({ min: 1, max: 50 }),
  handleValidation,
  async (req, res) => {
    const asm = await Assembleia.findOne({ where: { ativa: true } });
    if (!asm) return res.status(400).json({ detail: 'Sem assembleia' });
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
  const asm = await Assembleia.findOne({ where: { ativa: true } });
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
  ws3.addRow(['ID', 'Nome', 'Grupo', 'Email', 'CPF', 'Token', 'Check-in']);
  ws3.getRow(1).eachCell((cell) => {
    cell.font = headerFont;
    cell.fill = headerFill;
    cell.alignment = center;
  });
  for (const u of allUsers) {
    const row = ws3.addRow([u.id, u.nome, u.grupo, u.email, u.cpf, u.token, u.checkin ? 'SIM' : 'NÃO']);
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
