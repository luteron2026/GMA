import { Game } from './game.js';
import { hasProgress, storageAvailable } from './save.js';
import { Net, cleanName, cleanRoom, escapeHTML } from './net.js';
import { Chat } from './chat.js';
import { refLink, rewardShare, shareBonusReady, noteIncoming, claimWelcome, meetPlayer, connect, leaderboard, setLeaderboardName, SHARE_BONUS } from './referral.js';
import { onlineEnabled } from './online.js';
import { PlayerMenu } from './playermenu.js';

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

  // The Player menu (your look, and the shop), from the 👤 button, the I key, the title screen
  // or the pause menu
  const menu = game.playerMenu = new PlayerMenu(game);
  $('wd-open').addEventListener('click', () => menu.open('look', $('title')));
  $('wd-pause').addEventListener('click', () => menu.open('look', $('pause')));
  $('btn-player').addEventListener('click', () => menu.toggle());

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
  menu.onClose = showSaveInfo;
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
    if (game.net && !confirm('Going to the main menu leaves multiplayer. Go anyway?')) return;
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
  const nameEl = $('mp-name'), chatOn = $('mp-chat-on');
  const params = new URLSearchParams(location.search);
  let hint = cleanRoom(params.get('online')); // the room a friend's invite link says they're in
  let busy = false;
  nameEl.value = savedName();

  const say = (text, err = false) => { status.textContent = text; status.classList.toggle('err', err); };
  const setBusy = (b) => {
    busy = b;
    for (const id of ['mp-go', 'mp-back']) $(id).disabled = b;
  };
  const show = (on) => {
    panel.classList.toggle('show', on);
    title.classList.toggle('show', !on);
  };
  const needName = () => {
    const n = cleanName(nameEl.value);
    if (!n) { say('Type your name first, so other players know who you are.', true); nameEl.focus(); return null; }
    nameEl.value = n;
    rememberName(n);
    setLeaderboardName(n);
    return n;
  };

  let shownPlayers = '';
  const refresh = () => {
    const net = game.net;
    const badge = $('mp-badge');
    $('mp-pause').hidden = !net;
    if (game.chat && game.chat.root.hidden === !!(net && game.chat.enabled)) game.chat.refresh();
    $('mp-chat-toggle').textContent = game.chat.enabled ? 'Turn chat off' : 'Turn chat on';
    $('mp-pause-chat').hidden = !game.chat.enabled;
    if (!net) { badge.textContent = ''; return; }
    const n = net.count;
    const others = n - 1;
    badge.textContent = net.busy ? '👥 Reconnecting…' : `👥 Online · ${n} player${n === 1 ? '' : 's'}`;
    $('mp-pause-code').textContent = net.busy ? 'Reconnecting…'
      : others ? `Online with ${others} other player${others === 1 ? '' : 's'}` : 'Online. Nobody else is on right now.';
    const html = net.players().map((p) => {
      const muted = game.chat.isMuted(p.key);
      const btn = p.you ? '' : ` <button class="mute-btn${muted ? ' on' : ''}" data-key="${escapeHTML(p.key)}" aria-label="${muted ? 'Unmute' : 'Mute'} ${escapeHTML(p.name)}">${muted ? 'Muted' : 'Mute'}</button>`;
      return `<li><span class="dot" style="background:${p.color}"></span><span class="${muted ? 'muted-name' : ''}">${escapeHTML(p.name)}</span>${p.you ? ' (you)' : ''}${p.place ? ` <span class="where">· ${escapeHTML(p.place)}</span>` : ''}${btn}</li>`;
    }).join('');
    // Only when it changed, so a click on a Mute button isn't lost to a rebuild
    if (html !== shownPlayers) { $('mp-players').innerHTML = html; shownPlayers = html; }
  };
  setInterval(refresh, 1000);

  $('mp-players').addEventListener('click', (e) => {
    const btn = e.target.closest('.mute-btn');
    if (!btn) return;
    const key = btn.dataset.key;
    const name = [...(game.net ? game.net.remotes.values() : [])].find((r) => r.key === key)?.name || 'That player';
    const muted = game.chat.toggleMute(key);
    game.toast(muted ? `🔇 Muted <b>${escapeHTML(name)}</b>. You won't see their chat.` : `Unmuted <b>${escapeHTML(name)}</b>.`);
    refresh();
  });

  const attach = (net) => {
    game.net = net;
    net.onChange = refresh;
    net.onClosed = (msg) => {
      if (game.net === net) game.net = null;
      game.toast(msg);
      refresh();
    };
    net.onNotice = (msg) => game.toast(msg);
    net.onChat = (name, color, text, key) => game.chat.hear(name, color, text, key);
    net.onMeet = (r) => meetPlayer(game, r, (msg) => setTimeout(() => { game.toast(msg); game.audio.win(); }, 1200), () => game.net === net && net.remotes.get(r.id) === r);
    game.chat.refresh();
    game.chat.system(`You're online. ${chatHow(game).replace(/<\/?b>/g, '')} to chat. Be kind. Mute anyone from the pause menu.`);
    refresh();
  };

  const copyLink = async (net, where) => {
    const link = net.inviteLink();
    try {
      if (game.input.isTouch && navigator.share) await navigator.share({ title: 'Grand Mustang Auto', text: 'Come play Grand Mustang Auto with me!', url: link });
      else { await navigator.clipboard.writeText(link); where('Invite link copied. Friends who open it join you.'); }
      if (shareBonusReady(game.save)) game.toast(await rewardShare(game)); // inviting friends counts as sharing
    } catch (err) {
      if (err && err.name === 'AbortError') return; // closed the share sheet
      where(`Couldn't copy it. Send them this: ${link}`);
    }
  };

  $('mp-open').addEventListener('click', () => {
    say('');
    show(true);
    if (!nameEl.value) nameEl.focus();
  });

  $('mp-back').addEventListener('click', () => {
    if (busy) return;
    show(false);
  });

  chatOn.checked = game.chat.enabled;
  chatOn.addEventListener('change', () => { game.chat.setEnabled(chatOn.checked); refresh(); });
  $('mp-chat-toggle').addEventListener('click', () => {
    game.chat.setEnabled(!game.chat.enabled);
    chatOn.checked = game.chat.enabled;
    game.toast(game.chat.enabled ? '💬 Chat is on.' : 'Chat is off. You won\'t see or send messages.');
    refresh();
  });

  $('mp-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = needName();
    if (!name || busy) return;
    setBusy(true);
    say('Finding other players…');
    const net = new Net(game, name);
    try {
      await net.start(hint);
    } catch (err) {
      net.leave(true);
      say(err.message, true);
      setBusy(false);
      return;
    }
    hint = 0;
    setBusy(false);
    attach(net);
    show(false);
    begin();
    const others = [...net.remotes.values()].map((r) => `<b>${escapeHTML(r.name)}</b>`);
    game.toast(others.length
      ? `👥 You're online with ${others.join(', ')}. ${game.chat.enabled ? `${chatHow(game)} to chat.` : ''}`
      : '👥 You\'re online. Nobody else is on right now; anyone who picks Multiplayer will show up here.');
  });

  $('mp-pause-copy').addEventListener('click', () => game.net && copyLink(game.net, (t) => game.toast(escapeHTML(t))));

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
    game.toast('You left multiplayer. You\'re playing solo now.');
  });

  // An invite link (?online=N, or an old ?room=CODE one) opens the panel
  if (hint || params.get('room')) {
    show(true);
    if (!nameEl.value) { say('A friend invited you to play online. Type your name, then press Play online.'); nameEl.focus(); }
    else say('A friend invited you to play online. Press Play online.');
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
