import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SQLite from 'expo-sqlite';
import type { PlayerProgress, UserProfile } from '../types/game';

const DB_NAME = 'apex_velocity.db';
const USERS_KEY = '@apex_velocity_users_v1';
const SESSION_KEY = '@apex_velocity_session_v1';
const PROGRESS_KEY = '@apex_velocity_progress_v1';

const DEFAULT_PROGRESS: PlayerProgress = {
  credits: 250,
  ownedGuns: ['rusty_blaster'],
  equippedGunId: 'rusty_blaster',
  bombAmmo: {
    frag_bomb: 2,
    cluster_mine: 0,
    emp_shock: 0,
    dragon_napalm: 0,
    nova_nuke: 0,
  },
  equippedBombId: 'frag_bomb',
};

let dbPromise: Promise<SQLite.SQLiteDatabase | null> | null = null;

async function getDb(): Promise<SQLite.SQLiteDatabase | null> {
  if (Platform.OS === 'web') return null;
  if (!dbPromise) {
    dbPromise = (async () => {
      try {
        const db = await SQLite.openDatabaseAsync(DB_NAME);
        await db.execAsync(`
          PRAGMA journal_mode = WAL;
          CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            first_name TEXT NOT NULL,
            last_name TEXT NOT NULL,
            password TEXT NOT NULL,
            is_logged_in INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL,
            last_login_at TEXT NOT NULL
          );
          CREATE TABLE IF NOT EXISTS player_progress (
            user_id INTEGER PRIMARY KEY,
            credits INTEGER NOT NULL DEFAULT 250,
            owned_guns TEXT NOT NULL,
            equipped_gun TEXT NOT NULL,
            bomb_ammo TEXT NOT NULL,
            equipped_bomb TEXT NOT NULL,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
          );
        `);
        return db;
      } catch {
        return null;
      }
    })();
  }
  return dbPromise;
}

export async function getActiveSession(): Promise<UserProfile | null> {
  const db = await getDb();
  if (db) {
    const row = await db.getFirstAsync<{
      id: number;
      first_name: string;
      last_name: string;
      password: string;
      last_login_at: string;
    }>('SELECT id, first_name, last_name, password, last_login_at FROM users WHERE is_logged_in = 1 LIMIT 1');
    if (!row) return null;
    return {
      id: row.id,
      firstName: row.first_name,
      lastName: row.last_name,
      password: row.password,
      lastLoginAt: row.last_login_at,
    };
  }

  try {
    const raw = await AsyncStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as UserProfile) : null;
  } catch {
    return null;
  }
}

export async function registerUser(
  firstName: string,
  lastName: string,
  password: string
): Promise<{ ok: boolean; error?: string; user?: UserProfile }> {
  const f = firstName.trim();
  const l = lastName.trim();
  const now = new Date().toISOString();
  const db = await getDb();

  if (db) {
    const existing = await db.getFirstAsync<{ id: number }>(
      'SELECT id FROM users WHERE LOWER(first_name) = LOWER(?) AND LOWER(last_name) = LOWER(?) LIMIT 1',
      [f, l]
    );
    if (existing) {
      return { ok: false, error: 'Driver already registered. Please log in.' };
    }

    await db.runAsync('UPDATE users SET is_logged_in = 0');
    const result = await db.runAsync(
      'INSERT INTO users (first_name, last_name, password, is_logged_in, created_at, last_login_at) VALUES (?, ?, ?, 1, ?, ?)',
      [f, l, password, now, now]
    );
    const userId = result.lastInsertRowId;

    await db.runAsync(
      'INSERT OR REPLACE INTO player_progress (user_id, credits, owned_guns, equipped_gun, bomb_ammo, equipped_bomb) VALUES (?, ?, ?, ?, ?, ?)',
      [
        userId,
        DEFAULT_PROGRESS.credits,
        JSON.stringify(DEFAULT_PROGRESS.ownedGuns),
        DEFAULT_PROGRESS.equippedGunId,
        JSON.stringify(DEFAULT_PROGRESS.bombAmmo),
        DEFAULT_PROGRESS.equippedBombId,
      ]
    );

    return {
      ok: true,
      user: { id: userId, firstName: f, lastName: l, password, lastLoginAt: now },
    };
  }

  // Fallback for web
  const raw = await AsyncStorage.getItem(USERS_KEY);
  const users: UserProfile[] = raw ? (JSON.parse(raw) as UserProfile[]) : [];
  const exists = users.some(
    (u) => u.firstName.toLowerCase() === f.toLowerCase() && u.lastName.toLowerCase() === l.toLowerCase()
  );
  if (exists) return { ok: false, error: 'Driver already registered. Please log in.' };

  const newUser: UserProfile = { id: Date.now(), firstName: f, lastName: l, password, lastLoginAt: now };
  await AsyncStorage.setItem(USERS_KEY, JSON.stringify([...users, newUser]));
  await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(newUser));
  return { ok: true, user: newUser };
}

