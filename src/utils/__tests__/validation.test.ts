import { getPasswordStrength, isValidEmail } from '../validation';

describe('isValidEmail', () => {
  it.each(['admin@inventory.com', ' user@site.fr ', 'a.b+c@d.co'])('accepts %s', (email) => {
    expect(isValidEmail(email)).toBe(true);
  });

  it.each(['', 'admin', 'admin@', 'admin@site', 'ad min@site.fr'])('rejects "%s"', (email) => {
    expect(isValidEmail(email)).toBe(false);
  });
});

describe('getPasswordStrength', () => {
  it('follows the length thresholds', () => {
    expect(getPasswordStrength('12345')).toBe('tooShort');
    expect(getPasswordStrength('123456')).toBe('weak');
    expect(getPasswordStrength('12345678')).toBe('fair');
    expect(getPasswordStrength('1234567890')).toBe('strong');
  });
});
