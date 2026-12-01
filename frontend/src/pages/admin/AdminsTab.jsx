import React, { useState } from 'react';
import { ShieldCheck, Plus, Trash2, UserRound, KeyRound } from 'lucide-react';
import client from '../../api/client';
import { Card, CardHeader } from '../../components/Card';
import Button from '../../components/Button';
import Field from '../../components/Field';
import Alert from '../../components/Alert';
import Badge from '../../components/Badge';
import DataTable from '../../components/DataTable';
import { useConfirm } from '../../components/Dialog';
import useLoader from '../../hooks/useLoader';
import useAction from './useAction';

export default function AdminsTab({ currentUser }) {
  const [admins, setAdmins] = useState([]);
  const [usuario, setUsuario] = useState('');
  const [senha, setSenha] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirm, confirmDialog] = useConfirm();
  const run = useAction();

  const { reload, error: loadError } = useLoader(async () => {
    const { data } = await client.get('/admins');
    setAdmins(data);
  });

  async function handleAdd(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await client.post('/admins', { usuario, senha });
      setUsuario('');
      setSenha('');
      reload();
    } catch (err) {
      setError(err.response?.data?.detail || 'Erro ao criar admin.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(nome) {
    const ok = await confirm({
      title: 'Remover administrador?',
      message: `“${nome}” perderá o acesso ao painel.`,
      confirmLabel: 'Remover',
    });
    if (ok && (await run(() => client.delete(`/admins/${nome}`), 'Administrador removido.'))) reload();
  }

  const columns = [
    { key: 'usuario', label: 'Usuário', className: 'font-semibold' },
    {
      key: 'acoes',
      label: '',
      className: 'md:text-right',
      render: (a) =>
        a.usuario === currentUser ? (
          <Badge tone="info">Você</Badge>
        ) : (
          <Button size="sm" variant="danger-soft" icon={Trash2} onClick={() => handleDelete(a.usuario)}>
            Remover
          </Button>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader icon={ShieldCheck} title="Novo administrador" />
        {error && <Alert className="mb-4">{error}</Alert>}
        <form onSubmit={handleAdd} className="grid gap-3 sm:grid-cols-2 sm:items-start">
          <Field label="Usuário" icon={UserRound} value={usuario} onChange={(e) => setUsuario(e.target.value)} autoCapitalize="none" required />
          <Field label="Senha" icon={KeyRound} type="password" minLength={8} value={senha} onChange={(e) => setSenha(e.target.value)} hint="Mínimo de 8 caracteres." autoComplete="new-password" required />
          <div className="sm:col-span-2">
            <Button type="submit" icon={Plus} loading={saving}>
              Adicionar admin
            </Button>
          </div>
        </form>
      </Card>
      <Card animate={false}>
        <CardHeader title="Administradores" />
        {loadError && <Alert className="mb-4">{loadError}</Alert>}
        <DataTable columns={columns} rows={admins} rowKey={(a) => a.usuario} caption="Administradores" />
      </Card>
      {confirmDialog}
    </div>
  );
}
