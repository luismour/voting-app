import React, { useState } from 'react';
import { Gavel, Plus, Play, Square, Trash2, ChevronDown, Search, Inbox } from 'lucide-react';
import client from '../../api/client';
import { Card, CardHeader } from '../../components/Card';
import Button from '../../components/Button';
import Field from '../../components/Field';
import Alert from '../../components/Alert';
import Badge from '../../components/Badge';
import Stat from '../../components/Stat';
import DataTable from '../../components/DataTable';
import EmptyState from '../../components/EmptyState';
import VoteBadge from '../../components/VoteBadge';
import { useConfirm } from '../../components/Dialog';
import useLoader from '../../hooks/useLoader';
import useAction from './useAction';
import { cn } from '../../lib/cn';
import { STATUS_LABEL } from '../../lib/votes';

const STATUS_TONE = { AGUARDANDO: 'neutral', ABERTA: 'favor', ENCERRADA: 'info' };
const FILTROS = [
  ['TODAS', 'Todas'],
  ['AGUARDANDO', 'Aguardando'],
  ['ABERTA', 'Abertas'],
  ['ENCERRADA', 'Encerradas'],
];

function PautaCard({ p, onStatus, onDelete }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const pct = p.esperados > 0 ? (p.total_votos / p.esperados) * 100 : 0;
  const termo = q.trim().toLowerCase();
  const votos = (p.votos_detalhados || []).filter(
    (v) => !termo || [v.nome, v.grupo, v.credencial].some((x) => String(x).toLowerCase().includes(termo))
  );

  const columns = [
    { key: 'credencial', label: 'ID', className: 'font-mono' },
    { key: 'nome', label: 'Nome', className: 'font-semibold' },
    { key: 'grupo', label: 'Grupo' },
    {
      key: 'voto',
      label: 'Voto',
      render: (v) => (Array.isArray(v.voto) ? v.voto.join(', ') : <VoteBadge opcao={v.voto} />),
    },
  ];

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-xl font-semibold leading-tight">{p.titulo}</h3>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Badge tone={STATUS_TONE[p.status] || 'neutral'}>{STATUS_LABEL[p.status] || p.status}</Badge>
            <Badge tone="neutral">{p.tipo === 'ELEICAO' ? 'Eleição' : 'Votação simples'}</Badge>
            {p.resultado_final !== 'ANDAMENTO' && <Badge tone="sol">{p.resultado_final}</Badge>}
          </div>
        </div>
        <Stat className="w-full sm:w-56" label="Participação" value={`${p.total_votos} de ${p.esperados}`} hint="delegados votaram" progress={pct} />
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {p.status !== 'ABERTA' && (
          <Button size="sm" icon={Play} onClick={() => onStatus(p, 'ABERTA')}>
            Abrir votação
          </Button>
        )}
        {p.status === 'ABERTA' && (
          <Button size="sm" variant="secondary" icon={Square} onClick={() => onStatus(p, 'ENCERRADA')}>
            Encerrar
          </Button>
        )}
        <Button size="sm" variant="danger-soft" icon={Trash2} onClick={() => onDelete(p)}>
          Excluir
        </Button>
        <Button size="sm" variant="ghost" className="ml-auto" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          Ver votos ({p.votos_detalhados?.length || 0})
          <ChevronDown size={16} aria-hidden="true" className={cn('transition', open && 'rotate-180')} />
        </Button>
      </div>

      {open && (
        <div className="mt-4 border-t border-line pt-4">
          {(p.votos_detalhados || []).length === 0 ? (
            <p className="py-4 text-center text-ink-soft">Nenhum voto registrado ainda.</p>
          ) : (
            <>
              <Field className="mb-3 max-w-sm" label="Buscar votante" icon={Search} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nome, grupo ou ID" />
              {votos.length === 0 ? (
                <p className="py-4 text-center text-ink-soft">Nenhum resultado para “{q}”.</p>
              ) : (
                <DataTable columns={columns} rows={votos} rowKey={(v) => `${v.credencial}-${v.nome}`} caption={`Votos de ${p.titulo}`} />
              )}
            </>
          )}
        </div>
      )}
    </Card>
  );
}

