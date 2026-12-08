import { TOKEN_KEY, authAPI } from '../auth';

const ADMIN = { id: '1', username: 'admin', email: 'admin@inventory.com', role: 'admin', createdAt: '2025-09-01' };

/** A fetch Response stand-in: jsdom has no fetch of its own. */
const reply = (status: number, body: unknown) =>
  Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) } as Response);

describe('authAPI', () => {
  const fetchMock = jest.fn<Promise<Response>, [string, RequestInit?]>();

  beforeEach(() => {
    localStorage.clear();
    fetchMock.mockReset();
    globalThis.fetch = fetchMock as unknown as typeof fetch;
  });

  it('signs in through the API and returns the user and token', async () => {
    fetchMock.mockReturnValueOnce(reply(200, { user: ADMIN, token: 'signed-token' }));
    const result = await authAPI.login({ email: 'admin@inventory.com', password: 'admin123' });

    expect(result).toEqual({ user: ADMIN, token: 'signed-token' });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/auth/login');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({ email: 'admin@inventory.com', password: 'admin123' });
  });

  it("shows the server's message when sign-in is refused", async () => {
    fetchMock.mockReturnValueOnce(reply(401, { error: 'E-mail ou mot de passe incorrect.' }));
    await expect(authAPI.login({ email: 'a@b.c', password: 'x' })).rejects.toThrow('E-mail ou mot de passe incorrect.');
  });

  it('gives a plain message when the server is down or fails', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(authAPI.login({ email: 'a@b.c', password: 'x' })).rejects.toThrow('Le serveur ne répond pas.');
    fetchMock.mockReturnValueOnce(reply(500, { error: 'Internal server error' }));
    await expect(authAPI.login({ email: 'a@b.c', password: 'x' })).rejects.toThrow('Une erreur est survenue.');
  });

  it('checks that both passwords match before calling the server', async () => {
    await expect(
      authAPI.signup({ username: 'salma', email: 's@x.ma', password: 'motdepasse', confirmPassword: 'autre' }),
    ).rejects.toThrow('Les mots de passe ne correspondent pas.');
    expect(fetchMock).not.toHaveBeenCalled();

    fetchMock.mockReturnValueOnce(reply(201, { user: { ...ADMIN, role: 'user' }, token: 't' }));
    await authAPI.signup({ username: 'salma', email: 's@x.ma', password: 'motdepasse', confirmPassword: 'motdepasse' });
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
      username: 'salma',
      email: 's@x.ma',
      password: 'motdepasse',
    });
  });

  it('restores the user from the stored token (page reload)', async () => {
    localStorage.setItem(TOKEN_KEY, 'signed-token');
    fetchMock.mockReturnValueOnce(reply(200, ADMIN));
    expect(await authAPI.getCurrentUser()).toEqual(ADMIN);
    expect(fetchMock.mock.calls[0][1]?.headers).toEqual({ Authorization: 'Bearer signed-token' });
  });

  it('returns null without a token or when the server refuses it', async () => {
    expect(await authAPI.getCurrentUser()).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();

    localStorage.setItem(TOKEN_KEY, 'expired-token');
    fetchMock.mockReturnValueOnce(reply(401, { error: 'Session expirée. Reconnectez-vous.' }));
    expect(await authAPI.getCurrentUser()).toBeNull();
  });
});
