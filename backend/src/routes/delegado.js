const express = require('express');
const { body, query, validationResult } = require('express-validator');

const { Usuario, Assembleia, Participacao, Pauta, Voto } = require('../models');
const { resolverAssembleia, criarParticipacao, criarUsuarioComParticipacao } = require('../utils/participacoes');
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
    // O token pertence a UMA participação (= um evento). Todo o fluxo a partir daqui vale só para ele.
    const part = await Participacao.findOne({ where: { token: tokenInput }, include: [Usuario, Assembleia] });
    if (!part) return res.status(404).json({ detail: 'Código de acesso inválido.' });
    const user = part.Usuario;
    const evento = part.Assembleia;

    if (!validarCpf(req.body.cpf)) return res.status(400).json({ detail: 'CPF inválido.' });

    const cpfDigitado = onlyDigits(req.body.cpf);
    const cpfSalvo = onlyDigits(user.cpf || '');
    if (cpfDigitado !== cpfSalvo) {
      return res.status(401).json({ detail: 'O CPF informado não corresponde a este código.' });
    }

    if (!part.checkin) {
      return res.status(403).json({
        detail: `Delegado não credenciado no evento "${evento.titulo}". Dirija-se à mesa.`,
      });
    }

    if (part.last_seen) {
      const agora = new Date();
      const limite = new Date(agora.getTime() - 15 * 1000);
      if (part.last_seen > limite) {
        return res.status(409).json({ detail: 'Sessão ativa em outro dispositivo.' });
      }
    }

    part.last_seen = new Date();
    await part.save();

    return res.json({
      id: user.id,
      nome: user.nome,
      grupo: user.grupo,
      token: part.token,
      checkin: part.checkin,
      email: user.email,
      assembleia_id: evento.id,
      evento: { id: evento.id, titulo: evento.titulo },
    });
  }
);

router.post('/heartbeat', body('token').isString().notEmpty(), handleValidation, async (req, res) => {
  const part = await Participacao.findOne({ where: { token: req.body.token } });
  if (part) {
    part.last_seen = new Date();
    await part.save();
  }
  res.json({ status: 'alive' });
});

router.post('/logout-delegado', body('token').isString().notEmpty(), handleValidation, async (req, res) => {
  const part = await Participacao.findOne({ where: { token: req.body.token } });
  if (part) {
    part.last_seen = new Date(Date.now() - 10 * 60 * 1000);
    await part.save();
  }
  res.json({ status: 'logged_out' });
});

