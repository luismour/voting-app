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
    token: { type: DataTypes.STRING, unique: true },
    nome: { type: DataTypes.STRING },
    grupo: { type: DataTypes.STRING },
    cpf: { type: DataTypes.STRING },
    email: { type: DataTypes.STRING },
    checkin: { type: DataTypes.BOOLEAN, defaultValue: false },
    last_seen: { type: DataTypes.DATE, allowNull: true },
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

Assembleia.hasMany(Pauta, { foreignKey: 'assembleia_id' });
Pauta.belongsTo(Assembleia, { foreignKey: 'assembleia_id' });

Pauta.hasMany(Voto, { foreignKey: 'pauta_id' });
Voto.belongsTo(Pauta, { foreignKey: 'pauta_id' });

Usuario.hasMany(Voto, { foreignKey: 'usuario_id' });
Voto.belongsTo(Usuario, { foreignKey: 'usuario_id' });

module.exports = { sequelize, Admin, Assembleia, Usuario, Pauta, Voto };
