// Share the game, earn Chapel Credits. There's no server, so this works on the honor system
// with what each device can see for itself:
//
//  - Everyone gets a personal invite link (…?ref=YOURCODE).
//  - Sharing it (share sheet or copy) is worth SHARE_BONUS, once a day.
//  - A brand-new player who opens someone's link gets WELCOME_BONUS when they start.
//  - When a friend who came from your link plays in a multiplayer room with you, you both
//    get FRIEND_BONUS (once per friend). Room invite links carry your code too, so a new
//    friend who joins from one counts.
//
// Progress is saved on each device, so none of this can be checked by anyone else; it's a
// thank-you, not a currency.

export const SHARE_BONUS = 50;
export const WELCOME_BONUS = 100;
export const FRIEND_BONUS = 250;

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

// Call after a successful share or copy. Returns the message to show.
export function rewardShare(game) {
  const s = game.save;
  s.shares = (s.shares || 0) + 1;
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

export function claimWelcome(game) {
  const s = game.save;
  if (!s.referredBy || s.welcomeClaimed) return;
  s.welcomeClaimed = true;
  game.addCredits(WELCOME_BONUS);
  setTimeout(() => game.toast(`🎁 A friend invited you! <b>+${WELCOME_BONUS}</b> Chapel Credits. Play a multiplayer game with them and you'll both get <b>+${FRIEND_BONUS}</b>.`), 1500);
}

// Meeting another player in a room: are they the friend who invited you, or a friend you
// invited? Returns a message to show, or null.
export function meetPlayer(game, other) {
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
