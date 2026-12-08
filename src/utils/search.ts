/** Lowercase, trimmed and without accents, so "ecran" finds "Écran". */
export function normalizeText(value: unknown): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLocaleLowerCase('fr-FR')
    .trim();
}

/** True when the query is empty or any of the fields contains it, ignoring case and accents. */
export function matchesQuery(query: string, ...fields: unknown[]): boolean {
  const needle = normalizeText(query);
  if (!needle) return true;
  return fields.some((field) => normalizeText(field).includes(needle));
}
