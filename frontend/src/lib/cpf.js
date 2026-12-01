// Máscara 000.000.000-00 (apenas visual; o backend só considera os dígitos).
export function maskCpf(value) {
  const d = String(value || '').replace(/\D/g, '').slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

// Mesmo algoritmo de dígitos verificadores usado no backend (utils/cpf.js).
export function isValidCpf(cpf) {
  const n = String(cpf || '').split('').filter((c) => /\d/.test(c)).map(Number);
  if (n.length !== 11 || new Set(n).size === 1) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += n[i] * (10 - i);
  if (n[9] !== ((sum * 10) % 11) % 10) return false;
  sum = 0;
  for (let i = 0; i < 10; i++) sum += n[i] * (11 - i);
  return n[10] === ((sum * 10) % 11) % 10;
}
