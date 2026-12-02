// Room chat for multiplayer. T (or /, or the 💬 button) opens the box, Enter sends, Esc
// closes. Bad words are masked before a message leaves your device, again by the host, and
// again before it's shown, so a modified copy of the game can't sneak them through.

import { cleanChat, escapeHTML, CHAT_MAX } from './net.js';

const $ = (id) => document.getElementById(id);
const SEND_GAP = 900; // ms between your own messages
const FADE_AFTER = 12000; // ms a line stays up while the box is closed

export class Chat {
  constructor(game) {
    this.game = game;
    this.root = $('chat');
    this.log = $('chat-log');
    this.form = $('chat-form');
    this.input = $('chat-input');
    this.btn = $('btn-chat');
    this.hint = $('chat-hint');
    this.badge = $('chat-unread');
    this.unread = 0;
    this.hint.textContent = game.input.isTouch ? 'Tap 💬 to chat' : 'Press T to chat';
    this.input.maxLength = CHAT_MAX;
    this.lastSent = 0;
    this.isOpen = false;
    this.form.addEventListener('submit', (e) => { e.preventDefault(); this.send(); });
    this.input.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); this.close(); }
      e.stopPropagation();
    });
    this.input.addEventListener('blur', () => setTimeout(() => this.close(), 0));
    this.btn.addEventListener('click', () => (this.isOpen ? this.close() : this.open()));
    setInterval(() => this.fade(), 1000);
  }

  // Shown only while you're in a room
  refresh() {
    const on = !!this.game.net;
    this.root.hidden = !on;
    this.btn.hidden = !on;
    if (!on) { this.close(); this.log.textContent = ''; this.setUnread(0); }
  }

  open() {
    if (!this.game.net || this.isOpen) return;
    this.isOpen = true;
    this.setUnread(0);
    this.game.input.releaseAll();
    this.root.classList.add('open');
    this.form.hidden = false;
    this.input.value = '';
    this.input.focus();
    this.log.scrollTop = this.log.scrollHeight;
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.root.classList.remove('open');
    this.form.hidden = true;
    this.input.blur();
    this.game.input.releaseAll();
  }

  send() {
    const net = this.game.net;
    const raw = this.input.value;
    if (!net || !raw.trim()) { this.close(); return; }
    const now = performance.now();
    if (now - this.lastSent < SEND_GAP) { this.system('Slow down a little.'); return; }
    const text = net.sendChat(raw);
    if (!text) { this.system('Couldn\'t send that. Are you still connected?'); return; }
    this.lastSent = now;
    this.add(net.name, '#9fc3ff', text, true);
    this.game.audio.chat();
    this.close();
  }

  add(name, color, text, mine = false) {
    const line = document.createElement('div');
    line.className = 'chat-line' + (mine ? ' mine' : '');
    line.innerHTML = `<b style="color:${escapeHTML(color)}">${escapeHTML(name)}</b> ${escapeHTML(cleanChat(text))}`;
    line.dataset.t = performance.now();
    this.log.appendChild(line);
    while (this.log.children.length > 40) this.log.firstChild.remove();
    this.log.scrollTop = this.log.scrollHeight;
    if (!mine) {
      this.game.audio.chat();
      if (!this.isOpen) this.setUnread(this.unread + 1);
    }
  }

  // Messages that came in while the box was closed, shown on the 💬 button
  setUnread(n) {
    this.unread = n;
    this.badge.hidden = n === 0;
    this.badge.textContent = n > 9 ? '9+' : String(n);
  }

  system(text) {
    const line = document.createElement('div');
    line.className = 'chat-line sys';
    line.textContent = text;
    line.dataset.t = performance.now();
    this.log.appendChild(line);
    this.log.scrollTop = this.log.scrollHeight;
  }

  fade() {
    const now = performance.now();
    for (const l of this.log.children) l.classList.toggle('old', now - Number(l.dataset.t) > FADE_AFTER);
  }
}
