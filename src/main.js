import { Game } from './game.js';
import { hasProgress, storageAvailable } from './save.js';
import { Net, cleanName, cleanCode, escapeHTML } from './net.js';
import { Chat } from './chat.js';
import { refLink, rewardShare, shareBonusReady, noteIncoming, claimWelcome, meetPlayer, connect, leaderboard, setLeaderboardName, SHARE_BONUS } from './referral.js';
import { onlineEnabled } from './online.js';

const $ = (id) => document.getElementById(id);

function boot() {
  let game;
  try {
    game = new Game($('game'));
  } catch (err) {
    console.error(err);
    $('loading').textContent = 'Sorry, your browser could not start WebGL. Try a recent Chrome, Safari, Edge, or Firefox.';
    $('play').style.display = 'none';
    return;
  }
  window.__game = game;
  $('loading').style.display = 'none';
  $('play').disabled = false;
  if (game.input.isTouch) {
    document.body.classList.add('touch');
    game.input.bindTouch($('touch'));
  }
  $('btn-mute').textContent = game.audio.muted ? '🔇' : '🔊';

  const showSaveInfo = () => {
    const s = game.save;
    const returning = hasProgress(s);
    $('new-game').style.display = returning ? '' : 'none';
    if (returning) {
      const done = s.completed.length;
      const mins = Math.round(s.playTime / 60);
      $('save-summary').innerHTML = `<b>${s.credits.toLocaleString()}</b> Chapel Credits · <b>${done}/${game.missions.defs.length}</b> missions · <b>${s.deeds}</b> good deeds${mins ? ` · ${mins} min played` : ''}`;
      $('play').textContent = 'CONTINUE';
    } else {
      $('save-summary').textContent = '';
      $('play').textContent = 'SINGLE PLAYER';
    }
  };
  // Opened from a friend's invite link: remember who, for the welcome bonus
  noteIncoming(game.save, hasProgress(game.save));
  connect(game, savedName()); // verified invites + leaderboard, when the online service is set up (online.js)
  game.onStart = () => claimWelcome(game);
  showSaveInfo();
  if (!storageAvailable()) {
    $('save-warning').textContent = 'Heads up: this browser is blocking saving (private browsing?), so progress will be lost when you close the page.';
  }

  const begin = () => {
    $('title').classList.remove('show');
    game.start();
    if (game.input.isTouch && document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
  };
  $('play').addEventListener('click', begin);
  game.chat = new Chat(game);
  setupMultiplayer(game, begin);
  $('new-game').addEventListener('click', () => {
    if (!confirm('Start over? This erases your Chapel Credits and finished missions.')) return;
    game.resetProgress();
    showSaveInfo();
    begin();
  });
  $('resume').addEventListener('click', () => game.pause(false));
  $('btn-pause').addEventListener('click', () => game.pause(game.state === 'play'));
  $('btn-mute').addEventListener('click', () => {
    game.audio.unlock();
    const m = game.audio.toggleMute();
    $('btn-mute').textContent = m ? '🔇' : '🔊';
  });
  $('abandon').addEventListener('click', () => { game.missions.abandon(); game.pause(false); });
  $('to-menu').addEventListener('click', () => {
    if (game.net && !confirm('Going to the main menu leaves the multiplayer room. Go anyway?')) return;
    if (game.net) { game.net.leave(); game.net = null; }
    game.toTitle();
    if (game.chat) game.chat.refresh();
    showSaveInfo();
  });
  $('tut-replay').addEventListener('click', () => { game.pause(false); game.startTutorial(); });
  setupShare(game, showSaveInfo);
  $('reset-vehicles').addEventListener('click', () => { game.resetVehicles(); game.pause(false); });
  $('btn-vreset').addEventListener('click', () => game.resetVehicles());
  $('reset').addEventListener('click', () => {
    if (confirm('Reset all missions and Chapel Credits?')) { game.resetProgress(); game.pause(false); }
  });
  $('keep-playing').addEventListener('click', () => {
    $('ending').classList.remove('show');
    game.state = 'play';
    game.clock.getDelta();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.state === 'play') game.pause(true);
  });
  // Coming back via the browser's back/forward cache: refresh the title summary
  addEventListener('pageshow', (e) => { if (e.persisted && game.state === 'title') showSaveInfo(); });
}

$('play').disabled = true;
boot();

// ---------- multiplayer: the title screen panel, the pause menu list and the HUD badge ----------

const NAME_KEY = 'gma-player-name';
const chatHow = (game) => (game.input.isTouch ? 'Tap <b>💬</b>' : 'Press <b>T</b>');
function savedName() { try { return localStorage.getItem(NAME_KEY) || ''; } catch { return ''; } }
function rememberName(n) { try { localStorage.setItem(NAME_KEY, n); } catch { /* storage blocked */ } }

