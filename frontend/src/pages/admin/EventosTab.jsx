import React, { useState } from 'react';
import { CalendarDays, Plus, Play, Trash2, Check } from 'lucide-react';
import client from '../../api/client';
import { Card, CardHeader } from '../../components/Card';
import Button from '../../components/Button';
import Field from '../../components/Field';
import Alert from '../../components/Alert';
import Badge from '../../components/Badge';
import DataTable from '../../components/DataTable';
import EmptyState from '../../components/EmptyState';
import { useConfirm } from '../../components/Dialog';
import useLoader from '../../hooks/useLoader';
import useAction from './useAction';

export default function EventosTab() {
  const [lista, setLista] = useState([]);
  const [ativa, setAtiva] = useState(null);
  const [titulo, setTitulo] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirm, confirmDialog] = useConfirm();
  const run = useAction();

  const { reload, error: loadError, loaded } = useLoader(async () => {
    const { data } = await client.get('/assembleias');
    setLista(data.lista);
    setAtiva(data.ativa);
  });

  async function handleAdd(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await client.post('/assembleias', { titulo });
      setTitulo('');
      reload();
    } catch (err) {
      setError(err.response?.data?.detail || 'Erro ao criar.');
    } finally {
      setSaving(false);
    }
  }

  async function handleAtivar(id) {
    if (await run(() => client.post(`/assembleias/${id}/ativar`), 'Evento ativado.')) reload();
  }

  async function handleDelete(a) {
    const ok = await confirm({
      title: 'Excluir evento?',
      message: `“${a.titulo}” e todas as pautas e votos associados serão removidos. Esta ação não pode ser desfeita.`,
      confirmLabel: 'Excluir evento',
    });
    if (ok && (await run(() => client.delete(`/assembleias/${a.id}`), 'Evento excluído.'))) reload();
  }

  const columns = [
    { key: 'titulo', label: 'Título', className: 'font-semibold' },
    {
      key: 'ativa',
      label: 'Ativa',
      render: (a) => (a.id === ativa ? <Badge tone="favor" icon={Check}>Ativa</Badge> : <span className="text-ink-soft">Não</span>),
    },
    {
      key: 'acoes',
      label: '',
      className: 'md:text-right',
      render: (a) => (
        <div className="flex justify-end gap-2">
          {a.id !== ativa && (
            <Button size="sm" variant="secondary" icon={Play} onClick={() => handleAtivar(a.id)}>
              Ativar
            </Button>
          )}
          <Button size="sm" variant="danger-soft" icon={Trash2} onClick={() => handleDelete(a)}>
            Excluir
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader icon={CalendarDays} title="Novo evento" subtitle="Cada evento agrupa suas pautas e votos. Só um fica ativo por vez." />
        {error && <Alert className="mb-4">{error}</Alert>}
        <form onSubmit={handleAdd} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <Field className="flex-1" label="Título do evento" value={titulo} onChange={(e) => setTitulo(e.target.value)} required />
          <Button type="submit" icon={Plus} loading={saving}>
            Criar evento
          </Button>
        </form>
      </Card>

      <Card animate={false}>
        <CardHeader title="Eventos" />
        {loadError && <Alert className="mb-4">{loadError}</Alert>}
        {loaded && lista.length === 0 ? (
          <EmptyState icon={CalendarDays} title="Nenhum evento criado" description="Crie o primeiro evento acima e ative-o para liberar pautas e delegados." />
        ) : (
          <DataTable columns={columns} rows={lista} rowKey={(a) => a.id} caption="Eventos (assembleias)" />
        )}
      </Card>
      {confirmDialog}
    </div>
  );
}
