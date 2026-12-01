const express = require('express');
const crypto = require('crypto');
const { body, query, validationResult } = require('express-validator');
const { Op } = require('sequelize');

const { Usuario, Assembleia, Pauta, Voto } = require('../models');
const { validarCpf, onlyDigits } = require('../utils/cpf');
const { enviarTokenEmail } = require('../utils/email');
const { delegadoLoginLimiter } = require('../middleware/rateLimiters');

const router = express.Router();

function handleValidation(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ detail: errors.array()[0].msg });
  }
  next();
}

router.post(
  '/login',
  delegadoLoginLimiter,
  body('token').isString().trim().notEmpty(),
  body('cpf').isString().trim().notEmpty(),
  handleValidation,
  async (req, res) => {
    const tokenInput = req.body.token.trim().toUpperCase();
    const user = await Usuario.findOne({ where: { token: tokenInput } });
    if (!user) return res.status(404).json({ detail: 'Código de acesso inválido.' });

    if (!validarCpf(req.body.cpf)) return res.status(400).json({ detail: 'CPF inválido.' });

    const cpfDigitado = onlyDigits(req.body.cpf);
    const cpfSalvo = onlyDigits(user.cpf || '');
    if (cpfDigitado !== cpfSalvo) {
      return res.status(401).json({ detail: 'O CPF informado não corresponde a este código.' });
    }

    if (!user.checkin) {
      return res.status(403).json({ detail: 'Delegado não credenciado. Dirija-se à mesa.' });
    }

    if (user.last_seen) {
      const agora = new Date();
      const limite = new Date(agora.getTime() - 15 * 1000);
      if (user.last_seen > limite) {
        return res.status(409).json({ detail: 'Sessão ativa em outro dispositivo.' });
      }
    }

    user.last_seen = new Date();
    await user.save();

    return res.json({
      id: user.id,
      nome: user.nome,
      grupo: user.grupo,
      token: user.token,
      checkin: user.checkin,
      email: user.email,
    });
  }
);

router.post('/heartbeat', body('token').isString().notEmpty(), handleValidation, async (req, res) => {
  const user = await Usuario.findOne({ where: { token: req.body.token } });
  if (user) {
    user.last_seen = new Date();
    await user.save();
  }
  res.json({ status: 'alive' });
});

router.post('/logout-delegado', body('token').isString().notEmpty(), handleValidation, async (req, res) => {
  const user = await Usuario.findOne({ where: { token: req.body.token } });
  if (user) {
    user.last_seen = new Date(Date.now() - 10 * 60 * 1000);
    await user.save();
  }
  res.json({ status: 'logged_out' });
});

router.get('/pauta-ativa', query('credencial').optional().isString(), handleValidation, async (req, res) => {
  const credencial = req.query.credencial;
  const user = credencial ? await Usuario.findOne({ where: { token: credencial } }) : null;

  const asm = await Assembleia.findOne({ where: { ativa: true } });
  if (!asm) return res.json({ evento: 'Assembleia', pauta: null });

  let pauta = await Pauta.findOne({ where: { assembleia_id: asm.id, status: 'ABERTA' } });
  if (!pauta) {
    pauta = await Pauta.findOne({ where: { assembleia_id: asm.id }, order: [['id', 'DESC']] });
  }
  if (!pauta) return res.json({ evento: asm.titulo, pauta: null });

  const votosDb = await Voto.findAll({ where: { pauta_id: pauta.id } });
  const candidatosLista = pauta.candidatos_str ? JSON.parse(pauta.candidatos_str) : [];

  let contagem;
  if (pauta.tipo === 'SIMPLES') {
    contagem = { favor: 0, contra: 0, abstencao: 0 };
    for (const v of votosDb) {
      const val = JSON.parse(v.escolha_str);
      if (val in contagem) contagem[val] += 1;
    }
  } else {
    contagem = Object.fromEntries(candidatosLista.map((c) => [c, 0]));
    for (const v of votosDb) {
      const escolhas = JSON.parse(v.escolha_str);
      if (Array.isArray(escolhas)) {
        for (const c of escolhas) if (c in contagem) contagem[c] += 1;
      } else if (escolhas in contagem) {
        contagem[escolhas] += 1;
      }
    }
  }

  let podeVotar = true;
  let meusVotos = [];
  if (user) {
    const votoExistente = await Voto.findOne({ where: { pauta_id: pauta.id, usuario_id: user.id } });
    if (votoExistente) {
      podeVotar = false;
      const rawVoto = JSON.parse(votoExistente.escolha_str);
      meusVotos = Array.isArray(rawVoto) ? rawVoto : [rawVoto];
    }
  }

  res.json({
    evento: asm.titulo,
    pauta: {
      id: pauta.id,
      titulo: pauta.titulo,
      status: pauta.status,
      tipo: pauta.tipo,
      candidatos: candidatosLista,
      max_escolhas: pauta.max_escolhas,
      total_votos: votosDb.length,
    },
    meus_votos: meusVotos,
    pode_votar: podeVotar,
    resultados: contagem,
  });
});

