import React, { useEffect, useRef, useState } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { Gavel, Trophy, Hourglass, Check, X, Equal, Ban, WifiOff, Compass, Radio } from 'lucide-react';
import client from '../api/client';

// /telao?evento=<id> mostra um evento específico; sem o parâmetro, usa o evento padrão (ativo).
const EVENTO_ID = new URLSearchParams(window.location.search).get('evento');
import { BrandMark } from '../components/Brand';
import Trail from '../components/Trail';
import AnimatedNumber from '../components/AnimatedNumber';
import { OPCOES, rankEntries } from '../lib/votes';
import { cn } from '../lib/cn';

const CHART_COLOR = { favor: 'var(--favor)', contra: 'var(--contra)', abstencao: 'var(--abst)' };
const TXT_TONE = { favor: 'text-favor', contra: 'text-contra', abstencao: 'text-abst' };

// Tempo para a animação da trilha terminar antes do conteúdo trocar.
const TRANSITION_MS = 1600;

// Resultado final: ícone + texto + cor (nunca só cor).
const RESULTADO = {
  APROVADA: { Icon: Check, cls: 'bg-favor text-white' },
  REPROVADA: { Icon: X, cls: 'bg-contra text-white' },
  EMPATE: { Icon: Equal, cls: 'bg-sol text-on-sol' },
  'SEM VOTOS': { Icon: Ban, cls: 'bg-abst text-white' },
  'ELEIÇÃO CONCLUÍDA': { Icon: Trophy, cls: 'bg-brand text-on-brand' },
};

function LiveBadge({ stale }) {
  return (
    <div className="flex items-center gap-[1.5vw]">
      {stale && (
        <span role="status" className="flex items-center gap-2 text-[length:min(1.1vw,2vh)] font-semibold text-contra">
          <WifiOff aria-hidden="true" className="h-[1.2em] w-[1.2em]" /> Sem conexão — exibindo últimos dados
        </span>
      )}
      <span className="flex items-center gap-[0.7em] rounded-full bg-sol px-[1.1em] py-[0.35em] text-[length:min(1.4vw,2.6vh)] font-extrabold uppercase tracking-widest text-on-sol">
        <span className="relative flex h-[0.7em] w-[0.7em]">
          <span aria-hidden="true" className="absolute inset-0 animate-pulse-ring rounded-full bg-[#b3261e] text-[#b3261e]" />
          <span aria-hidden="true" className="relative h-full w-full rounded-full bg-[#b3261e]" />
        </span>
        Ao vivo
      </span>
    </div>
  );
}

