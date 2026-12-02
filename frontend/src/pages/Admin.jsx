import React, { useState } from 'react';
import { LockKeyhole, CalendarDays, Gavel, Users, ShieldCheck, FileSpreadsheet, LogOut, UserRound, KeyRound, Tv } from 'lucide-react';
import client, { setAdminToken, getAdminToken } from '../api/client';
import PageShell from '../components/PageShell';
import { Card } from '../components/Card';
import Button, { buttonClasses } from '../components/Button';
import EmptyState from '../components/EmptyState';
import useLoader from '../hooks/useLoader';
import Field from '../components/Field';
import Alert from '../components/Alert';
import Tabs, { tabId, tabPanelId } from '../components/Tabs';
import EventosTab from './admin/EventosTab';
import PautasTab from './admin/PautasTab';
import GruposTab from './admin/GruposTab';
import AdminsTab from './admin/AdminsTab';
import ExportTab from './admin/ExportTab';

function LoginForm({ onLogin }) {
  const [usuario, setUsuario] = useState('');
  const [senha, setSenha] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await client.post('/admin/login', { usuario, senha });
      setAdminToken(data.token);
      onLogin(usuario);
    } catch (err) {
      setError(err.response?.data?.detail || 'Erro ao entrar.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <PageShell>
      <div className="mb-6 text-center">
        <span className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-full bg-favor-soft text-favor">
          <LockKeyhole size={26} aria-hidden="true" />
        </span>
        <p className="text-sm font-bold uppercase tracking-widest text-brand-text">Mesa Diretora</p>
        <h1 className="mt-1 font-display text-4xl font-bold leading-tight">Painel administrativo</h1>
      </div>
      <Card>
        {error && <Alert className="mb-4">{error}</Alert>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Usuário" icon={UserRound} value={usuario} onChange={(e) => setUsuario(e.target.value)} autoComplete="username" autoCapitalize="none" required />
          <Field label="Senha" icon={KeyRound} type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" required />
          <Button type="submit" size="lg" loading={loading} className="w-full">
            {loading ? 'Entrando…' : 'Entrar'}
          </Button>
        </form>
      </Card>
    </PageShell>
  );
}

const TABS = [
  { key: 'assembleias', label: 'Eventos', icon: CalendarDays },
  { key: 'pautas', label: 'Pautas', icon: Gavel },
  { key: 'grupos', label: 'Grupos', icon: Users },
  { key: 'admins', label: 'Admins', icon: ShieldCheck },
  { key: 'exportar', label: 'Exportar', icon: FileSpreadsheet },
];

const TABS_POR_EVENTO = ['pautas', 'grupos', 'exportar'];

function Painel({ currentUser, onLogout }) {
  const [tab, setTab] = useState('assembleias');
  const [eventos, setEventos] = useState([]);
  const [foco, setFoco] = useState('');

  // Evento em foco: define em qual evento as abas Pautas, Grupos e Exportar trabalham.
  const { reload: reloadEventos, loaded } = useLoader(async () => {
    const { data } = await client.get('/assembleias');
    setEventos(data.lista);
    setFoco((atual) => (atual && data.lista.some((e) => e.id === atual) ? atual : data.ativa || data.lista[0]?.id || ''));
  });

  const eventoAtual = eventos.find((e) => e.id === foco);
  const precisaEvento = TABS_POR_EVENTO.includes(tab);

  return (
    <PageShell
      width="max-w-5xl"
      bottomNav
      subtitle="Mesa Diretora"
      headerRight={
        <Button variant="ghost" size="sm" icon={LogOut} onClick={onLogout}>
          Sair
        </Button>
      }
    >
      <h1 className="mb-5 font-display text-3xl font-bold leading-tight sm:text-4xl">Painel administrativo</h1>
      <Tabs items={TABS} value={tab} onChange={setTab} label="Seções do painel" idPrefix="admin" />

      {precisaEvento && eventos.length > 0 && (
        <Card animate={false} className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-end">
          <Field
            as="select"
            className="flex-1"
            label="Evento em foco"
            hint="Pautas, delegados, check-in e exportação desta tela valem só para o evento escolhido."
            value={foco}
            onChange={(e) => setFoco(e.target.value)}
          >
            {eventos.map((e) => (
              <option key={e.id} value={e.id}>
                {e.titulo}
                {e.ativa ? ' (padrão)' : ''}
              </option>
            ))}
          </Field>
          <a href={`/telao?evento=${encodeURIComponent(foco)}`} target="_blank" rel="noreferrer" className={buttonClasses('secondary', 'md', 'shrink-0')}>
            <Tv size={18} aria-hidden="true" /> Abrir telão deste evento
          </a>
        </Card>
      )}

      <div role="tabpanel" id={tabPanelId('admin')} aria-labelledby={tabId('admin', tab)} className="mt-6">
        {tab === 'assembleias' && <EventosTab onChange={reloadEventos} />}
        {tab === 'admins' && <AdminsTab currentUser={currentUser} />}
        {precisaEvento && loaded && eventos.length === 0 && (
          <Card animate={false}>
            <EmptyState
              icon={CalendarDays}
              title="Crie um evento primeiro"
              description="Pautas, delegados e relatórios pertencem a um evento (assembleia ou fórum)."
              action={<Button onClick={() => setTab('assembleias')}>Ir para Eventos</Button>}
            />
          </Card>
        )}
        {precisaEvento && foco && tab === 'pautas' && <PautasTab key={foco} assembleiaId={foco} />}
        {precisaEvento && foco && tab === 'grupos' && <GruposTab key={foco} assembleiaId={foco} eventoTitulo={eventoAtual?.titulo || ''} />}
        {precisaEvento && foco && tab === 'exportar' && <ExportTab key={foco} assembleiaId={foco} eventoTitulo={eventoAtual?.titulo || ''} />}
      </div>
    </PageShell>
  );
}

export default function Admin() {
  const [loggedIn, setLoggedIn] = useState(!!getAdminToken());
  const [currentUser, setCurrentUser] = useState('');

  async function handleLogout() {
    await client.post('/admin/logout').catch(() => {});
    setAdminToken(null); // o token vive só em memória
    setLoggedIn(false);
    setCurrentUser('');
  }

  if (!loggedIn) {
    return (
      <LoginForm
        onLogin={(u) => {
          setCurrentUser(u);
          setLoggedIn(true);
        }}
      />
    );
  }

  return <Painel currentUser={currentUser} onLogout={handleLogout} />;
}
