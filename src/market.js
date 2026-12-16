// The Mustang Market: the Shop tab of the Player menu (playermenu.js), where you spend
// Chapel Credits. Snacks and drinks for Joy, a Kingdom Fuel speed boost, a golf cart to rent,
// and upgrades you keep (running shoes, a Study Bible, the Breastplate of Righteousness).
// What you've bought for keeps is saved in save.owned; the boost lasts a minute and isn't saved.

// What the market sells. kind 'snack' is eaten on the spot, 'keep' is bought once and kept,
// 'cart' parks a rented golf cart by the stall, 'none' isn't for sale at all.
export const ITEMS = [
  { id: 'apple', icon: '🍎', name: 'Apple', price: 2, kind: 'snack', joy: 20, desc: '+20 Joy. An apple a day keeps the nurse at the Health Center away.' },
  { id: 'bagel', icon: '🥯', name: 'Everything bagel', price: 4, kind: 'snack', joy: 45, desc: '+45 Joy. With cream cheese, because you deserve it.' },
  { id: 'fuel', icon: '🥤', name: 'Kingdom Fuel', price: 10, kind: 'snack', joy: 10, boost: 60, desc: 'Run 30% faster for a minute, and +10 Joy. "They shall run and not be weary."' },
  { id: 'cart', icon: '🔑', name: 'Rent a golf cart', price: 25, kind: 'cart', desc: 'Dropped off right beside you. Rent another and the first one goes back.' },
  { id: 'shoes', icon: '👟', name: 'Running shoes', price: 150, kind: 'keep', desc: 'Walk and sprint 15% faster, for good.' },
  { id: 'bible', icon: '📖', name: 'Study Bible', price: 200, kind: 'keep', desc: 'Thick margins, quick hands: throw Bibles almost twice as fast.' },
  { id: 'armor', icon: '🛡️', name: 'Breastplate of Righteousness', price: 350, kind: 'keep', desc: 'Lose 30% less Joy when you get hurt. (Ephesians 6:14, sold separately from the rest of the armor.)' },
  { id: 'indulgence', icon: '📜', name: 'Indulgence', price: null, kind: 'none', desc: 'Not for sale. Never was.' },
];

const owns = (save, id) => Array.isArray(save.owned) && save.owned.includes(id);

export class Market {
  constructor(game, onChange) {
    this.game = game;
    this.onChange = onChange; // the credits went down: the menu shows the new balance
    this.list = document.getElementById('mk-list');
    this.note = document.getElementById('mk-note');
    this.rental = null;
  }

  // A fresh greeting each time the tab opens
  greet() {
    this.note.textContent = [
      'Welcome to the Mustang Market! Everything\'s fair-trade, and the coffee is at Trophy.',
      'Chapel Credits only. No, we don\'t take Venmo. Not even for the bagels.',
      'Our running shoes come with a 30-day return policy. Just kidding: all sales are final.',
    ][Math.floor(Math.random() * 3)];
  }

  // Why a cart can't be dropped off right now, if it can't
  cartBlocked() {
    const g = this.game;
    if (!g.started) return 'Start playing first';
    if (g.interior) return 'Go outside first';
    if (g.sport) return 'After the game';
    if (g.player.vehicle) return 'Get out first';
    return null;
  }

  render() {
    const s = this.game.save;
    this.list.innerHTML = '';
    for (const it of ITEMS) {
      const row = document.createElement('div');
      row.className = 'mk-item';
      const owned = it.kind === 'keep' && owns(s, it.id);
      row.innerHTML = '<div class="mk-icon"></div><div class="mk-text"><b></b><span></span></div>';
      row.querySelector('.mk-icon').textContent = it.icon;
      row.querySelector('b').textContent = it.name + (it.kind === 'keep' ? ' · keep for good' : '');
      row.querySelector('span').textContent = it.desc;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn small-btn mk-buy';
      const blocked = it.kind === 'cart' && this.cartBlocked();
      if (owned) { b.textContent = 'Owned ✓'; b.disabled = true; row.classList.add('mk-owned'); }
      else if (it.kind === 'none') b.textContent = 'Ask';
      else if (s.credits < it.price) { b.textContent = `${it.price} · need ${it.price - Math.floor(s.credits)} more`; b.disabled = true; }
      else if (blocked) { b.textContent = blocked; b.disabled = true; }
      else b.textContent = `Buy · ${it.price}`;
      b.addEventListener('click', () => this.buy(it));
      row.appendChild(b);
      this.list.appendChild(row);
    }
  }

  // Say it in the shop (the game's toasts are hidden behind the menu)
  say(text) { this.note.innerHTML = text; }

  buy(it) {
    const g = this.game, s = g.save, p = g.player;
    if (it.kind === 'none') {
      this.say('📜 "We\'re Protestants here. Grace is free: try Placerita Bible Church, or the cross on Prayer Hill."');
      return;
    }
    if (it.kind === 'keep' && owns(s, it.id)) return;
    if (s.credits < it.price) return;
    if (it.kind === 'cart' && (this.cartBlocked() || !this.dropCart())) {
      this.say('🔑 No room to park a cart here. Find a more open spot and try again.');
      return;
    }
    g.addCredits(-it.price);
    g.audio.pickup();
    if (it.kind === 'snack') {
      p.joy = Math.min(100, p.joy + it.joy);
      if (it.boost) p.boostT = it.boost;
      this.say({
        apple: '🍎 Crunchy, cold, a little tart. <b>Joy +20.</b>',
        bagel: '🥯 Everything bagel, extra schmear. <b>Joy +45.</b>',
        fuel: '🥤 <b>Kingdom Fuel!</b> You feel like you could outrun Campus Safety. One minute of 30% faster running starts when you close the menu.',
      }[it.id]);
    } else if (it.kind === 'keep') {
      if (!Array.isArray(s.owned)) s.owned = [];
      s.owned.push(it.id);
      g.persist();
      this.say({
        shoes: '👟 New running shoes! You walk and sprint <b>15% faster</b> from now on.',
        bible: '📖 A Study Bible, with tabs. You throw Bibles <b>almost twice as fast</b> now.',
        armor: '🛡️ The Breastplate of Righteousness: you lose <b>30% less Joy</b> when you get hurt.',
      }[it.id]);
    } else if (it.kind === 'cart') {
      this.say('🔑 Your rental golf cart is parked right beside you. Close the menu, walk up to it and press <b>E</b>.');
    }
    this.render();
    if (this.onChange) this.onChange();
  }

  // A rented golf cart beside you (one at a time: renting again sends the old one back)
  dropCart() {
    const g = this.game, p = g.player;
    if (this.rental && g.vehicles.includes(this.rental)) g.removeVehicle(this.rental);
    const side = [Math.cos(p.heading), -Math.sin(p.heading)]; // to your right
    const [x, z] = g.freeVehicleSpot('cart', p.x + side[0] * 3, p.z + side[1] * 3, p.heading);
    if (Math.hypot(x - p.x, z - p.z) > 20) return false;
    const v = g.spawnVehicle('cart', x, z, p.heading);
    v.fromSave = true; // not part of the starting lineup: the reset button takes it away
    v.label = 'Rental Golf Cart';
    this.rental = v;
    return true;
  }
}

// What the upgrades do, for player.js
export const perks = {
  speed: (save) => (owns(save, 'shoes') ? 1.15 : 1),
  throwCd: (save) => (owns(save, 'bible') ? 0.18 : 0.32),
  hurt: (save) => (owns(save, 'armor') ? 0.7 : 1),
};
