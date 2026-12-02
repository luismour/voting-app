import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  KeyRound,
  CreditCard,
  LogOut,
  CheckCircle2,
  Tent,
  ArrowRight,
  ArrowLeft,
  Stamp,
  Lock,
} from 'lucide-react';
import client from '../api/client';
import PageShell from '../components/PageShell';
import { Card, CardHeader } from '../components/Card';
import Button from '../components/Button';
import Field from '../components/Field';
import Alert from '../components/Alert';
import EmptyState from '../components/EmptyState';
import Trail from '../components/Trail';
import VoteBadge from '../components/VoteBadge';
import ConnectionStatus from '../components/ConnectionStatus';
import { Dialog } from '../components/Dialog';
import { useToast } from '../components/Toast';
import { maskCpf, isValidCpf } from '../lib/cpf';
import { cn } from '../lib/cn';
import { OPCOES } from '../lib/votes';

const TOKEN_LEN = 6;

// ---------------------------------------------------------------- login
function LoginSteps({ onLogin }) {
  const [step, setStep] = useState(1);
  const [token, setToken] = useState('');
  const [cpf, setCpf] = useState('');
  const [tokenErr, setTokenErr] = useState('');
  const [cpfErr, setCpfErr] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  function nextStep(e) {
    e.preventDefault();
    if (token.length !== TOKEN_LEN) {
      setTokenErr(`O código tem ${TOKEN_LEN} caracteres.`);
      return;
    }
    setTokenErr('');
    setError('');
    setStep(2);
  }

  async function handleLogin(e) {
    e.preventDefault();
    setError('');
    if (!isValidCpf(cpf)) {
      setCpfErr('CPF inválido. Confira os números.');
      return;
    }
    setCpfErr('');
    setLoading(true);
    try {
      const { data } = await client.post('/login', { token, cpf });
      onLogin(data);
    } catch (err) {
      setError(err.response?.data?.detail || 'Erro ao entrar. Tente novamente.');
      if (err.response?.status === 404) setStep(1);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div className="mb-6 text-center">
        <p className="text-sm font-bold uppercase tracking-widest text-brand-text">Credenciamento</p>
        <h1 className="mt-1 font-display text-4xl font-bold leading-tight">Acesso do delegado</h1>
        <p className="mt-2 text-ink-soft">Entre com o código que você recebeu por e-mail e seu CPF.</p>
      </div>

      <Card>
        <ol className="mb-5 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-ink-soft" aria-label="Passos do acesso">
          <li aria-current={step === 1 ? 'step' : undefined} className={cn(step === 1 && 'text-brand-text')}>
            1 · Código
          </li>
          <li aria-hidden="true">—</li>
          <li aria-current={step === 2 ? 'step' : undefined} className={cn(step === 2 && 'text-brand-text')}>
            2 · CPF
          </li>
        </ol>

        {error && <Alert className="mb-4">{error}</Alert>}

        {step === 1 ? (
          <form onSubmit={nextStep} noValidate className="space-y-5">
            <Field
              label="Código de acesso"
              icon={KeyRound}
              mono
              value={token}
              onChange={(e) => {
                setToken(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, TOKEN_LEN));
                setTokenErr('');
              }}
              placeholder="A1B2C3"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              inputMode="text"
              maxLength={TOKEN_LEN}
              error={tokenErr}
              hint={`${token.length} de ${TOKEN_LEN} caracteres`}
              inputClassName="text-center text-2xl"
              autoFocus
              required
            />
            <Button type="submit" size="lg" className="w-full">
              Continuar <ArrowRight size={18} aria-hidden="true" />
            </Button>
          </form>
        ) : (
          <form onSubmit={handleLogin} noValidate className="space-y-5">
            <Field
              label="CPF"
              icon={CreditCard}
              value={cpf}
              onChange={(e) => {
                setCpf(maskCpf(e.target.value));
                setCpfErr('');
              }}
              placeholder="000.000.000-00"
              inputMode="numeric"
              autoComplete="off"
              error={cpfErr}
              hint={`Código: ${token}`}
              autoFocus
              required
            />
            <div className="flex gap-2">
              <Button variant="secondary" size="lg" onClick={() => setStep(1)} aria-label="Voltar ao código">
                <ArrowLeft size={18} aria-hidden="true" />
              </Button>
              <Button type="submit" size="lg" loading={loading} className="flex-1">
                {loading ? 'Entrando…' : 'Entrar'}
              </Button>
            </div>
          </form>
        )}
      </Card>

      <p className="mt-6 text-center text-ink-soft">
        Ainda não tem um código?{' '}
        <Link to="/cadastro" className="font-semibold text-brand-text underline underline-offset-4">
          Cadastre-se aqui
        </Link>
      </p>
    </>
  );
}

