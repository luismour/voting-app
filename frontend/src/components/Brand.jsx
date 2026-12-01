// Marca do APP (bússola) — apoio gráfico próprio. NÃO é o emblema nem o logotipo da UEB.
export function BrandMark({ size = 36, className }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} aria-hidden="true" focusable="false">
      <rect width="100" height="100" rx="22" fill="#00853e" />
      <circle cx="50" cy="50" r="33" fill="none" stroke="#fff" strokeWidth="4" opacity="0.9" />
      <path d="M50 16 L58 42 L84 50 L58 58 L50 84 L42 58 L16 50 L42 42 Z" fill="#fff" />
      <path d="M50 16 L58 42 L42 42 Z" fill="#fff200" />
      <circle cx="50" cy="50" r="4" fill="#00853e" />
    </svg>
  );
}

export default function Brand({ subtitle }) {
  return (
    <div className="flex items-center gap-3">
      <BrandMark size={40} />
      <div className="leading-tight">
        <p className="font-display text-xl font-bold text-ink">Assembleia</p>
        {subtitle && <p className="text-sm text-ink-soft">{subtitle}</p>}
      </div>
    </div>
  );
}
