import { writeErrorMessage } from '../apiError';

const FALLBACK = 'Le produit n’a pas pu être enregistré. Vérifiez la connexion, puis réessayez.';

describe('writeErrorMessage', () => {
  it('names the cause the API gave', () => {
    expect(writeErrorMessage({ status: 429, data: {} }, FALLBACK)).toMatch(/^Trop de modifications/);
    expect(writeErrorMessage({ status: 503, data: {} }, FALLBACK)).toMatch(/lecture seule/);
    expect(writeErrorMessage({ status: 403, data: {} }, FALLBACK)).toMatch(/administrateur/);
  });

  it("keeps the page's message for anything else", () => {
    expect(writeErrorMessage({ status: 'FETCH_ERROR', error: 'TypeError: Failed to fetch' }, FALLBACK)).toBe(FALLBACK);
    expect(writeErrorMessage({ status: 500, data: {} }, FALLBACK)).toBe(FALLBACK);
    expect(writeErrorMessage(new Error('boom'), FALLBACK)).toBe(FALLBACK);
    expect(writeErrorMessage(undefined, FALLBACK)).toBe(FALLBACK);
  });
});
