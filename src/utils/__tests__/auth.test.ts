import { authAPI } from '../auth';

describe('authAPI session restore', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    localStorage.clear();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  const settle = async <T,>(promise: Promise<T>): Promise<T> => {
    await jest.runAllTimersAsync();
    return promise;
  };

  it('restores the logged-in user from the stored token (page refresh)', async () => {
    const { token, user } = await settle(
      authAPI.login({ email: 'admin@inventory.com', password: 'admin123' }),
    );
    localStorage.setItem('authToken', token);

    const restored = await settle(authAPI.getCurrentUser());
    expect(restored).toEqual(user);
    expect(restored?.role).toBe('admin');
  });

  it('returns null without a token', async () => {
    expect(await settle(authAPI.getCurrentUser())).toBeNull();
  });
});