function setupMultiplayer(game, begin) {
  const panel = $('mp'), title = $('title'), status = $('mp-status');
  const nameEl = $('mp-name'), codeEl = $('mp-code');
  let pending = null; // a room we're hosting or joining from the title screen, before playing
  let busy = false;
  nameEl.value = savedName();

  const say = (text, err = false) => { status.textContent = text; status.classList.toggle('err', err); };
  const setBusy = (b) => {
    busy = b;
    for (const id of ['mp-host', 'mp-join', 'mp-back']) $(id).disabled = b;
  };
  const show = (on) => {
    panel.classList.toggle('show', on);
    title.classList.toggle('show', !on);
  };
  const reset = () => {
    $('mp-choose').hidden = false;
    $('mp-hosting').hidden = true;
    say('');
  };
  const needName = () => {
    const n = cleanName(nameEl.value);
    if (!n) { say('Type your name first, so friends know who you are.', true); nameEl.focus(); return null; }
    nameEl.value = n;
    rememberName(n);
    setLeaderboardName(n);
    return n;
  };

  const refresh = () => {
    const net = game.net;
    const badge = $('mp-badge');
    $('mp-pause').hidden = !net;
    if (game.chat && game.chat.root.hidden === !!net) game.chat.refresh();
    if (!net) { badge.textContent = ''; return; }
    const n = net.count;
    badge.textContent = `👥 Room ${net.code} · ${n} player${n === 1 ? '' : 's'}`;
    $('mp-pause-code').innerHTML = `Room <b>${escapeHTML(net.code)}</b>${net.isHost ? ' (you\'re the host)' : ''}`;
    $('mp-pause-copy').hidden = false;
    $('mp-players').innerHTML = net.players().map((p) =>
      `<li><span class="dot" style="background:${p.color}"></span>${escapeHTML(p.name)}${p.you ? ' (you)' : ''}${p.place ? ` <span class="where">· ${escapeHTML(p.place)}</span>` : ''}</li>`).join('');
    if (pending && pending.isHost && panel.classList.contains('show')) {
      const friends = n - 1;
      say(friends ? `${friends} friend${friends === 1 ? ' has' : 's have'} joined.` : 'Waiting for friends… (you can start now, they can join any time)');
    }
  };
  setInterval(refresh, 1000);

  const attach = (net) => {
    game.net = net;
    net.onChange = refresh;
    net.onClosed = (msg) => {
      if (game.net === net) game.net = null;
      game.toast(msg);
      refresh();
    };
    net.onChat = (name, color, text) => game.chat.add(name, color, text);
    net.onMeet = (r) => meetPlayer(game, r, (msg) => setTimeout(() => { game.toast(msg); game.audio.win(); }, 1200), () => game.net === net && net.remotes.get(r.id) === r);
    game.chat.refresh();
    game.chat.system(`You're in room ${net.code}. ${chatHow(game).replace(/<\/?b>/g, '')} to chat. Be kind.`);
    refresh();
  };

  const copyLink = async (net, where) => {
    const link = net.inviteLink();
    try {
      if (game.input.isTouch && navigator.share) await navigator.share({ title: 'Grand Mustang Auto', text: `Join my room: ${net.code}`, url: link });
      else { await navigator.clipboard.writeText(link); where('Invite link copied.'); }
      if (shareBonusReady(game.save)) game.toast(await rewardShare(game)); // inviting friends counts as sharing
    } catch (err) {
      if (err && err.name === 'AbortError') return; // closed the share sheet
      where(`Couldn't copy it. Send them this: ${link}`);
    }
  };

  $('mp-open').addEventListener('click', () => {
    reset();
    show(true);
    (nameEl.value ? codeEl : nameEl).focus();
  });

  $('mp-back').addEventListener('click', () => {
    if (busy) return;
    if (pending) { pending.leave(); if (game.net === pending) game.net = null; pending = null; refresh(); }
    show(false);
  });

  $('mp-host').addEventListener('click', async () => {
    const name = needName();
    if (!name || busy) return;
    setBusy(true);
    say('Opening a room…');
    const net = new Net(game, name);
    try {
      await net.host();
    } catch (err) {
      net.leave(true);
      say(err.message, true);
      setBusy(false);
      return;
    }
    setBusy(false);
    pending = net;
    attach(net);
    $('mp-room-code').textContent = net.code;
    $('mp-choose').hidden = true;
    $('mp-hosting').hidden = false;
    refresh();
  });

  $('mp-copy').addEventListener('click', () => pending && copyLink(pending, (t) => say(t)));
  $('mp-pause-copy').addEventListener('click', () => game.net && copyLink(game.net, (t) => game.toast(escapeHTML(t))));

  $('mp-start').addEventListener('click', () => {
    pending = null;
    show(false);
    begin();
    game.toast(`👥 You're hosting room <b>${escapeHTML(game.net.code)}</b>. The code is in the pause menu too. ${chatHow(game)} to chat.`);
  });

  codeEl.addEventListener('input', () => { codeEl.value = cleanCode(codeEl.value); });
  $('mp-join-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = needName();
    if (!name || busy) return;
    const code = cleanCode(codeEl.value);
    if (code.length !== 5) { say('Type the 5-character room code from your friend.', true); codeEl.focus(); return; }
    setBusy(true);
    say(`Joining room ${code}…`);
    const net = new Net(game, name);
    try {
      await net.join(code);
    } catch (err) {
      say(err.message, true);
      setBusy(false);
      return;
    }
    setBusy(false);
    attach(net);
    show(false);
    begin();
    const others = [...net.remotes.values()].map((r) => `<b>${escapeHTML(r.name)}</b>`);
    game.toast(`👥 Joined room <b>${escapeHTML(code)}</b>${others.length ? ` with ${others.join(', ')}` : ''}. ${chatHow(game)} to chat.`);
  });

  $('mp-pause-chat').addEventListener('click', () => {
    game.pause(false);
    game.chat.open();
  });

  $('mp-leave').addEventListener('click', () => {
    if (!game.net) return;
    game.net.leave();
    game.net = null;
    refresh();
    game.pause(false);
    game.toast('You left the room. You\'re playing solo now.');
  });

  // An invite link (?room=CODE) opens the panel with the code filled in
  const invited = cleanCode(new URLSearchParams(location.search).get('room'));
  if (invited) {
    reset();
    codeEl.value = invited;
    show(true);
    if (!nameEl.value) { say(`You're invited to room ${invited}. Type your name, then press Join.`); nameEl.focus(); }
    else say(`You're invited to room ${invited}. Press Join.`);
  }
}

