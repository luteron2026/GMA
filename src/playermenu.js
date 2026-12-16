// The Player menu: your look (the dressing room, wardrobe.js) and the Mustang Market shop
// (market.js) on two tabs, with your Chapel Credits at the top. Opens from the 👤 button,
// the I key, the pause menu and the title screen. Opened during play, it pauses the game.
import { Wardrobe } from './wardrobe.js';
import { Market } from './market.js';

export class PlayerMenu {
  constructor(game) {
    this.game = game;
    this.panel = document.getElementById('player-menu');
    this.credits = document.getElementById('pm-credits');
    this.wardrobe = new Wardrobe(game);
    this.market = new Market(game, () => this.showCredits());
    this.tabs = { look: document.getElementById('pm-tab-look'), shop: document.getElementById('pm-tab-shop') };
    this.bodies = { look: document.getElementById('pm-look'), shop: document.getElementById('pm-shop') };
    this.tab = 'look';
    this.back = null; // the menu it was opened from (title or pause), shown again on close
    this.resume = null; // or the game state to go back to
    this.onClose = null;
    for (const [name, b] of Object.entries(this.tabs)) b.addEventListener('click', () => this.select(name));
    document.getElementById('pm-done').addEventListener('click', () => this.close());
    // Esc closes the menu (and doesn't reach the game's pause key)
    addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !this.isOpen()) return;
      e.stopPropagation();
      e.preventDefault();
      this.close();
    }, true);
  }

  isOpen() { return this.panel.classList.contains('show'); }

  // from: the overlay it was opened from (title or pause menu), or nothing from the game itself
  open(tab = this.tab, from = null) {
    if (this.isOpen()) { this.select(tab); return; }
    const g = this.game;
    this.back = from;
    this.resume = null;
    if (from) from.classList.remove('show');
    else if (g.state === 'play' || g.state === 'inside' || g.state === 'sport') {
      this.resume = g.state;
      g.state = 'menu';
      g.input.releaseAll();
      g.hud.setPrompt(null);
    } else return; // fainted, an ending on screen...
    this.panel.classList.add('show');
    this.showCredits();
    this.market.greet();
    this.tab = null;
    this.select(tab);
  }

  close() {
    if (!this.isOpen()) return;
    const g = this.game;
    this.panel.classList.remove('show');
    this.wardrobe.hide();
    if (this.back) this.back.classList.add('show');
    else if (this.resume && g.state === 'menu') g.state = this.resume;
    this.back = this.resume = null;
    g.clock.getDelta();
    if (this.onClose) this.onClose();
  }

  toggle(tab) {
    if (this.isOpen()) this.close();
    else this.open(tab);
  }

  select(tab) {
    if (tab === this.tab) return;
    this.tab = tab;
    for (const [name, b] of Object.entries(this.tabs)) {
      const on = name === tab;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on);
      this.bodies[name].hidden = !on;
    }
    if (tab === 'look') this.wardrobe.show();
    else { this.wardrobe.hide(); this.market.render(); }
  }

  showCredits() {
    this.credits.textContent = Math.floor(this.game.save.credits).toLocaleString();
  }
}
