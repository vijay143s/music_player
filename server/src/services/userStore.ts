import { promises as fs } from 'fs';
import path from 'path';
import crypto from 'crypto';

export interface UserProfile {
  id: string;
  displayName: string;
  favoriteGenres?: string[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const CUSTOM_USERS_FILE = process.env.USER_STORE_PATH;
const USERS_FILE = CUSTOM_USERS_FILE ? path.resolve(CUSTOM_USERS_FILE) : path.join(DATA_DIR, 'users.json');

async function ensureDataFile(): Promise<void> {
  try {
    await fs.access(USERS_FILE);
  } catch {
    const defaultUser: UserProfile = {
      id: 'guest',
      displayName: 'Guest Listener',
    };
    await fs.mkdir(path.dirname(USERS_FILE), { recursive: true });
    await fs.writeFile(USERS_FILE, JSON.stringify([defaultUser], null, 2), 'utf8');
  }
}

export async function getAllUsers(): Promise<UserProfile[]> {
  await ensureDataFile();
  const contents = await fs.readFile(USERS_FILE, 'utf8');
  try {
    const parsed = JSON.parse(contents);
    if (Array.isArray(parsed)) {
      return parsed.filter((user: any) => typeof user?.id === 'string' && typeof user?.displayName === 'string');
    }
    return [];
  } catch (error) {
    console.error('Failed parsing users.json, resetting store', error);
    await fs.writeFile(USERS_FILE, '[]', 'utf8');
    return [];
  }
}

export async function addUser(displayName: string): Promise<UserProfile> {
  const trimmed = displayName.trim();
  if (!trimmed) {
    throw new Error('Display name is required');
  }

  const users = await getAllUsers();
  const id = crypto.randomUUID();
  const newUser: UserProfile = { id, displayName: trimmed };
  const updated = [...users, newUser];
  await fs.writeFile(USERS_FILE, JSON.stringify(updated, null, 2), 'utf8');
  return newUser;
}

export async function findUserById(id: string): Promise<UserProfile | undefined> {
  const users = await getAllUsers();
  return users.find(user => user.id === id);
}
