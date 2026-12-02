// Share the game, earn Chapel Credits.
//
//  - Everyone gets a personal invite link (…?ref=YOURCODE).
//  - Sharing it (share sheet or copy) is worth SHARE_BONUS, once a day.
//  - A brand-new player who opens someone's link gets WELCOME_BONUS when they start.
//  - When a friend who came from your link plays multiplayer with you, you both get
//    FRIEND_BONUS (once per friend). The multiplayer Invite a friend link carries your code
//    too, so a new friend who joins from one counts.
//
// With the online service set up (online.js + supabase/setup.sql), the server checks each
// bonus, and keeps the Top Inviters leaderboard. Without it, this runs on the honor system with
// what each device can see for itself. Chapel Credits themselves are always saved on the
// player's device.

export const SHARE_BONUS = 50;
export const WELCOME_BONUS = 100;
export const FRIEND_BONUS = 250;

import { onlineEnabled, rpc } from './online.js';

const ID_KEY = 'gma-ref-id';
const CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function cleanRef(s) {
  return String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

let sessionId = null;
export function myRefId() {
  try {
    let id = cleanRef(localStorage.getItem(ID_KEY));
    if (id.length !== 8) {
      id = '';
      for (let i = 0; i < 8; i++) id += CHARS[Math.floor(Math.random() * CHARS.length)];
      localStorage.setItem(ID_KEY, id);
    }
    return id;
  } catch {
    // Storage blocked: a code for this visit only
    if (!sessionId) { sessionId = ''; for (let i = 0; i < 8; i++) sessionId += CHARS[Math.floor(Math.random() * CHARS.length)]; }
    return sessionId;
  }
}

export function refLink() {
  const u = new URL(location.href);
  u.search = '';
  u.hash = '';
  u.searchParams.set('ref', myRefId());
  return u.toString();
}

// The code in the address this page was opened with, if it's someone else's
export function incomingRef() {
  const r = cleanRef(new URLSearchParams(location.search).get('ref'));
  return r.length === 8 && r !== myRefId() ? r : null;
}

const today = () => new Date().toISOString().slice(0, 10);

// ---------- the online service ----------

let ready = Promise.resolve(false);

// Sign in (anonymously) and register this player when the game loads. Adopts the invite code
// the server settled on, so links always match what the server knows.
export function connect(game, name) {
  if (!onlineEnabled()) return ready;
  const s = game.save;
  ready = rpc('gma_register', { p_ref: myRefId(), p_name: name || 'Mustang', p_invited_by: s.referredBy, p_new: !s.welcomeClaimed })
    .then((r) => {
      const code = cleanRef(r && r.ref);
      if (code.length === 8) { try { localStorage.setItem(ID_KEY, code); } catch { sessionId = code; } }
      return true;
    })
    .catch((err) => { console.warn('online: could not connect', err); return false; });
  return ready;
}

export function setLeaderboardName(name) {
  if (onlineEnabled()) ready.then((ok) => ok && rpc('gma_set_name', { p_name: name }).catch(() => {}));
}

// { top: [{ name, invites, played, score }], me: { …, rank } }, or null when it can't be had
export async function leaderboard() {
  if (!onlineEnabled() || !(await ready)) return null;
  try { return await rpc('gma_leaderboard'); } catch { return null; }
}

// Call after a successful share or copy. Returns the message to show.
export async function rewardShare(game) {
  const s = game.save;
  s.shares = (s.shares || 0) + 1;
  if (onlineEnabled()) {
    let bonus = 0;
    try { if (await ready) bonus = await rpc('gma_share'); } catch { /* offline: no bonus this time */ }
    if (bonus > 0) { s.shareDay = today(); game.addCredits(bonus); return `Thanks for sharing! +${bonus} Chapel Credits. (The share bonus comes back tomorrow.)`; }
    game.persist();
    return s.shareDay === today() ? 'Thanks for sharing! You already got today\'s share bonus; come back tomorrow for another.' : 'Thanks for sharing! (Couldn\'t reach the game\'s server for the bonus. Try again later.)';
  }
  if (s.shareDay !== today()) {
    s.shareDay = today();
    game.addCredits(SHARE_BONUS);
    return `Thanks for sharing! +${SHARE_BONUS} Chapel Credits. (The share bonus comes back tomorrow.)`;
  }
  game.persist();
  return 'Thanks for sharing! You already got today\'s share bonus; come back tomorrow for another.';
}

export function shareBonusReady(save) { return save.shareDay !== today(); }

// A new player from someone's link: note who sent them (on a fresh save only)
export function noteIncoming(save, hasProgress) {
  const r = incomingRef();
  if (r && !save.referredBy && !hasProgress) save.referredBy = r;
}

export async function claimWelcome(game) {
  const s = game.save;
  if (!s.referredBy || s.welcomeClaimed) return;
  let bonus = WELCOME_BONUS;
  if (onlineEnabled()) {
    // The server pays it once; if it can't be reached, it's tried again next time
    try { bonus = (await ready) ? await rpc('gma_claim_welcome') : null; } catch { bonus = null; }
    if (bonus == null) return;
  }
  s.welcomeClaimed = true;
  if (bonus > 0) game.addCredits(bonus); else game.persist();
  if (bonus > 0) setTimeout(() => game.toast(`🎁 A friend invited you! <b>+${bonus}</b> Chapel Credits. Play a multiplayer game with them and you'll both get <b>+${FRIEND_BONUS}</b>.`), 1500);
}

// Meeting another player online: are they the friend who invited you, or a friend you
// invited? Calls say(message) when there's a bonus. Online, the server pays it once both
// players' games have reported meeting, so it asks again every 20 s for a few minutes.
export async function meetPlayer(game, other, say, stillHere = () => true) {
  if (!onlineEnabled()) { const msg = meetLocal(game, other); if (msg) say(msg); return; }
  const s = game.save;
  if (!cleanRef(other.ref) || !(await ready)) return;
  for (let tries = 0; tries < 12 && stillHere(); tries++) {
    let r = null;
    try { r = await rpc('gma_met', { p_other: cleanRef(other.ref) }); } catch { /* offline: try again */ }
    if (r && r.bonus > 0) {
      if (r.role === 'inviter') { s.refFriends = s.refFriends || []; if (!s.refFriends.includes(cleanRef(other.ref))) s.refFriends.push(cleanRef(other.ref)); }
      game.addCredits(r.bonus);
      say(r.role === 'inviter'
        ? `🎉 <b>${other.name}</b> joined from your invite link! <b>+${r.bonus}</b> Chapel Credits.`
        : `🎉 You're playing with <b>${other.name}</b>, who invited you! <b>+${r.bonus}</b> Chapel Credits.`);
      return;
    }
    if (r && !r.pending) return; // not friends by invite, or already paid
    await new Promise((res) => setTimeout(res, 20000));
  }
}

function meetLocal(game, other) {
  const s = game.save, mine = myRefId();
  s.refFriends = s.refFriends || [];
  const ref = cleanRef(other.ref), by = cleanRef(other.by);
  if (by && by === mine && ref && !s.refFriends.includes(ref) && s.refFriends.length < 100) {
    s.refFriends.push(ref);
    game.addCredits(FRIEND_BONUS);
    return `🎉 <b>${other.name}</b> joined from your invite link! <b>+${FRIEND_BONUS}</b> Chapel Credits.`;
  }
  if (ref && s.referredBy === ref && !s.inviterMet) {
    s.inviterMet = true;
    game.addCredits(FRIEND_BONUS);
    return `🎉 You're playing with <b>${other.name}</b>, who invited you! <b>+${FRIEND_BONUS}</b> Chapel Credits.`;
  }
  return null;
}
