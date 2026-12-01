import React, { useEffect, useState } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { Gavel, Trophy, Hourglass, Medal, Check, X, Equal, Ban, WifiOff, Compass } from 'lucide-react';
import client from '../api/client';
import { BrandMark } from '../components/Brand';
import Trail from '../components/Trail';
import AnimatedNumber from '../components/AnimatedNumber';
import { OPCOES, rankEntries } from '../lib/votes';
import { cn } from '../lib/cn';

const CHART_COLOR = { favor: 'var(--favor)', contra: 'var(--contra)', abstencao: 'var(--abst)' };
const TXT_TONE = { favor: 'text-favor', contra: 'text-contra', abstencao: 'text-abst' };

// Resultado final de votações simples: ícone + texto + cor.
const RESULTADO = {
  APROVADA: { Icon: Check, cls: 'bg-favor text-on-brand' },
  REPROVADA: { Icon: X, cls: 'bg-contra text-canvas' },
  EMPATE: { Icon: Equal, cls: 'bg-sol text-on-sol' },
  'SEM VOTOS': { Icon: Ban, cls: 'bg-abst text-canvas' },
};

function LiveBadge({ stale }) {
  return (
    <div className="flex items-center gap-4">
      {stale && (
        <span role="status" className="flex items-center gap-2 text-[clamp(0.9rem,1.2vw,1.6rem)] font-semibold text-sol">
          <WifiOff aria-hidden="true" className="h-[1.2em] w-[1.2em]" /> Sem conexão — exibindo últimos dados
        </span>
      )}
      <span className="flex items-center gap-3 rounded-full bg-sol px-[1.1em] py-[0.35em] text-[clamp(1rem,1.6vw,2.2rem)] font-extrabold uppercase tracking-widest text-on-sol">
        <span className="relative flex h-[0.7em] w-[0.7em]">
          <span aria-hidden="true" className="absolute inset-0 animate-pulse-ring rounded-full bg-contra text-contra" />
          <span aria-hidden="true" className="relative h-full w-full rounded-full bg-[#b3261e]" />
        </span>
        Ao vivo
      </span>
    </div>
  );
}