function StatusFooter({ pauta, final, total }) {
  const res = RESULTADO[final];
  return (
    <div className="grid h-[12vh] flex-none place-items-center">
      <AnimatePresence mode="wait">
        <motion.div
          key={`${pauta.id}-${pauta.status}`}
          initial={{ opacity: 0, scale: pauta.status === 'ENCERRADA' ? 1.35 : 0.96, rotate: pauta.status === 'ENCERRADA' ? -6 : 0 }}
          animate={{ opacity: 1, scale: 1, rotate: pauta.status === 'ENCERRADA' ? -1.5 : 0 }}
          exit={{ opacity: 0 }}
          transition={pauta.status === 'ENCERRADA' ? { type: 'spring', stiffness: 220, damping: 16 } : { duration: 0.35 }}
          className="flex items-center justify-center"
        >
          {pauta.status === 'ENCERRADA' && res ? (
            <p className={cn('flex items-center gap-[0.4em] rounded-[1.2vh] px-[0.9em] py-[0.15em] font-display text-[length:min(5.2vw,9vh)] font-extrabold uppercase leading-tight tracking-wide', res.cls)}>
              <res.Icon className="h-[0.85em] w-[0.85em]" aria-hidden="true" />
              {final}
            </p>
          ) : pauta.status === 'ABERTA' ? (
            <p className="flex items-center gap-[0.5em] font-display text-[length:min(3vw,5.2vh)] font-bold text-brand-text">
              <Radio className="h-[0.9em] w-[0.9em]" aria-hidden="true" /> Votação em andamento
              <span className="font-mono text-ink-soft">· {total} voto{total === 1 ? '' : 's'}</span>
            </p>
          ) : (
            <p className="flex items-center gap-[0.5em] font-display text-[length:min(3vw,5.2vh)] font-bold text-ink-soft">
              <Hourglass className="h-[0.9em] w-[0.9em]" aria-hidden="true" /> Aguardando abertura da votação
            </p>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export default function Telao() {
  const reduce = useReducedMotion();
  const [data, setData] = useState(null); // último dado recebido da API
  const [view, setView] = useState(null); // dado exibido no corpo da tela
  const [trailStatus, setTrailStatus] = useState(null); // etapa mostrada na trilha
  const [stale, setStale] = useState(false);

  const viewRef = useRef(null);
  const pending = useRef(null);
  const timer = useRef(null);

  useEffect(() => {
    let active = true;
    async function poll() {
      try {
        const { data: d } = await client.get('/telao-dados', { params: EVENTO_ID ? { assembleia_id: EVENTO_ID } : undefined });
        if (active) {
          setData(d);
          setStale(false);
        }
      } catch {
        // mantém os últimos dados em falhas transitórias
        if (active) setStale(true);
      }
    }
    poll();
    const id = setInterval(poll, 3000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  // Mudança de etapa da mesma pauta: a trilha anima primeiro; o conteúdo só troca depois.
  useEffect(() => {
    if (!data) return;
    const commit = (d) => {
      viewRef.current = d;
      setView(d);
      setTrailStatus(d.pauta?.status ?? null);
    };
    const cur = viewRef.current?.pauta;
    const nxt = data.pauta;
    const statusChanged = cur && nxt && cur.id === nxt.id && cur.status !== nxt.status;
    pending.current = data;

    if (statusChanged) {
      setTrailStatus(nxt.status);
      if (!timer.current) {
        timer.current = setTimeout(
          () => {
            timer.current = null;
            commit(pending.current);
          },
          reduce ? 0 : TRANSITION_MS
        );
      }
    } else if (!timer.current) {
      commit(data);
    }
  }, [data, reduce]);

  useEffect(() => () => clearTimeout(timer.current), []);

  if (!view) {
    return (
      <div className="theme-telao grid h-dvh place-items-center overflow-hidden bg-canvas text-ink">
        <div role="status" className="flex items-center gap-4 font-display text-[length:min(3vw,5vh)] font-semibold">
          <Compass className="h-[1.2em] w-[1.2em] animate-spin [animation-duration:3s]" aria-hidden="true" />
          Carregando…
        </div>
      </div>
    );
  }

  const { pauta } = view;
  const isSimples = pauta && pauta.tipo === 'SIMPLES';
  const entries = pauta ? Object.entries(pauta.resultados) : [];
  const total = entries.reduce((sum, [, v]) => sum + v, 0);
  const pieData = entries.map(([name, value]) => ({ name, value }));
  const vagas = pauta?.max_escolhas || 1;
  const ranking = pauta && !isSimples ? rankEntries(entries) : [];
  const encerrada = pauta?.status === 'ENCERRADA';
  const final = pauta?.resultado_final;

  // Eleição: 1 ou 2 colunas, fonte proporcional ao espaço disponível (sem rolagem).
  const cols = ranking.length > 8 ? 2 : 1;
  const rowsCount = Math.max(1, Math.ceil(ranking.length / cols));
  const rowFont = `min(2.6vw, ${((46 / rowsCount) * 0.4).toFixed(2)}vh)`;

  const anuncio = pauta
    ? encerrada
      ? `Pauta ${pauta.titulo} encerrada. Resultado: ${final}.`
      : `Pauta ${pauta.titulo}: ${pauta.status === 'ABERTA' ? 'votação aberta' : 'em espera'}.`
    : 'Aguardando início da assembleia.';

  return (
    <div className="theme-telao relative isolate flex h-dvh w-full flex-col overflow-hidden bg-canvas px-[3vw] py-[2.5vh] text-ink">
      <div aria-hidden="true" className="topo pointer-events-none absolute inset-0 -z-10" />
      <p className="sr-only" role="status" aria-live="polite">
        {anuncio}
      </p>

      <header className="flex flex-none items-center justify-between gap-6">
        <div className="flex min-w-0 items-center gap-[1vw] text-[length:min(2.2vw,4vh)]">
          <BrandMark size={56} className="h-[1.6em] w-[1.6em] shrink-0" />
          <h1 className="truncate font-display font-bold leading-tight">{view.evento}</h1>
        </div>
        <LiveBadge stale={stale} />
      </header>

      {!pauta && (
        <div className="grid min-h-0 flex-1 place-items-center text-center">
          <p className="flex items-center gap-4 font-display text-[length:min(4.5vw,8vh)] font-semibold">
            <Hourglass className="h-[1em] w-[1em]" aria-hidden="true" /> Aguardando início da assembleia…
          </p>
        </div>
      )}

      <AnimatePresence mode="wait">
        {pauta && (
          <motion.main
            key={pauta.id}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="flex min-h-0 flex-1 flex-col gap-[1.8vh] pt-[1.8vh]"
          >
            <div className="flex flex-none items-start justify-between gap-[2vw]">
              <h2 className="flex min-w-0 items-start gap-[0.4em] font-display text-[length:min(3.8vw,7vh)] font-bold leading-[1.08]">
                <Gavel className="mt-[0.08em] h-[0.85em] w-[0.85em] shrink-0 text-brand-text" aria-hidden="true" />
                <span className="line-clamp-2">{pauta.titulo}</span>
              </h2>
              <p className="shrink-0 pt-[0.4vh] text-right font-mono text-[length:min(1.5vw,2.8vh)] font-semibold leading-snug text-ink-soft">
                <AnimatedNumber value={pauta.total_votos} className="text-ink" /> voto(s)
                {!isSimples && (
                  <>
                    <br />
                    {vagas} vaga{vagas > 1 ? 's' : ''}
                  </>
                )}
              </p>
            </div>

            <div className="mx-auto w-full max-w-[min(60vw,1100px)] flex-none">
              <Trail status={trailStatus || pauta.status} large />
            </div>

            <div className="min-h-0 flex-1">
              {isSimples ? (
                <div className="grid h-full min-h-0 gap-[3vw] max-lg:grid-rows-2 lg:grid-cols-[4fr_6fr]">
                  <div
                    className="relative min-h-0"
                    role="img"
                    aria-label={`Gráfico de votos: ${entries.map(([k, v]) => `${OPCOES[k]?.label || k} ${v}`).join(', ')}`}
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={total > 0 ? pieData : [{ name: 'vazio', value: 1 }]}
                          dataKey="value"
                          nameKey="name"
                          innerRadius="58%"
                          outerRadius="98%"
                          paddingAngle={total > 0 ? 2 : 0}
                          stroke="var(--canvas)"
                          strokeWidth={4}
                          isAnimationActive={!reduce}
                          animationDuration={600}
                        >
                          {(total > 0 ? pieData : [{ name: 'vazio' }]).map((e) => (
                            <Cell key={e.name} fill={CHART_COLOR[e.name] || 'var(--line)'} />
                          ))}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                      <div>
                        <AnimatedNumber value={total} className="font-mono text-[length:min(5vw,9vh)] font-bold leading-none tabular-nums" />
                        <p className="text-[length:min(1.3vw,2.4vh)] font-semibold uppercase tracking-widest text-ink-soft">votos</p>
                      </div>
                    </div>
                  </div>

                  <ul className="flex min-h-0 flex-col justify-center gap-[1.6vh]">
                    {entries.map(([key, count]) => {
                      const meta = OPCOES[key];
                      const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                      return (
                        <li
                          key={key}
                          className="flex min-h-0 flex-1 items-center gap-[0.7em] rounded-[1.4vh] border-2 border-line bg-surface px-[0.9em] text-[length:min(2.6vw,5.2vh)]"
                        >
                          {meta && <meta.Icon className={cn('h-[1.2em] w-[1.2em] shrink-0', TXT_TONE[key])} aria-hidden="true" />}
                          <span className="flex-1 font-display font-bold">{meta?.label || key}</span>
                          <span className={cn('font-mono text-[1.4em] font-bold tabular-nums', TXT_TONE[key])}>
                            <AnimatedNumber value={count} />
                          </span>
                          <span className="w-[3em] text-right font-mono text-[0.75em] font-semibold tabular-nums text-ink-soft">{pct}%</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : (
                <ol
                  className="grid h-full min-h-0 gap-[1.2vh_2vw]"
                  style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rowsCount}, minmax(0, 1fr))`, gridAutoFlow: 'column', fontSize: rowFont }}
                >
                  {ranking.map((r) => {
                    const pct = total > 0 ? Math.round((r.count / total) * 100) : 0;
                    const isWinner = encerrada && r.rank <= vagas && r.count > 0;
                    return (
                      <motion.li
                        key={r.name}
                        layout
                        className={cn(
                          'grid min-h-0 grid-cols-[auto_1fr_auto] items-center gap-[0.8em] rounded-[1.2vh] border-[3px] px-[0.8em]',
                          isWinner ? 'border-brand bg-favor-soft' : 'border-line bg-surface'
                        )}
                      >
                        <span className="w-[2em] font-mono text-[1.1em] font-bold text-brand-text">{r.rank}º</span>
                        <div className="min-w-0">
                          <p className="truncate font-display font-bold leading-tight">{r.name}</p>
                          <div className="mt-[0.2em] h-[0.4em] overflow-hidden rounded-full bg-sunken">
                            <div className="h-full rounded-full bg-brand transition-[width] duration-700" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                        <span className="flex items-center gap-[0.5em] font-mono text-[1.1em] font-semibold tabular-nums">
                          <AnimatedNumber value={r.count} />
                          <span className="text-[0.65em] text-ink-soft">{pct}%</span>
                          {isWinner && (
                            <span className="flex items-center gap-[0.3em] rounded-full bg-brand px-[0.6em] py-[0.1em] font-sans text-[0.6em] font-extrabold uppercase tracking-wide text-on-brand">
                              <Trophy className="h-[1.1em] w-[1.1em]" aria-hidden="true" /> Eleito
                            </span>
                          )}
                        </span>
                      </motion.li>
                    );
                  })}
                </ol>
              )}
            </div>

            <StatusFooter pauta={pauta} final={final} total={pauta.total_votos} />
          </motion.main>
        )}
      </AnimatePresence>
    </div>
  );
}