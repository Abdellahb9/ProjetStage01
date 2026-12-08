/** HTTP status of a failed RTK Query call (what `unwrap()` rejects with), if there is one. */
const statusOf = (error: unknown) =>
  typeof error === 'object' && error !== null && 'status' in error ? (error as { status: unknown }).status : undefined;

/**
 * What to tell the person when the API refused a change: the cause when the
 * answer says it, otherwise the page's own message (network error, server error).
 */
export function writeErrorMessage(error: unknown, fallback: string): string {
  switch (statusOf(error)) {
    case 429:
      return 'Trop de modifications en peu de temps. Patientez un instant, puis réessayez.';
    case 503:
      return 'Les données sont en lecture seule sur ce serveur. La modification n’a pas été enregistrée.';
    case 403:
      return 'Seul un administrateur peut faire cette modification.';
    default:
      return fallback;
  }
}
