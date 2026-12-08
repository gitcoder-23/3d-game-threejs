export interface WebUserProfile {
  firstName: string;
  lastName: string;
  password: string;
  lastLoginAt: string;
}

const USERS_KEY = 'apex_web_users_v1';
const SESSION_KEY = 'apex_web_session_v1';

export function getActiveWebSession(): WebUserProfile | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as WebUserProfile) : null;
  } catch {
    return null;
  }
}

export function registerWebUser(
  firstName: string,
  lastName: string,
  password: string
): { ok: boolean; error?: string; user?: WebUserProfile } {
  const f = firstName.trim();
  const l = lastName.trim();
  const raw = localStorage.getItem(USERS_KEY);
  const users: WebUserProfile[] = raw ? (JSON.parse(raw) as WebUserProfile[]) : [];

  const exists = users.some(
    (u) => u.firstName.toLowerCase() === f.toLowerCase() && u.lastName.toLowerCase() === l.toLowerCase()
  );
  if (exists) {
    return { ok: false, error: 'Driver already registered. Please log in.' };
  }

  const newUser: WebUserProfile = {
    firstName: f,
    lastName: l,
    password,
    lastLoginAt: new Date().toISOString(),
  };
  localStorage.setItem(USERS_KEY, JSON.stringify([...users, newUser]));
  localStorage.setItem(SESSION_KEY, JSON.stringify(newUser));
  return { ok: true, user: newUser };
}

export function loginWebUser(
  firstName: string,
  lastName: string,
  password: string
): { ok: boolean; error?: string; user?: WebUserProfile } {
  const f = firstName.trim();
  const l = lastName.trim();
  const raw = localStorage.getItem(USERS_KEY);
  const users: WebUserProfile[] = raw ? (JSON.parse(raw) as WebUserProfile[]) : [];

  const match = users.find(
    (u) =>
      u.firstName.toLowerCase() === f.toLowerCase() &&
      u.lastName.toLowerCase() === l.toLowerCase() &&
      u.password === password
  );
  if (!match) {
    return { ok: false, error: 'Invalid First Name, Last Name, or Password.' };
  }

  const updated: WebUserProfile = { ...match, lastLoginAt: new Date().toISOString() };
  localStorage.setItem(SESSION_KEY, JSON.stringify(updated));
  return { ok: true, user: updated };
}

export function logoutWebUser(): void {
  localStorage.removeItem(SESSION_KEY);
}
