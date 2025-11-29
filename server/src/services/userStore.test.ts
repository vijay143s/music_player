import { mkdtempSync, rmSync } from 'fs';
import path from 'path';
import os from 'os';

describe('userStore', () => {
  const tempDir = mkdtempSync(path.join(os.tmpdir(), 'soundbox-users-'));
  const tempFile = path.join(tempDir, 'users.json');

  beforeAll(() => {
    process.env.USER_STORE_PATH = tempFile;
  });

  afterAll(() => {
    delete process.env.USER_STORE_PATH;
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('adds and lists users', async () => {
    jest.resetModules();
    const store = await import('./userStore');
    const created = await store.addUser('Test Listener');
    expect(created.displayName).toBe('Test Listener');

    const users = await store.getAllUsers();
    expect(users.some(user => user.id === created.id)).toBe(true);
  });
});