router.get('/pauta-ativa', query('credencial').optional().isString(), handleValidation, async (req, res) => {
  const credencial = req.query.credencial;
  const part = credencial ? await Participacao.findOne({ where: { token: credencial } }) : null;

  // Com token válido, vale o evento DA PARTICIPAÇÃO (não o evento "ativo" global).
  // Sem token (ou token inválido) mantém o comportamento antigo: evento ativo, só leitura.
  const asm = part ? await Assembleia.findByPk(part.assembleia_id) : await Assembleia.findOne({ where: { ativa: true } });
  if (!asm) return res.json({ evento: 'Assembleia', pauta: null });

  let pauta = await Pauta.findOne({ where: { assembleia_id: asm.id, status: 'ABERTA' } });
  if (!pauta) {
    pauta = await Pauta.findOne({ where: { assembleia_id: asm.id }, order: [['id', 'DESC']] });
  }
  if (!pauta) return res.json({ evento: asm.titulo, evento_id: asm.id, pauta: null });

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
  if (part) {
    const votoExistente = await Voto.findOne({ where: { pauta_id: pauta.id, usuario_id: part.usuario_id } });
    if (votoExistente) {
      podeVotar = false;
      const rawVoto = JSON.parse(votoExistente.escolha_str);
      meusVotos = Array.isArray(rawVoto) ? rawVoto : [rawVoto];
    }
  }

  res.json({
    evento: asm.titulo,
    evento_id: asm.id,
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
    const part = await Participacao.findOne({ where: { token } });
    if (!part) return res.status(401).json({ detail: 'Token inválido' });
    // Check-in é por evento: só vale o check-in da participação a que este token pertence.
    if (!part.checkin) return res.status(403).json({ detail: 'Check-in necessário' });

    const pauta = await Pauta.findByPk(pautaId);
    if (!pauta) return res.status(400).json({ detail: 'Votação fechada' });
    if (pauta.assembleia_id !== part.assembleia_id) {
      return res.status(403).json({ detail: 'Este código não vale para o evento desta pauta.' });
    }
    if (pauta.status !== 'ABERTA') return res.status(400).json({ detail: 'Votação fechada' });

    const existente = await Voto.findOne({ where: { pauta_id: pauta.id, usuario_id: part.usuario_id } });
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

    await Voto.create({ pauta_id: pauta.id, usuario_id: part.usuario_id, escolha_str: JSON.stringify(opcao) });
    res.json({ msg: 'Voto registrado' });
  }
);

router.get('/historico', query('credencial').isString().notEmpty(), handleValidation, async (req, res) => {
  const part = await Participacao.findOne({ where: { token: req.query.credencial } });
  if (!part) return res.json([]);

  let pautas = await Pauta.findAll({ where: { assembleia_id: part.assembleia_id } });
  pautas = pautas.slice().reverse();

  const result = [];
  for (const p of pautas) {
    const voto = await Voto.findOne({ where: { pauta_id: p.id, usuario_id: part.usuario_id } });
    if (voto || p.status === 'ENCERRADA') {
      const vVal = voto ? JSON.parse(voto.escolha_str) : [];
      const vFmt = Array.isArray(vVal) ? vVal : vVal ? [vVal] : [];
      result.push({ titulo: p.titulo, status: p.status, votos: vFmt });
    }
  }
  res.json(result);
});

// Lista pública (id + título) para o formulário de cadastro escolher o evento.
router.get('/eventos', async (req, res) => {
  const lista = await Assembleia.findAll({ attributes: ['id', 'titulo', 'ativa'] });
  res.json(lista);
});

router.post(
  '/auto-cadastro',
  delegadoLoginLimiter,
  body('nome').isString().trim().isLength({ min: 1, max: 200 }),
  body('grupo').isString().trim().isLength({ min: 1, max: 50 }),
  body('cpf').isString().trim().notEmpty(),
  body('email').isEmail().normalizeEmail(),
  body('assembleia_id').optional({ values: 'falsy' }).isString(),
  handleValidation,
  async (req, res) => {
    const { nome, grupo, cpf, email } = req.body;

    if (!validarCpf(cpf)) return res.status(400).json({ detail: 'CPF inválido. Verifique os números.' });

    // Evento de destino: o informado ou, na falta dele, o evento ativo (compatibilidade).
    const asm = await resolverAssembleia(req.body.assembleia_id);
    if (!asm) {
      return res.status(req.body.assembleia_id ? 404 : 400).json({
        detail: req.body.assembleia_id ? 'Evento não encontrado.' : 'Nenhum evento disponível para cadastro.',
      });
    }

    const cpfLimpo = onlyDigits(cpf);
    const todos = await Usuario.findAll();
    const pessoa = todos.find((u) => u.cpf && onlyDigits(u.cpf) === cpfLimpo);

    let usuario;
    let participacao;

    if (pessoa) {
      // Mesma pessoa em outro evento: reaproveita o cadastro e cria uma participação NOVA
      // (token e check-in próprios deste evento).
      const jaNoEvento = await Participacao.findOne({ where: { assembleia_id: asm.id, usuario_id: pessoa.id } });
      if (jaNoEvento) return res.status(400).json({ detail: 'CPF já cadastrado neste evento' });
      usuario = pessoa;
      if (!usuario.email) {
        usuario.email = email;
        await usuario.save();
      }
      participacao = await criarParticipacao({ usuarioId: usuario.id, assembleiaId: asm.id });
    } else {
      const nomeFormatado = nome
        .trim()
        .split(' ')
        .filter(Boolean)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(' ');
      ({ usuario, participacao } = await criarUsuarioComParticipacao({
        dados: { nome: nomeFormatado, grupo, cpf, email },
        assembleiaId: asm.id,
      }));
    }

    // Fire-and-forget, matching the original's background task behavior.
    enviarTokenEmail(email, usuario.nome, participacao.token, usuario.id, asm.titulo).catch(() => {});

    res.json({ msg: 'Sucesso', token: participacao.token, id: usuario.id, evento: asm.titulo, assembleia_id: asm.id });
  }
);

module.exports = router;
