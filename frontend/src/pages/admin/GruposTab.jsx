import React, { useEffect, useState } from 'react';
import { Users, Plus, Trash2, UserCheck, UserX, Search, UsersRound, Mail, Link2 } from 'lucide-react';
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
import { useToast } from '../../components/Toast';
import useLoader from '../../hooks/useLoader';
import useAction from './useAction';

const horaBR = (iso) =>
  iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';

// Vincula pessoas já cadastradas (em outros eventos) a ESTE evento; cada vínculo ganha token próprio.
function VincularCard({ assembleiaId, eventoTitulo, onDone }) {
  const toast = useToast();
  const [q, setQ] = useState('');
  const [pessoas, setPessoas] = useState([]);
  const [buscou, setBuscou] = useState(false);
  const [vinculando, setVinculando] = useState('');

  useEffect(() => {
    if (q.trim().length < 2) {
      setPessoas([]);
      setBuscou(false);
      return undefined;
    }
    const t = setTimeout(async () => {
      try {
        const { data } = await client.get('/admin/pessoas', { params: { q: q.trim(), excluir_assembleia: assembleiaId } });
        setPessoas(data);
      } catch {
        setPessoas([]);
      } finally {
        setBuscou(true);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [q, assembleiaId]);

  async function vincular(p) {
    setVinculando(p.id);
    try {
      await client.post(`/assembleias/${assembleiaId}/participantes`, { usuario_ids: [p.id] });
      toast.success(
        p.email
          ? `${p.nome} vinculado(a). O novo código foi enviado por e-mail.`
          : `${p.nome} vinculado(a). Sem e-mail cadastrado: informe o código na tabela.`
      );
      setPessoas((l) => l.filter((x) => x.id !== p.id));
      onDone();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Não foi possível vincular.');
    } finally {
      setVinculando('');
    }
  }

  return (
    <Card>
      <CardHeader
        icon={Link2}
        title="Vincular delegados já cadastrados"
        subtitle={`Quem já participou de outro evento recebe um código NOVO e check-in próprio em “${eventoTitulo}”.`}
      />
      <Field label="Buscar pessoa" icon={Search} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nome, ID, grupo ou e-mail (mín. 2 letras)" />
      {buscou && pessoas.length === 0 && <p className="mt-3 text-sm text-ink-soft">Ninguém encontrado fora deste evento.</p>}
      {pessoas.length > 0 && (
        <ul className="mt-3 divide-y divide-line rounded-control border border-line">
          {pessoas.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
              <div className="min-w-0">
                <p className="font-semibold">
                  {p.nome} <span className="font-mono text-sm font-normal text-ink-soft">{p.id}</span>
                </p>
                <p className="text-sm text-ink-soft">
                  Grupo {p.grupo}
                  {p.eventos.length > 0 && <> · já em: {p.eventos.join(', ')}</>}
                </p>
              </div>
              <Button size="sm" variant="secondary" icon={Plus} loading={vinculando === p.id} onClick={() => vincular(p)}>
                Vincular
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export default function GruposTab({ assembleiaId, eventoTitulo }) {
  const toast = useToast();
  const [grupos, setGrupos] = useState([]);
  const [numero, setNumero] = useState('');
  const [nomes, setNomes] = useState('');
  const [q, setQ] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirm, confirmDialog] = useConfirm();
  const run = useAction();

  const { reload, error: loadError, loaded } = useLoader(async () => {
    const { data } = await client.get('/grupos', { params: { assembleia_id: assembleiaId } });
    setGrupos(data);
  });

  async function handleAdd(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await client.post('/grupos', {
        assembleia_id: assembleiaId,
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
    const ok = await run(
      () => client.post(`/usuarios/${d.token}/checkin`, { assembleia_id: assembleiaId }),
      d.checkin ? 'Check-in desfeito neste evento.' : 'Check-in realizado neste evento.'
    );
    if (ok) reload();
  }

  async function reenviar(d) {
    await run(() => client.post(`/usuarios/${d.token}/reenviar-email`), `Código enviado para ${d.email}.`);
  }

  async function delUser(d) {
    const ok = await confirm({
      title: 'Remover delegado do evento?',
      message: `${d.nome} será removido(a) de “${eventoTitulo}” e os votos dele(a) neste evento serão apagados. A participação em outros eventos não muda.`,
      confirmLabel: 'Remover do evento',
    });
    if (ok && (await run(() => client.delete(`/usuarios/${d.token}`), 'Delegado removido do evento.'))) reload();
  }

  async function delGrupo(g) {
    const ok = await confirm({
      title: `Remover o grupo ${g.numero} deste evento?`,
      message: `Os ${g.quantidade} delegados do grupo serão removidos de “${eventoTitulo}”, junto com os votos deles neste evento.`,
      confirmLabel: 'Remover grupo',
    });
    if (ok && (await run(() => client.delete(`/grupos/${g.numero}`, { params: { assembleia_id: assembleiaId } }), 'Grupo removido do evento.'))) reload();
  }

  async function copiarLink() {
    const url = `${window.location.origin}/cadastro?evento=${encodeURIComponent(assembleiaId)}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Link de cadastro deste evento copiado.');
    } catch {
      toast.info(url);
    }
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
    { key: 'token', label: 'Token deste evento', className: 'font-mono tracking-wider' },
    {
      key: 'checkin',
      label: 'Check-in',
      render: (d) =>
        d.checkin ? (
          <span className="flex flex-col items-start gap-0.5">
            <Badge tone="favor">Credenciado</Badge>
            {d.checkin_em && <span className="text-xs text-ink-soft">{horaBR(d.checkin_em)}</span>}
          </span>
        ) : (
          <Badge tone="neutral">Pendente</Badge>
        ),
    },
    {
      key: 'acoes',
      label: '',
      className: 'md:text-right',
      render: (d) => (
        <div className="flex flex-wrap justify-end gap-2">
          <Button size="sm" variant="secondary" icon={d.checkin ? UserX : UserCheck} onClick={() => toggleCheckin(d)}>
            {d.checkin ? 'Desfazer' : 'Check-in'}
          </Button>
          {d.email && (
            <Button size="sm" variant="secondary" icon={Mail} aria-label={`Reenviar código de ${d.nome} por e-mail`} onClick={() => reenviar(d)} />
          )}
          <Button size="sm" variant="danger-soft" icon={Trash2} aria-label={`Remover ${d.nome} do grupo ${g.numero}`} onClick={() => delUser(d)} />
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          icon={Users}
          title="Adicionar delegados"
          subtitle={`Evento: ${eventoTitulo}. Informe o número do grupo e um nome por linha.`}
          action={
            <Button size="sm" variant="secondary" icon={Link2} onClick={copiarLink}>
              Link de cadastro
            </Button>
          }
        />
        {error && <Alert className="mb-4">{error}</Alert>}
        <form onSubmit={handleAdd} className="grid gap-4 md:grid-cols-[12rem_1fr] md:items-start">
          <Field label="Número do grupo" value={numero} onChange={(e) => setNumero(e.target.value)} required />
          <Field as="textarea" rows={4} label="Nomes (um por linha)" value={nomes} onChange={(e) => setNomes(e.target.value)} required />
          <div className="md:col-span-2">
            <Button type="submit" icon={Plus} loading={saving}>
              Adicionar ao evento
            </Button>
          </div>
        </form>
      </Card>

      <VincularCard assembleiaId={assembleiaId} eventoTitulo={eventoTitulo} onDone={reload} />

      {loadError && <Alert>{loadError}</Alert>}

      {loaded && grupos.length === 0 ? (
        <Card animate={false}>
          <EmptyState
            icon={UsersRound}
            title="Nenhum delegado neste evento"
            description="Adicione os delegados de um grupo, vincule pessoas já cadastradas ou compartilhe o link de cadastro deste evento."
          />
        </Card>
      ) : (
        <>
          <Card animate={false} className="grid gap-4 sm:grid-cols-[1fr_1fr_2fr] sm:items-end">
            <Stat label="Credenciados neste evento" value={`${totalCheck} de ${totalDel}`} progress={totalDel ? (totalCheck / totalDel) * 100 : 0} />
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
              <DataTable columns={columns(g)} rows={g.delegados} rowKey={(d) => d.token} caption={`Delegados do grupo ${g.numero} em ${eventoTitulo}`} />
            </Card>
          ))}
        </>
      )}
      {confirmDialog}
    </div>
  );
}
