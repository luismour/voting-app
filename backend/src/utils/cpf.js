/**
 * Validates a Brazilian CPF using its official check-digit algorithm.
 * Ported 1:1 from the original Python `validar_cpf_algo`.
 */
function validarCpf(cpf) {
  if (typeof cpf !== 'string') return false;
  const numbers = cpf.split('').filter((c) => /\d/.test(c)).map(Number);

  if (numbers.length !== 11) return false;
  if (new Set(numbers).size === 1) return false;

  let sum = 0;
  for (let i = 0; i < 9; i++) sum += numbers[i] * (10 - i);
  let expected = ((sum * 10) % 11) % 10;
  if (numbers[9] !== expected) return false;

  sum = 0;
  for (let i = 0; i < 10; i++) sum += numbers[i] * (11 - i);
  expected = ((sum * 10) % 11) % 10;
  if (numbers[10] !== expected) return false;

  return true;
}

function onlyDigits(str) {
  return (str || '').replace(/\D/g, '');
}

module.exports = { validarCpf, onlyDigits };
