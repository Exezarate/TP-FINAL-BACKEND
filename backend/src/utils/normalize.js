export function normalizeEmail(value) {
  return value.trim().toLowerCase();
}

export function normalizeName(value) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

export function normalizeCode(value) {
  return value.trim().toUpperCase();
}

export function literalSearch(value) {
  return new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
}
