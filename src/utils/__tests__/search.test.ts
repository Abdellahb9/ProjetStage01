import { matchesQuery, normalizeText } from '../search';

describe('normalizeText', () => {
  it('drops case, accents and surrounding spaces', () => {
    expect(normalizeText('  Écran Réseau ')).toBe('ecran reseau');
    expect(normalizeText(null)).toBe('');
  });
});

describe('matchesQuery', () => {
  it('matches any field, ignoring case and accents', () => {
    expect(matchesQuery('ecran', 'Écran 27" 4K', 'Moniteur IPS')).toBe(true);
    expect(matchesQuery('IPS', 'Écran 27" 4K', 'Moniteur IPS')).toBe(true);
    expect(matchesQuery('clavier', 'Écran 27" 4K', 'Moniteur IPS')).toBe(false);
  });

  it('matches everything when the query is blank', () => {
    expect(matchesQuery('  ', 'anything')).toBe(true);
  });
});
