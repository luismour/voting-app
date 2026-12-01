import React, { useState } from 'react';
import { Users, Plus, Trash2, UserCheck, UserX, Search, UsersRound } from 'lucide-react';
import client from '../../api/client';
import { Card, CardHeader } from '../../components/Card';
import Button from '../../components/Button';
import Field from '../../components/Field';
import Alert from '../../components/Alert';
import Badge from '../../components/Badge';
import Stat from '../../components/Stat';
import DataTable from '../../components/DataTable';
import EmptyState from '../../components/EmptyState';
import { useConfirm } from '../../components/Dialog';
import useLoader from '../../hooks/useLoader';
import useAction from './useAction';

export default function GruposTab() {
  const [grupos, setGrupos] = useState([]);
  const [numero, setNumero] = useState('');
  const [nomes, setNomes] = useState('');
  const [q, setQ] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirm, confirmDialog] = useConfirm();
  const run = useAction();

  const { reload, error: loadError, loaded } = useLoader(async () => {
    const { data } = await client.get('/grupos');
    setGrupos(data);
  });

  async function handleAdd(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await client.post('/grupos', {
        numero,
        nomes: nomes.split('\n').map((n) => n.trim()).filter(Boolean),
      });
      setNumero('');
      setNomes('');
      reload();
    } catch (err) {
      setError(err.response?.data?.detail || 'Erro ao adicionar delegados.');
    } finally {
      setSaving(false);
    }
  }

  async function toggleCheckin(d) {
    if (await run(() => client.post(`/usuarios/${d.token}/checkin`), d.checkin ? 'Check-in desfeito.' : 'Check-in realizado.')) reload();
  }

  async function delUser(d) {
    const ok = await confirm({
      title: 'Remover delegado?',
      message: `${d.nome} e os votos registrados por ele serão removidos.`,
      confirmLabel: 'Remover delegado',
    });
    if (ok && (await run(() => client.delete(`/usuarios/${d.token}`), 'Delegado removido.'))) reload();
  }

  async function delGrupo(g) {
    const ok = await confirm({
      title: `Remover o grupo ${g.numero}?`,
      message: `Todos os ${g.quantidade} delegados do grupo e seus votos serão removidos.`,
      confirmLabel: 'Remover grupo',
    });
    if (ok && (await run(() => client.delete(`/grupos/${g.numero}`), 'Grupo removido.'))) reload();
  }

  const termo = q.trim().toLowerCase();
  const filtrados = grupos
    .map((g) => ({
      ...g,
      delegados: !termo
        ? g.delegados
        : String(g.numero).toLowerCase().includes(termo)
          ? g.delegados
          : g.delegados.filter((d) => [d.nome, d.token, d.id].some((x) => String(x).toLowerCase().includes(termo))),
    }))
    .filter((g) => !termo || g.delegados.length > 0);

  const totalDel = grupos.reduce((s, g) => s + g.delegados.length, 0);
  const totalCheck = grupos.reduce((s, g) => s + g.delegados.filter((d) => d.checkin).length, 0);

  const columns = (g) => [
    { key: 'id', label: 'ID', className: 'font-mono' },
    { key: 'nome', label: 'Nome', className: 'font-semibold' },
    { key: 'token', label: 'Token', className: 'font-mono tracking-wider' },
    {
      key: 'checkin',
      label: 'Check-in',
      render: (d) => (d.checkin ? <Badge tone="favor">Credenciado</Badge> : <Badge tone="neutral">Pendente</Badge>),
    },
    {
      key: 'acoes',
      label: '',
      className: 'md:text-right',
      render: (d) => (
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="secondary" icon={d.checkin ? UserX : UserCheck} onClick={() => toggleCheckin(d)}>
            {d.checkin ? 'Desfazer' : 'Check-in'}
          </Button>
          <Button size="sm" variant="danger-soft" icon={Trash2} aria-label={`Remover ${d.nome} do grupo ${g.numero}`} onClick={() => delUser(d)} />
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader icon={Users} title="Adicionar delegados" subtitle="Informe o número do grupo e um nome por linha." />
        {error && <Alert className="mb-4">{error}</Alert>}
        <form onSubmit={handleAdd} className="grid gap-4 md:grid-cols-[12rem_1fr] md:items-start">
          <Field label="Número do grupo" value={numero} onChange={(e) => setNumero(e.target.value)} required />
          <Field as="textarea" rows={4} label="Nomes (um por linha)" value={nomes} onChange={(e) => setNomes(e.target.value)} required />
          <div className="md:col-span-2">
            <Button type="submit" icon={Plus} loading={saving}>
              Adicionar delegados
            </Button>
          </div>
        </form>
      </Card>

      {loadError && <Alert>{loadError}</Alert>}

      {loaded && grupos.length === 0 ? (
        <Card animate={false}>
          <EmptyState icon={UsersRound} title="Nenhum delegado cadastrado" description="Adicione os delegados de um grupo acima, ou peça que se cadastrem em /cadastro." />
        </Card>
      ) : (
        <>
          <Card animate={false} className="grid gap-4 sm:grid-cols-[1fr_1fr_2fr] sm:items-end">
            <Stat label="Credenciados" value={`${totalCheck} de ${totalDel}`} progress={totalDel ? (totalCheck / totalDel) * 100 : 0} />
            <Stat label="Grupos" value={grupos.length} />
            <Field label="Buscar" icon={Search} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Grupo, nome, ID ou token" />
          </Card>

          {filtrados.length === 0 && <p className="py-6 text-center text-ink-soft">Nenhum resultado para “{q}”.</p>}

          {filtrados.map((g) => (
            <Card key={g.numero}>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-display text-xl font-semibold">
                  Grupo {g.numero} <span className="font-sans text-base font-normal text-ink-soft">({g.quantidade})</span>
                </h3>
                <Button size="sm" variant="danger-soft" icon={Trash2} onClick={() => delGrupo(g)}>
                  Remover grupo
                </Button>
              </div>
              <DataTable columns={columns(g)} rows={g.delegados} rowKey={(d) => d.id} caption={`Delegados do grupo ${g.numero}`} />
            </Card>
          ))}
        </>
      )}
      {confirmDialog}
    </div>
  );
}