export default function PautasTab({ assembleiaId }) {
  const [dados, setDados] = useState({ pautas: [], assembleia: '' });
  const [form, setForm] = useState({ titulo: '', tipo: 'SIMPLES', candidatos: '', max_escolhas: 1 });
  const [filtro, setFiltro] = useState('TODAS');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirm, confirmDialog] = useConfirm();
  const run = useAction();

  const { reload, error: loadError, loaded } = useLoader(async () => {
    const { data } = await client.get('/dados-admin', { params: { assembleia_id: assembleiaId } });
    setDados({ pautas: data.pautas || [], assembleia: data.assembleia || '' });
  }, 5000);

  async function handleAdd(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await client.post('/pautas', {
        assembleia_id: assembleiaId,
        titulo: form.titulo,
        tipo: form.tipo,
        max_escolhas: Number(form.max_escolhas),
        candidatos: form.candidatos
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean),
      });
      setForm({ titulo: '', tipo: 'SIMPLES', candidatos: '', max_escolhas: 1 });
      reload();
    } catch (err) {
      setError(err.response?.data?.detail || 'Erro ao criar pauta.');
    } finally {
      setSaving(false);
    }
  }

  async function setStatus(p, status) {
    if (status === 'ENCERRADA') {
      const ok = await confirm({
        title: 'Encerrar votação?',
        message: `Os delegados não poderão mais votar em “${p.titulo}” e o resultado será exibido no telão.`,
        confirmLabel: 'Encerrar votação',
        destructive: false,
      });
      if (!ok) return;
    }
    if (await run(() => client.post(`/pautas/${p.id}/status`, { status }), status === 'ABERTA' ? 'Votação aberta.' : 'Votação encerrada.')) reload();
  }

  async function handleDelete(p) {
    const ok = await confirm({
      title: 'Excluir pauta?',
      message: `“${p.titulo}” e todos os votos registrados serão removidos. Esta ação não pode ser desfeita.`,
      confirmLabel: 'Excluir pauta',
    });
    if (ok && (await run(() => client.delete(`/pautas/${p.id}`), 'Pauta excluída.'))) reload();
  }

  const visiveis = dados.pautas.filter((p) => filtro === 'TODAS' || p.status === filtro);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader icon={Gavel} title="Nova pauta" subtitle={dados.assembleia ? `Evento ativo: ${dados.assembleia}` : undefined} />
        {error && <Alert className="mb-4">{error}</Alert>}
        <form onSubmit={handleAdd} className="grid gap-4 md:grid-cols-2 md:items-start">
          <Field className="md:col-span-2" label="Título" value={form.titulo} onChange={(e) => setForm({ ...form, titulo: e.target.value })} required />
          <Field as="select" label="Tipo" value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })}>
            <option value="SIMPLES">Simples (favor/contra/abstenção)</option>
            <option value="ELEICAO">Eleição (candidatos)</option>
          </Field>
          {form.tipo === 'ELEICAO' && (
            <>
              <Field label="Máximo de escolhas" type="number" min={1} value={form.max_escolhas} onChange={(e) => setForm({ ...form, max_escolhas: e.target.value })} />
              <Field className="md:col-span-2" label="Candidatos" hint="Separe os nomes por vírgula." value={form.candidatos} onChange={(e) => setForm({ ...form, candidatos: e.target.value })} />
            </>
          )}
          <div className="md:col-span-2">
            <Button type="submit" icon={Plus} loading={saving}>
              Adicionar pauta
            </Button>
          </div>
        </form>
      </Card>

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar pautas por status">
        {FILTROS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={filtro === key}
            onClick={() => setFiltro(key)}
            className={cn(
              'min-h-10 rounded-full border px-4 text-sm font-semibold transition',
              filtro === key ? 'border-brand bg-brand text-on-brand' : 'border-line-strong bg-surface text-ink hover:bg-sunken'
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {loadError && <Alert>{loadError}</Alert>}

      {loaded && visiveis.length === 0 ? (
        <Card animate={false}>
          <EmptyState
            icon={Inbox}
            title={dados.pautas.length === 0 ? 'Nenhuma pauta ainda' : 'Nenhuma pauta neste filtro'}
            description={dados.pautas.length === 0 ? 'Adicione a primeira pauta acima. Ela só aparece para os delegados quando você abrir a votação.' : 'Escolha outro filtro para ver as demais pautas.'}
          />
        </Card>
      ) : (
        visiveis.map((p) => <PautaCard key={p.id} p={p} onStatus={setStatus} onDelete={handleDelete} />)
      )}
      {confirmDialog}
    </div>
  );
}