router.post(
  '/votar',
  body('token').isString().notEmpty(),
  body('pauta_id').isString().notEmpty(),
  handleValidation,
  async (req, res) => {
    const { token, pauta_id: pautaId, opcao } = req.body;
    const user = await Usuario.findOne({ where: { token } });
    if (!user) return res.status(401).json({ detail: 'Token inválido' });
    if (!user.checkin) return res.status(403).json({ detail: 'Check-in necessário' });

    const pauta = await Pauta.findByPk(pautaId);
    if (!pauta || pauta.status !== 'ABERTA') return res.status(400).json({ detail: 'Votação fechada' });

    const existente = await Voto.findOne({ where: { pauta_id: pauta.id, usuario_id: user.id } });
    if (existente) return res.status(400).json({ detail: 'Já votou' });

    if (pauta.tipo === 'ELEICAO') {
      if (!Array.isArray(opcao)) return res.status(400).json({ detail: 'Erro formato lista' });
      if (opcao.length > pauta.max_escolhas) return res.status(400).json({ detail: 'Limite excedido' });
      const validos = JSON.parse(pauta.candidatos_str);
      for (const c of opcao) {
        if (!validos.includes(c)) return res.status(400).json({ detail: `Inválido: ${c}` });
      }
    } else if (!['favor', 'contra', 'abstencao'].includes(opcao)) {
      return res.status(400).json({ detail: 'Opção inválida' });
    }

    await Voto.create({ pauta_id: pauta.id, usuario_id: user.id, escolha_str: JSON.stringify(opcao) });
    res.json({ msg: 'Voto registrado' });
  }
);

router.get('/historico', query('credencial').isString().notEmpty(), handleValidation, async (req, res) => {
  const user = await Usuario.findOne({ where: { token: req.query.credencial } });
  if (!user) return res.json([]);

  const asm = await Assembleia.findOne({ where: { ativa: true } });
  if (!asm) return res.json([]);

  let pautas = await Pauta.findAll({ where: { assembleia_id: asm.id } });
  pautas = pautas.slice().reverse();

  const result = [];
  for (const p of pautas) {
    const voto = await Voto.findOne({ where: { pauta_id: p.id, usuario_id: user.id } });
    if (voto || p.status === 'ENCERRADA') {
      const vVal = voto ? JSON.parse(voto.escolha_str) : [];
      const vFmt = Array.isArray(vVal) ? vVal : vVal ? [vVal] : [];
      result.push({ titulo: p.titulo, status: p.status, votos: vFmt });
    }
  }
  res.json(result);
});

router.post(
  '/auto-cadastro',
  delegadoLoginLimiter,
  body('nome').isString().trim().isLength({ min: 1, max: 200 }),
  body('grupo').isString().trim().isLength({ min: 1, max: 50 }),
  body('cpf').isString().trim().notEmpty(),
  body('email').isEmail().normalizeEmail(),
  handleValidation,
  async (req, res) => {
    const { nome, grupo, cpf, email } = req.body;

    if (!validarCpf(cpf)) return res.status(400).json({ detail: 'CPF inválido. Verifique os números.' });

    const cpfLimpo = onlyDigits(cpf);
    const todos = await Usuario.findAll();
    for (const u of todos) {
      if (onlyDigits(u.cpf) === cpfLimpo) {
        return res.status(400).json({ detail: 'CPF já cadastrado' });
      }
    }

    const existentes = todos.filter((u) => u.grupo === grupo);
    let prox = 1;
    if (existentes.length) {
      try {
        prox = Math.max(...existentes.map((u) => parseInt(u.id.split('-')[1], 10))) + 1;
      } catch {
        prox = existentes.length + 1;
      }
    }
    const userId = `${grupo}-${prox}`;

    let token;
    for (let attempt = 0; attempt < 50; attempt++) {
      token = crypto.randomBytes(3).toString('hex').toUpperCase();
      // eslint-disable-next-line no-await-in-loop
      const clash = await Usuario.findOne({ where: { token } });
      if (!clash) break;
    }

    const nomeFormatado = nome
      .trim()
      .split(' ')
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');

    await Usuario.create({
      id: userId,
      nome: nomeFormatado,
      grupo,
      cpf,
      email,
      token,
      checkin: false,
    });

    // Fire-and-forget, matching the original's background task behavior.
    enviarTokenEmail(email, nome, token, userId).catch(() => {});

    res.json({ msg: 'Sucesso', token, id: userId });
  }
);

module.exports = router;