// ---------------------------------------------------------------- votação
function VoteStamp({ escolhas }) {
  return (
    <div className="flex flex-col items-center gap-4 py-4 text-center">
      <div className="animate-stamp grid place-items-center rounded-2xl border-4 border-double border-brand px-6 py-4 text-brand-text">
        <Stamp size={30} aria-hidden="true" />
        <p className="mt-1 font-display text-2xl font-bold uppercase tracking-wide">Voto registrado</p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <span className="text-sm text-ink-soft">Sua escolha:</span>
        {escolhas.map((e) => (
          <VoteBadge key={e} opcao={e} />
        ))}
      </div>
    </div>
  );
}

function SimpleVote({ onPick, disabled }) {
  const styles = {
    favor: 'border-favor bg-favor-soft text-favor hover:bg-favor hover:text-canvas',
    contra: 'border-contra bg-contra-soft text-contra hover:bg-contra hover:text-canvas',
    abstencao: 'border-abst bg-abst-soft text-abst hover:bg-abst hover:text-canvas',
  };
  return (
    <div className="grid gap-3 sm:grid-cols-3" role="group" aria-label="Opções de voto">
      {Object.entries(OPCOES).map(([key, { label, Icon }]) => (
        <button
          key={key}
          type="button"
          disabled={disabled}
          onClick={() => onPick(key)}
          className={cn(
            'flex min-h-[4.5rem] items-center justify-center gap-3 rounded-card border-2 px-4 text-xl font-bold transition active:scale-[0.98] disabled:opacity-50 sm:flex-col sm:py-5',
            styles[key]
          )}
        >
          <Icon size={28} aria-hidden="true" />
          {label}
        </button>
      ))}
    </div>
  );
}

function ElectionVote({ pauta, selecao, onToggle, onReview }) {
  const max = pauta.max_escolhas || 1;
  const full = selecao.length >= max;
  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-ink-soft">Escolha até {max} candidato(s).</p>
        <p aria-live="polite" className="shrink-0 rounded-full bg-sunken px-3 py-1 font-mono text-sm font-semibold tabular-nums">
          {selecao.length} de {max}
        </p>
      </div>
      <ul className="space-y-2">
        {pauta.candidatos.map((c) => {
          const checked = selecao.includes(c);
          const blocked = full && !checked;
          return (
            <li key={c}>
              <label
                className={cn(
                  'flex min-h-14 items-center gap-3 rounded-control border-2 px-4 py-2 text-lg font-semibold transition',
                  checked ? 'border-brand bg-favor-soft text-ink' : 'border-line bg-surface text-ink',
                  blocked ? 'cursor-not-allowed opacity-50' : 'hover:border-line-strong'
                )}
              >
                <input
                  type="checkbox"
                  className="h-6 w-6 shrink-0 accent-brand"
                  checked={checked}
                  disabled={blocked}
                  onChange={() => onToggle(c)}
                />
                {c}
              </label>
            </li>
          );
        })}
      </ul>
      {full && (
        <p className="mt-3 flex items-center gap-1.5 text-sm font-medium text-ink-soft">
          <Lock size={14} aria-hidden="true" /> Limite atingido. Desmarque alguém para trocar.
        </p>
      )}
      <Button size="lg" className="mt-5 w-full" disabled={selecao.length === 0} onClick={onReview} icon={CheckCircle2}>
        Revisar e votar
      </Button>
    </div>
  );
}

