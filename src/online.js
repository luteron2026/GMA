// The game's small online service (Supabase), for verified invites and the Top Inviters
// leaderboard. Optional: with SUPABASE_URL and SUPABASE_KEY left empty, the game runs the
// invite bonuses on the honor system instead (referral.js).
//
// Players never make an account. Each browser signs itself in with Supabase's anonymous
// sign-in, and the session is kept in this browser like the save. The database itself is set
// up by supabase/setup.sql, and all the rules (who invited whom, once-a-day share bonus,
// paying the play-together bonus once per pair) are checked there, on the server.
//
// Both values below are meant to be public: the key is Supabase's "publishable" (anon) key,
// and players can only call the game's own functions with it, not read or change the tables.

export const SUPABASE_URL = 'https://pycqlppvxdyzmehaxasw.supabase.co'; // '' turns the online service off
export const SUPABASE_KEY = 'sb_publishable_4hVgLr9RDvR1CG8hewaHow_y3-bggiO'; // the project's publishable key

export const onlineEnabled = () => !!(SUPABASE_URL && SUPABASE_KEY);

const SESSION_KEY = 'gma-online-session';
const TIMEOUT = 8000;

let memSession = null; // when storage is blocked
let pending = null; // one sign-in at a time

function loadSession() {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY)) || memSession; } catch { return memSession; }
}
function saveSession(s) {
  memSession = s;
  try { if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s)); else localStorage.removeItem(SESSION_KEY); } catch { /* blocked */ }
}

async function post(path, body, token) {
  const headers = { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const opts = { method: 'POST', headers, body: JSON.stringify(body ?? {}) };
  if (AbortSignal.timeout) opts.signal = AbortSignal.timeout(TIMEOUT);
  const r = await fetch(SUPABASE_URL.replace(/\/+$/, '') + path, opts);
  const text = await r.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!r.ok) { const e = new Error((data && (data.message || data.msg || data.error_description)) || `HTTP ${r.status}`); e.status = r.status; throw e; }
  return data;
}

const keep = (d) => ({ access_token: d.access_token, refresh_token: d.refresh_token, expires_at: d.expires_at || Math.floor(Date.now() / 1000) + (d.expires_in || 3600) });

// A valid session: the saved one, refreshed if it's about to run out (or was turned down),
// or else a new anonymous one
async function session(refresh = false) {
  if (pending) return pending;
  pending = (async () => {
    let s = loadSession();
    if (s && !refresh && s.expires_at > Date.now() / 1000 + 60) return s;
    if (s && s.refresh_token) {
      try { s = keep(await post('/auth/v1/token?grant_type=refresh_token', { refresh_token: s.refresh_token })); saveSession(s); return s; } catch (e) {
        if (!e.status || e.status >= 500) throw e; // offline or a server hiccup: keep this player, try later
      }
    }
    s = keep(await post('/auth/v1/signup', { data: {} }));
    saveSession(s);
    return s;
  })();
  try { return await pending; } finally { pending = null; }
}

// Call one of the game's database functions (see supabase/setup.sql)
export async function rpc(name, args = {}) {
  if (!onlineEnabled()) throw new Error('offline');
  let s = await session();
  try {
    return await post(`/rest/v1/rpc/${name}`, args, s.access_token);
  } catch (err) {
    if (err.status !== 401) throw err;
    s = await session(true); // turned down: refresh the session (or start a new one)
    return post(`/rest/v1/rpc/${name}`, args, s.access_token);
  }
}