// ---------- Share & earn: the personal invite link (referral.js) ----------

function setupShare(game, showSaveInfo) {
  const panel = $('share'), status = $('share-status');
  let back = null; // the overlay to return to (title screen or pause menu)
  const showStats = () => {
    const s = game.save, n = (s.refFriends || []).length;
    $('share-stats').textContent = `Shared ${s.shares || 0} time${s.shares === 1 ? '' : 's'} · ${n} friend${n === 1 ? '' : 's'} played with you from your link`;
  };
  const open = (from) => {
    back = from;
    from.classList.remove('show');
    panel.classList.add('show');
    $('share-link').value = refLink();
    status.textContent = shareBonusReady(game.save) ? `Share it today for +${SHARE_BONUS} Chapel Credits.` : 'Today\'s share bonus is collected. Come back tomorrow for another!';
    showStats();
    $('share-go').textContent = navigator.share ? 'SHARE LINK' : 'COPY LINK';
    showBoard();
  };
  // The Top Inviters leaderboard (online service only)
  const online = onlineEnabled();
  $('lb').hidden = !online;
  if (online) $('share-note').textContent = 'No account needed. Invites are checked by the game\'s server; Chapel Credits are saved on your device.';
  const showBoard = async () => {
    if (!online) return;
    $('lb-name').value = savedName();
    $('lb-me').textContent = 'Loading…';
    const b = await leaderboard();
    if (!b) { $('lb-list').textContent = ''; $('lb-me').textContent = 'Couldn\'t load the leaderboard. Check your connection.'; return; }
    const me = b.me;
    $('lb-list').innerHTML = b.top.map((p) => {
      return `<li class="${p.you ? 'you' : ''}">${escapeHTML(cleanName(p.name) || 'Mustang')} <span class="lb-n">· ${p.invites} invited · ${p.played} played together</span></li>`;
    }).join('');
    $('lb-me').textContent = me && me.rank
      ? `You're #${me.rank}: ${me.invites} invited, ${me.played} played together.`
      : 'Invite a friend to get on the board: 1 point when they start from your link, 2 more when you play together.';
  };
  const saveBoardName = () => {
    const n = cleanName($('lb-name').value);
    if (!n || n === savedName()) return;
    $('lb-name').value = n;
    rememberName(n);
    $('mp-name').value = n;
    setLeaderboardName(n);
    setTimeout(showBoard, 800);
  };
  $('lb-name').addEventListener('change', saveBoardName);
  $('lb-name').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } });
  $('share-open').addEventListener('click', () => open($('title')));
  $('share-pause').addEventListener('click', () => open($('pause')));
  $('share-back').addEventListener('click', () => {
    panel.classList.remove('show');
    if (back) back.classList.add('show');
    if (back === $('title')) showSaveInfo();
  });
  $('share-link').addEventListener('focus', (e) => e.target.select());
  $('share-go').addEventListener('click', async () => {
    const link = refLink();
    let copied = false;
    try {
      if (navigator.share) {
        try {
          await navigator.share({ title: 'Grand Mustang Auto', text: 'Come play Grand Mustang Auto with me: an open-world game of tactical kindness in Placerita Canyon.', url: link });
        } catch (err) {
          if (err && err.name === 'AbortError') return; // closed the share sheet without sharing
          await navigator.clipboard.writeText(link); // no share sheet here: copy it instead
          copied = true;
        }
      } else { await navigator.clipboard.writeText(link); copied = true; }
    } catch {
      $('share-link').select();
      status.textContent = 'Couldn\'t copy automatically. The link is selected: copy it and send it to a friend.';
      return;
    }
    status.innerHTML = (copied ? 'Link copied! ' : '') + (await rewardShare(game)).replace(/^Thanks for sharing! /, copied ? '' : 'Thanks for sharing! ');
    showStats();
    game.hud.lastCredits = -1;
  });
}