// ---------------------------------------------------------------- página
export default function Delegado() {
  const toast = useToast();
  const [user, setUser] = useState(null);
  const [pautaData, setPautaData] = useState(null);
  const [selecao, setSelecao] = useState([]);
  const [connected, setConnected] = useState(true);
  const [confirmando, setConfirmando] = useState(null); // string (simples) ou array (eleição)
  const [enviando, setEnviando] = useState(false);
  const [anuncio, setAnuncio] = useState('');

  const heartbeatRef = useRef(null);
  const pollRef = useRef(null);
  const lastKey = useRef('');

  const fetchPauta = useCallback(async (credencial) => {
    try {
      const { data } = await client.get('/pauta-ativa', { params: { credencial } });
      setPautaData(data);
      setConnected(true);
    } catch {
      // tenta de novo no próximo ciclo de polling
      setConnected(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return undefined;

    fetchPauta(user.token);
    pollRef.current = setInterval(() => fetchPauta(user.token), 4000);
    heartbeatRef.current = setInterval(() => {
      client.post('/heartbeat', { token: user.token }).catch(() => {});
    }, 8000);

    return () => {
      clearInterval(pollRef.current);
      clearInterval(heartbeatRef.current);
    };
  }, [user, fetchPauta]);

  const pauta = pautaData?.pauta;

  // Anuncia para leitores de tela (aria-live) e zera a seleção quando muda a pauta.
  useEffect(() => {
    const key = pauta ? `${pauta.id}:${pauta.status}` : 'none';
    if (lastKey.current && lastKey.current !== key) {
      if (!pauta) setAnuncio('Aguardando a próxima pauta.');
      else if (lastKey.current.split(':')[0] !== String(pauta.id)) setAnuncio(`Nova pauta: ${pauta.titulo}.`);
      else setAnuncio(`Pauta ${pauta.titulo}: ${pauta.status === 'ABERTA' ? 'votação aberta' : pauta.status === 'ENCERRADA' ? 'votação encerrada' : 'em espera'}.`);
    }
    if (lastKey.current.split(':')[0] !== key.split(':')[0]) setSelecao([]);
    lastKey.current = key;
  }, [pauta]);

  async function handleLogout() {
    if (user) {
      await client.post('/logout-delegado', { token: user.token }).catch(() => {});
    }
    setUser(null);
    setPautaData(null);
    setSelecao([]);
    lastKey.current = '';
  }

  async function handleVotar(opcao) {
    setEnviando(true);
    try {
      await client.post('/votar', { token: user.token, pauta_id: pautaData.pauta.id, opcao });
      toast.success('Voto registrado com sucesso!');
      setSelecao([]);
    } catch (err) {
      toast.error(err.response?.data?.detail || (err.request ? 'Sem conexão. Tente novamente.' : 'Erro ao votar.'));
    } finally {
      setConfirmando(null);
      setEnviando(false);
      fetchPauta(user.token);
    }
  }

  function toggleCandidato(nome) {
    setSelecao((prev) => {
      if (prev.includes(nome)) return prev.filter((n) => n !== nome);
      if (prev.length >= (pautaData?.pauta?.max_escolhas || 1)) return prev;
      return [...prev, nome];
    });
  }

  if (!user) {
    return (
      <PageShell>
        <LoginSteps onLogin={setUser} />
      </PageShell>
    );
  }

  const meus = pautaData?.meus_votos || [];
  const ehEleicao = pauta?.tipo === 'ELEICAO';

  return (
    <PageShell
      subtitle={user.evento?.titulo ? `${user.evento.titulo} · Grupo ${user.grupo}` : `Grupo ${user.grupo}`}
      headerRight={
        <Button variant="ghost" size="sm" onClick={handleLogout} icon={LogOut}>
          Sair
        </Button>
      }
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-bold leading-tight">Olá, {user.nome.split(' ')[0]}</h1>
          <p className="font-mono text-sm text-ink-soft">ID {user.id}</p>
        </div>
        <ConnectionStatus online={connected} />
      </div>

      <p className="sr-only" role="status" aria-live="polite">
        {anuncio}
      </p>

      <Card key={pauta?.id || 'espera'} className="space-y-5">
        {!pauta && (
          <EmptyState
            icon={Tent}
            title="Aguardando próxima pauta"
            description={`Fique nesta tela. Ela atualiza sozinha quando a mesa abrir a próxima votação${user.evento?.titulo ? ` de “${user.evento.titulo}”` : ""}.`}
          />
        )}

        {pauta && (
          <>
            <Trail status={pauta.status} />
            <div>
              {pautaData.evento && <p className="text-sm font-bold uppercase tracking-wider text-ink-soft">{pautaData.evento}</p>}
              <h2 className="mt-1 font-display text-3xl font-bold leading-tight">{pauta.titulo}</h2>
              {ehEleicao && pauta.status === 'ABERTA' && <p className="mt-1 text-ink-soft">Eleição · {pauta.max_escolhas} vaga(s)</p>}
            </div>

            {pauta.status === 'AGUARDANDO' && <Alert tone="info">A votação desta pauta ainda não começou. Aguarde a mesa abrir.</Alert>}

            {pauta.status === 'ENCERRADA' && (
              <>
                <Alert tone="info">Esta pauta está encerrada e não recebe mais votos.</Alert>
                {meus.length > 0 && <VoteStamp escolhas={meus} />}
              </>
            )}

            {pauta.status === 'ABERTA' && !pautaData.pode_votar && <VoteStamp escolhas={meus} />}

            {pauta.status === 'ABERTA' && pautaData.pode_votar && !ehEleicao && pauta.tipo === 'SIMPLES' && (
              <SimpleVote onPick={setConfirmando} disabled={enviando} />
            )}

            {pauta.status === 'ABERTA' && pautaData.pode_votar && ehEleicao && (
              <ElectionVote pauta={pauta} selecao={selecao} onToggle={toggleCandidato} onReview={() => setConfirmando([...selecao])} />
            )}
          </>
        )}
      </Card>

      <Dialog
        open={confirmando !== null}
        onClose={() => !enviando && setConfirmando(null)}
        title="Confirmar seu voto?"
        description="Depois de enviado, o voto não pode ser alterado."
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmando(null)} disabled={enviando} autoFocus>
              Voltar
            </Button>
            <Button onClick={() => handleVotar(confirmando)} loading={enviando} icon={CheckCircle2}>
              Confirmar voto
            </Button>
          </>
        }
      >
        {pauta && (
          <div className="rounded-control bg-sunken p-4">
            <p className="text-sm text-ink-soft">{pauta.titulo}</p>
            {typeof confirmando === 'string' ? (
              <div className="mt-2">
                <VoteBadge opcao={confirmando} className="text-base" />
              </div>
            ) : (
              <ul className="mt-2 list-inside list-disc font-semibold">
                {(confirmando || []).map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Dialog>
    </PageShell>
  );
}
