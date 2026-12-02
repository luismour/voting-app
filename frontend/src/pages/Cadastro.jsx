import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { UserPlus, Users, CreditCard, Mail, CheckCircle2, ArrowLeft, CalendarDays } from 'lucide-react';
import client from '../api/client';
import PageShell from '../components/PageShell';
import { Card } from '../components/Card';
import Button, { buttonClasses } from '../components/Button';
import Field from '../components/Field';
import Alert from '../components/Alert';
import { maskCpf, isValidCpf } from '../lib/cpf';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Cadastro() {
  const [params] = useSearchParams();
  const [eventos, setEventos] = useState([]);
  const [eventoId, setEventoId] = useState(params.get('evento') || '');
  const [form, setForm] = useState({ nome: '', grupo: '', cpf: '', email: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  // Eventos disponíveis; ?evento=<id> (link do administrador) já vem selecionado.
  useEffect(() => {
    client
      .get('/eventos')
      .then(({ data }) => {
        setEventos(data);
        setEventoId((atual) => (atual && data.some((e) => e.id === atual) ? atual : data.find((e) => e.ativa)?.id || data[0]?.id || ''));
      })
      .catch(() => {});
  }, []);

  const evento = eventos.find((e) => e.id === eventoId);

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
  }

  function validate() {
    const e = {};
    if (form.nome.trim().length < 3) e.nome = 'Informe seu nome completo.';
    if (!form.grupo.trim()) e.grupo = 'Informe o número ou nome do grupo.';
    if (!isValidCpf(form.cpf)) e.cpf = 'CPF inválido. Confira os números.';
    if (!EMAIL_RE.test(form.email.trim())) e.email = 'Informe um e-mail válido.';
    if (eventos.length > 0 && !eventoId) e.evento = 'Escolha o evento.';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSubmit(ev) {
    ev.preventDefault();
    setError('');
    if (!validate()) return;
    setLoading(true);
    try {
      const { data } = await client.post('/auto-cadastro', { ...form, ...(eventoId ? { assembleia_id: eventoId } : {}) });
      setResult(data);
    } catch (err) {
      setError(err.response?.data?.detail || 'Erro ao cadastrar.');
    } finally {
      setLoading(false);
    }
  }

  if (result) {
    return (
      <PageShell>
        <Card className="text-center">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-favor-soft text-favor">
            <CheckCircle2 size={34} aria-hidden="true" />
          </span>
          <h1 className="mt-4 font-display text-3xl font-bold">Cadastro concluído</h1>
          <p role="status" className="mt-2 text-ink-soft">
            Enviamos seu código de acesso para <strong className="text-ink">{form.email}</strong>
            {(result.evento || evento) && (
              <>
                {' '}
                para o evento <strong className="text-ink">{result.evento || evento.titulo}</strong>
              </>
            )}
            . O código vale somente para esse evento. Guarde-o e apresente-se à mesa para o credenciamento.
          </p>
          <div className="mt-5 rounded-control bg-sunken p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-ink-soft">Seu ID</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-brand-text">{result.id}</p>
          </div>
          <Link to="/" className={buttonClasses('primary', 'lg', 'mt-6 w-full')}>
            Ir para a tela de acesso
          </Link>
        </Card>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <div className="mb-6 text-center">
        <p className="text-sm font-bold uppercase tracking-widest text-brand-text">Credenciamento</p>
        <h1 className="mt-1 font-display text-4xl font-bold leading-tight">Cadastro de delegado</h1>
        <p className="mt-2 text-ink-soft">Quatro campos e pronto. O código de acesso chega por e-mail.</p>
      </div>

      <Card>
        {error && <Alert className="mb-4">{error}</Alert>}
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {eventos.length > 1 ? (
            <Field as="select" label="Evento" icon={CalendarDays} value={eventoId} onChange={(e) => setEventoId(e.target.value)} error={errors.evento} required>
              {eventos.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.titulo}
                </option>
              ))}
            </Field>
          ) : (
            evento && (
              <p className="flex items-center gap-2 rounded-control bg-sunken px-3.5 py-3 font-semibold">
                <CalendarDays size={18} className="text-ink-soft" aria-hidden="true" /> {evento.titulo}
              </p>
            )
          )}
          <Field label="Nome completo" icon={UserPlus} value={form.nome} onChange={(e) => update('nome', e.target.value)} error={errors.nome} autoComplete="name" required />
          <Field label="Grupo" icon={Users} value={form.grupo} onChange={(e) => update('grupo', e.target.value)} error={errors.grupo} hint="Ex.: 123" required />
          <Field
            label="CPF"
            icon={CreditCard}
            value={form.cpf}
            onChange={(e) => update('cpf', maskCpf(e.target.value))}
            placeholder="000.000.000-00"
            inputMode="numeric"
            autoComplete="off"
            error={errors.cpf}
            required
          />
          <Field label="E-mail" icon={Mail} type="email" value={form.email} onChange={(e) => update('email', e.target.value)} error={errors.email} autoComplete="email" inputMode="email" required />
          <Button type="submit" size="lg" loading={loading} icon={Mail} className="w-full">
            {loading ? 'Enviando…' : 'Cadastrar'}
          </Button>
        </form>
      </Card>

      <p className="mt-6 text-center">
        <Link to="/" className="inline-flex items-center gap-1.5 font-semibold text-brand-text underline underline-offset-4">
          <ArrowLeft size={16} aria-hidden="true" /> Já tenho um código de acesso
        </Link>
      </p>
    </PageShell>
  );
}
