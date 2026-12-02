const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Admin = sequelize.define(
  'Admin',
  {
    usuario: { type: DataTypes.STRING, primaryKey: true },
    senha_hash: { type: DataTypes.STRING, allowNull: false },
  },
  { tableName: 'admins', timestamps: false }
);

const Assembleia = sequelize.define(
  'Assembleia',
  {
    id: { type: DataTypes.STRING, primaryKey: true },
    titulo: { type: DataTypes.STRING, allowNull: false },
    ativa: { type: DataTypes.BOOLEAN, defaultValue: false },
  },
  { tableName: 'assembleias', timestamps: false }
);

const Usuario = sequelize.define(
  'Usuario',
  {
    id: { type: DataTypes.STRING, primaryKey: true },
    nome: { type: DataTypes.STRING },
    grupo: { type: DataTypes.STRING },
    cpf: { type: DataTypes.STRING },
    email: { type: DataTypes.STRING },
    // token, checkin e last_seen agora vivem em Participacao (um conjunto por evento).
    // As colunas antigas continuam existindo em bancos legados (ver migrations/participacoes.js).
  },
  { tableName: 'usuarios', timestamps: false }
);

const Pauta = sequelize.define(
  'Pauta',
  {
    id: { type: DataTypes.STRING, primaryKey: true },
    titulo: { type: DataTypes.STRING },
    assembleia_id: { type: DataTypes.STRING },
    status: { type: DataTypes.STRING, defaultValue: 'AGUARDANDO' },
    tipo: { type: DataTypes.STRING, defaultValue: 'SIMPLES' },
    max_escolhas: { type: DataTypes.INTEGER, defaultValue: 1 },
    candidatos_str: { type: DataTypes.TEXT, defaultValue: '' },
  },
  { tableName: 'pautas', timestamps: false }
);

const Voto = sequelize.define(
  'Voto',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    pauta_id: { type: DataTypes.STRING },
    usuario_id: { type: DataTypes.STRING },
    escolha_str: { type: DataTypes.TEXT },
  },
  { tableName: 'votos', timestamps: false }
);

// Participação = vínculo de uma pessoa (Usuario) a um evento (Assembleia).
// Token, check-in e presença (last_seen) são ISOLADOS por evento.
const Participacao = sequelize.define(
  'Participacao',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    assembleia_id: { type: DataTypes.STRING, allowNull: false },
    usuario_id: { type: DataTypes.STRING, allowNull: false },
    token: { type: DataTypes.STRING, allowNull: false, unique: true },
    checkin: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    checkin_em: { type: DataTypes.DATE, allowNull: true },
    last_seen: { type: DataTypes.DATE, allowNull: true },
    criado_em: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  },
  {
    tableName: 'participacoes',
    timestamps: false,
    indexes: [{ unique: true, fields: ['assembleia_id', 'usuario_id'], name: 'participacoes_evento_usuario_uq' }],
  }
);

Assembleia.hasMany(Participacao, { foreignKey: 'assembleia_id' });
Participacao.belongsTo(Assembleia, { foreignKey: 'assembleia_id' });

Usuario.hasMany(Participacao, { foreignKey: 'usuario_id' });
Participacao.belongsTo(Usuario, { foreignKey: 'usuario_id' });

Assembleia.hasMany(Pauta, { foreignKey: 'assembleia_id' });
Pauta.belongsTo(Assembleia, { foreignKey: 'assembleia_id' });

Pauta.hasMany(Voto, { foreignKey: 'pauta_id' });
Voto.belongsTo(Pauta, { foreignKey: 'pauta_id' });

Usuario.hasMany(Voto, { foreignKey: 'usuario_id' });
Voto.belongsTo(Usuario, { foreignKey: 'usuario_id' });

module.exports = { sequelize, Admin, Assembleia, Usuario, Participacao, Pauta, Voto };