export default function Telao() {
  const reduce = useReducedMotion();
  const [data, setData] = useState(null);
  const [stale, setStale] = useState(false);

  useEffect(() => {
    let active = true;
    async function poll() {
      try {
        const { data: d } = await client.get('/telao-dados');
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

  if (!data) {
    return (
      <div className="theme-telao grid min-h-dvh place-items-center bg-canvas text-ink">
        <div role="status" className="flex items-center gap-4 text-[clamp(1.5rem,3vw,4rem)] font-display font-semibold">
          <Compass className="h-[1.2em] w-[1.2em] animate-spin [animation-duration:3s]" aria-hidden="true" />
          Carregando…
        </div>
      </div>
    );
  }

  const { pauta } = data;
  const isSimples = pauta && pauta.tipo === 'SIMPLES';
  const entries = pauta ? Object.entries(pauta.resultados) : [];
  const total = entries.reduce((sum, [, v]) => sum + v, 0);
  const pieData = entries.map(([name, value]) => ({ name, value }));
  const vagas = pauta?.max_escolhas || 1;
  const ranking = pauta && !isSimples ? rankEntries(entries) : [];
  const encerrada = pauta?.status === 'ENCERRADA';
  const vencedores = encerrada ? ranking.filter((r) => r.rank <= vagas && r.count > 0) : [];
  const final = pauta?.resultado_final;
  const resFinal = RESULTADO[final];

  const anuncio = pauta
    ? encerrada
      ? `Pauta ${pauta.titulo} encerrada. Resultado: ${final}.`
      : `Pauta ${pauta.titulo}: ${pauta.status === 'ABERTA' ? 'votação aberta' : 'em espera'}.`
    : 'Aguardando início da assembleia.';

  return (
    <div className="theme-telao relative isolate flex min-h-dvh flex-col overflow-hidden bg-canvas px-[clamp(1.25rem,3vw,4rem)] py-[clamp(1rem,2.5vw,3rem)] text-ink">
      <div aria-hidden="true" className="topo pointer-events-none absolute inset-0 -z-10" />
      <p className="sr-only" role="status" aria-live="polite">
        {anuncio}
      </p>

      <header className="flex items-center justify-between gap-6">
        <div className="flex min-w-0 items-center gap-[1em] text-[clamp(1.1rem,2vw,3rem)]">
          <BrandMark size={56} className="h-[1.8em] w-[1.8em] shrink-0" />
          <h1 className="truncate font-display font-bold leading-tight">{data.evento}</h1>
        </div>
        <LiveBadge stale={stale} />
      </header>

      {!pauta && (
        <div className="grid flex-1 place-items-center text-center">
          <p className="flex items-center gap-4 font-display text-[clamp(2rem,4.5vw,6rem)] font-semibold">
            <Hourglass className="h-[1em] w-[1em]" aria-hidden="true" /> Aguardando início da assembleia…
          </p>
        </div>
      )}

      <AnimatePresence mode="wait">
        {pauta && (
          <motion.main
            key={pauta.id + pauta.status}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-1 flex-col gap-[clamp(1rem,2vw,2.5rem)] pt-[clamp(1rem,2vw,2.5rem)]"
          >
            <div className="flex flex-wrap items-end justify-between gap-6">
              <h2 className="flex max-w-[75%] items-start gap-4 font-display text-[clamp(2rem,4.2vw,5.75rem)] font-bold leading-[1.05]">
                <Gavel className="mt-[0.1em] h-[0.9em] w-[0.9em] shrink-0 text-sol" aria-hidden="true" />
                {pauta.titulo}
              </h2>
              <p className="font-mono text-[clamp(1.1rem,1.8vw,2.6rem)] font-semibold text-ink-soft">
                <AnimatedNumber value={pauta.total_votos} className="text-ink" /> voto(s) computado(s)
                {!isSimples && <> · {vagas} vaga{vagas > 1 ? 's' : ''}</>}
              </p>
            </div>

            <div className="mx-auto w-full max-w-[min(100%,1100px)]">
              <Trail status={pauta.status} large />
            </div>

            {isSimples && (
              <div className="grid flex-1 items-center gap-[clamp(1rem,3vw,4rem)] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
                <div className="h-[clamp(240px,42vh,620px)]" role="img" aria-label={`Gráfico de votos: ${entries.map(([k, v]) => `${OPCOES[k]?.label || k} ${v}`).join(', ')}`}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={total > 0 ? pieData : [{ name: 'vazio', value: 1 }]}
                        dataKey="value"
                        nameKey="name"
                        innerRadius="55%"
                        outerRadius="95%"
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
                </div>

                <ul className="space-y-[clamp(0.5rem,1.2vw,1.5rem)]">
                  {entries.map(([key, count]) => {
                    const meta = OPCOES[key];
                    const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                    return (
                      <li key={key} className="flex items-center gap-[1em] rounded-2xl bg-surface px-[1.2em] py-[0.7em] text-[clamp(1.2rem,2.4vw,3.4rem)]">
                        {meta && <meta.Icon className={cn('h-[1.3em] w-[1.3em] shrink-0', TXT_TONE[key])} aria-hidden="true" />}
                        <span className="flex-1 font-display font-bold">{meta?.label || key}</span>
                        <span className={cn('font-mono text-[1.5em] font-semibold tabular-nums', TXT_TONE[key])}>
                          <AnimatedNumber value={count} />
                        </span>
                        <span className="w-[3.2em] text-right font-mono text-[0.8em] font-semibold tabular-nums text-ink-soft">{pct}%</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {!isSimples && (
              <ol className="mx-auto w-full max-w-[min(100%,1400px)] space-y-[clamp(0.5rem,1vw,1.25rem)]">
                {ranking.map((r) => {
                  const pct = total > 0 ? Math.round((r.count / total) * 100) : 0;
                  const isWinner = encerrada && r.rank <= vagas && r.count > 0;
                  return (
                    <motion.li
                      key={r.name}
                      layout
                      className={cn(
                        'grid grid-cols-[auto_1fr_auto] items-center gap-[1em] rounded-2xl border-[3px] px-[1.2em] py-[0.6em] text-[clamp(1.1rem,2.2vw,3rem)]',
                        isWinner ? 'border-sol bg-surface' : 'border-transparent bg-surface'
                      )}
                    >
                      <span className="w-[2em] font-mono text-[1.2em] font-bold text-sol">{r.rank}º</span>
                      <div className="min-w-0">
                        <p className="truncate font-display font-bold leading-tight">{r.name}</p>
                        <div className="mt-[0.3em] h-[0.45em] overflow-hidden rounded-full bg-sunken">
                          <div className="h-full rounded-full bg-brand transition-[width] duration-700" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                      <span className="flex items-center gap-[0.6em] font-mono text-[1.2em] font-semibold tabular-nums">
                        <AnimatedNumber value={r.count} /> <span className="text-[0.7em] text-ink-soft">{pct}%</span>
                        {isWinner && <Trophy className="h-[1.1em] w-[1.1em] text-sol" aria-label="Eleito" />}
                      </span>
                    </motion.li>
                  );
                })}
              </ol>
            )}

            {encerrada && isSimples && (
              <motion.div
                initial={{ opacity: 0, scale: 1.4, rotate: -8 }}
                animate={{ opacity: 1, scale: 1, rotate: -2 }}
                transition={{ type: 'spring', stiffness: 220, damping: 16 }}
                className={cn(
                  'mx-auto flex items-center gap-[0.5em] rounded-3xl px-[1.2em] py-[0.35em] font-display text-[clamp(2.5rem,7vw,9rem)] font-extrabold uppercase tracking-wide',
                  resFinal ? resFinal.cls : 'bg-sol text-on-sol'
                )}
              >
                {resFinal ? <resFinal.Icon className="h-[0.9em] w-[0.9em]" aria-hidden="true" /> : <Equal className="h-[0.9em] w-[0.9em]" aria-hidden="true" />}
                {final}
              </motion.div>
            )}

            {encerrada && !isSimples && vencedores.length > 0 && (
              <motion.section
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15, duration: 0.4 }}
                aria-label={vencedores.length > 1 ? 'Eleitos' : 'Eleito'}
                className="text-center"
              >
                <p className="mb-[0.6em] text-[clamp(1.2rem,2.2vw,3rem)] font-extrabold uppercase tracking-[0.25em] text-sol">
                  {vencedores.length > 1 ? 'Eleitos' : 'Eleito'}
                </p>
                <div className="flex flex-wrap justify-center gap-[clamp(0.75rem,1.5vw,2rem)]">
                  {vencedores.map((v, i) => (
                    <motion.div
                      key={v.name}
                      initial={{ opacity: 0, scale: 0.85 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: 0.2 + i * 0.08, duration: 0.35 }}
                      className="flex items-center gap-[0.6em] rounded-2xl bg-sol px-[1em] py-[0.5em] text-[clamp(1.4rem,3vw,4rem)] font-display font-extrabold text-on-sol"
                    >
                      {v.rank === 1 ? <Trophy className="h-[1em] w-[1em]" aria-hidden="true" /> : <Medal className="h-[1em] w-[1em]" aria-hidden="true" />}
                      {v.name}
                      <span className="font-mono text-[0.55em] font-semibold">{v.count} voto{v.count === 1 ? '' : 's'}</span>
                    </motion.div>
                  ))}
                </div>
              </motion.section>
            )}
          </motion.main>
        )}
      </AnimatePresence>
    </div>
  );
}