export async function loginUser(
  firstName: string,
  lastName: string,
  password: string
): Promise<{ ok: boolean; error?: string; user?: UserProfile }> {
  const f = firstName.trim();
  const l = lastName.trim();
  const now = new Date().toISOString();
  const db = await getDb();

  if (db) {
    const match = await db.getFirstAsync<{
      id: number;
      first_name: string;
      last_name: string;
      password: string;
    }>(
      'SELECT id, first_name, last_name, password FROM users WHERE LOWER(first_name) = LOWER(?) AND LOWER(last_name) = LOWER(?) AND password = ? LIMIT 1',
      [f, l, password]
    );

    if (!match) {
      return { ok: false, error: 'Invalid First Name, Last Name, or Password.' };
    }

    await db.runAsync('UPDATE users SET is_logged_in = 0');
    await db.runAsync('UPDATE users SET is_logged_in = 1, last_login_at = ? WHERE id = ?', [now, match.id]);

    return {
      ok: true,
      user: {
        id: match.id,
        firstName: match.first_name,
        lastName: match.last_name,
        password: match.password,
        lastLoginAt: now,
      },
    };
  }

  const raw = await AsyncStorage.getItem(USERS_KEY);
  const users: UserProfile[] = raw ? (JSON.parse(raw) as UserProfile[]) : [];
  const match = users.find(
    (u) =>
      u.firstName.toLowerCase() === f.toLowerCase() &&
      u.lastName.toLowerCase() === l.toLowerCase() &&
      u.password === password
  );
  if (!match) return { ok: false, error: 'Invalid First Name, Last Name, or Password.' };
  const updated = { ...match, lastLoginAt: now };
  await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(updated));
  return { ok: true, user: updated };
}

export async function logoutUser(): Promise<void> {
  const db = await getDb();
  if (db) {
    await db.runAsync('UPDATE users SET is_logged_in = 0');
    return;
  }
  await AsyncStorage.removeItem(SESSION_KEY);
}

export async function loadPlayerProgress(userId?: number): Promise<PlayerProgress> {
  if (!userId) return DEFAULT_PROGRESS;
  const db = await getDb();
  if (db) {
    const row = await db.getFirstAsync<{
      credits: number;
      owned_guns: string;
      equipped_gun: string;
      bomb_ammo: string;
      equipped_bomb: string;
    }>('SELECT credits, owned_guns, equipped_gun, bomb_ammo, equipped_bomb FROM player_progress WHERE user_id = ?', [
      userId,
    ]);
    if (!row) return DEFAULT_PROGRESS;
    return {
      credits: row.credits,
      ownedGuns: JSON.parse(row.owned_guns) as string[],
      equippedGunId: row.equipped_gun,
      bombAmmo: JSON.parse(row.bomb_ammo) as Record<string, number>,
      equippedBombId: row.equipped_bomb,
    };
  }

  try {
    const raw = await AsyncStorage.getItem(`${PROGRESS_KEY}_${userId}`);
    return raw ? (JSON.parse(raw) as PlayerProgress) : DEFAULT_PROGRESS;
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export async function savePlayerProgress(userId: number | undefined, progress: PlayerProgress): Promise<void> {
  if (!userId) return;
  const db = await getDb();
  if (db) {
    await db.runAsync(
      'INSERT OR REPLACE INTO player_progress (user_id, credits, owned_guns, equipped_gun, bomb_ammo, equipped_bomb) VALUES (?, ?, ?, ?, ?, ?)',
      [
        userId,
        progress.credits,
        JSON.stringify(progress.ownedGuns),
        progress.equippedGunId,
        JSON.stringify(progress.bombAmmo),
        progress.equippedBombId,
      ]
    );
    return;
  }
  await AsyncStorage.setItem(`${PROGRESS_KEY}_${userId}`, JSON.stringify(progress));
}
