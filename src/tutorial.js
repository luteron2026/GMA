// First-time tutorial: a short run through the controls, one step at a time, in the real
// game. It starts on a brand-new save, can be skipped, and can be replayed from the pause
// menu. Finishing it the first time is worth 50 Chapel Credits.

import { Imp } from './enemies.js';
import { NPC } from './npcs.js';

const $ = (id) => document.getElementById(id);

export class Tutorial {
  constructor(game) {
    this.game = game;
    const touch = game.input.isTouch;
    const k = (key, tap) => (touch ? tap : key);
    this.steps = [
      {
        id: 'move',
        text: k('Walk with <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or the arrow keys.', 'Walk with the <b>stick</b> on the left.'),
        enter: () => { this.from = [game.player.x, game.player.z]; },
        check: () => Math.hypot(game.player.x - this.from[0], game.player.z - this.from[1]) > 8,
      },
      {
        id: 'sprint',
        text: k('Hold <kbd>Shift</kbd> while you walk to sprint.', 'Hold <b>⚡</b> while you walk to sprint.'),
        enter: () => { this.sprintT = 0; },
        tick: (dt) => { if (game.input.isDown('sprint') && Math.abs(game.player.speed) > 6) this.sprintT += dt; },
        check: () => this.sprintT > 1,
      },
      {
        id: 'jump',
        text: k('Press <kbd>Space</kbd> to jump.', 'Tap <b>⤴</b> to jump.'),
        event: 'jump',
      },
      {
        id: 'imp',
        text: k('A demon! Throw a Bible at it: <b>click</b> or press <kbd>Q</kbd> (it aims for you). Hit it again while it\'s dizzy, kick it with <kbd>E</kbd>, or jump on it.',
          'A demon! Tap <b>📖</b> to throw a Bible (it aims for you). Hit it again while it\'s dizzy, kick it with <b>✋</b>, or jump on it.'),
        enter: () => this.spawnImp(),
        tick: () => { if (this.imp && !this.imp.dead && !this.game.imps.includes(this.imp)) this.spawnImp(); }, // cleared away (fainted, repented)
        event: 'banish',
      },
      {
        id: 'help',
        text: k('Students with a yellow <b>!</b> need a hand (green dot on the map). Walk up and press <kbd>E</kbd>.', 'Students with a yellow <b>!</b> need a hand (green dot on the map). Walk up and tap <b>✋</b>.'),
        enter: () => this.findStudent(),
        tick: () => { if (!this.student || !this.student.need) this.findStudent(); },
        event: 'deed',
      },
      {
        id: 'ride',
        text: k('Hop on the bike next to you: walk up and press <kbd>E</kbd>. Cars, golf carts and scooters work the same way, and <kbd>E</kbd> gets you off.',
          'Hop on the bike next to you: walk up and tap <b>✋</b>. Cars, golf carts and scooters work the same way, and <b>✋</b> gets you off.'),
        enter: () => this.placeBike(),
        event: 'enterVehicle',
      },
      {
        id: 'sin',
        info: true,
        text: 'Careful out there: <b>sins</b> (knocking people down, ramming cars, bonking classmates with Bibles) raise your red <b>SIN ★</b> level, top right. More stars, more <b>Campus Safety</b> officers on your tail, like the police in a certain other game. Lose them, do a good deed (−1 ★), or <b>repent</b> at Placerita Bible Church or the cross on Prayer Hill.',
      },
      {
        id: 'missions',
        info: true,
        text: 'Yellow squares on the map are <b>missions</b>, blue rings at doors let you <b>go inside</b>, and professors 🎓 have office hours. ' + k('<kbd>Esc</kbd> pauses.', '<b>⏸</b> pauses.') + ' Go Mustangs!',
      },
    ];
    this.i = -1;
    this.el = $('tutorial');
    this.textEl = $('tut-text');
    this.stepEl = $('tut-step');
    this.nextBtn = $('tut-next');
    this.onNext = () => this.advance();
    this.onSkip = () => this.stop(false, true);
    this.nextBtn.addEventListener('click', this.onNext);
    $('tut-skip').addEventListener('click', this.onSkip);
    this.el.hidden = false;
    this.advance();
  }

  get step() { return this.steps[this.i]; }

  advance() {
    this.i++;
    if (this.i >= this.steps.length) { this.stop(true); return; }
    const s = this.step;
    this.infoT = 0;
    if (s.enter) s.enter();
    this.stepEl.textContent = `Tutorial ${this.i + 1}/${this.steps.length}`;
    this.textEl.innerHTML = s.text;
    this.nextBtn.hidden = !s.info;
    this.nextBtn.textContent = this.i === this.steps.length - 1 ? 'Finish' : 'Next';
    this.el.classList.remove('pop'); void this.el.offsetWidth; this.el.classList.add('pop');
    if (this.i > 0) this.game.audio.pickup();
  }

  on(name) {
    const s = this.step;
    if (s && s.event === name) setTimeout(() => this.step === s && this.advance(), 500);
  }

  update(dt) {
    const s = this.step;
    if (!s || this.game.state !== 'play') return;
    if (s.tick) s.tick(dt);
    if (s.check && s.check()) { s.check = null; setTimeout(() => this.step === s && this.advance(), 400); }
    if (s.info) { this.infoT += dt; if (this.infoT > 20) this.advance(); }
  }

  // ---------- step props ----------

  spawnImp() {
    const g = this.game, p = g.player;
    let x = p.x + p.fx * 12, z = p.z + p.fz * 12;
    if (g.world.colliders.pointBlocked(x, z, 1)) [x, z] = g.world.randomOpenSpot(Math.random, [p.x, p.z], 12, false);
    this.imp = new Imp(g, x, z, { tag: 'tutorial', speed: 2.4, gentle: true });
    g.imps.push(this.imp);
  }

  findStudent() {
    const g = this.game;
    let n = g.nearestNPC(40, (q) => !q.missionOwned && !q.isProf && !q.fromCar && q.state !== 'down' && (!q.need || q.need.type === 'help'));
    if (!n) {
      const p = g.player;
      const [x, z] = g.world.randomOpenSpot(Math.random, [p.x + p.fx * 8, p.z + p.fz * 8], 6, true);
      n = new NPC(g, x, z);
      g.npcs.push(n);
    }
    if (!n.need) n.randomizeNeed();
    if (n.need.type !== 'help') { n.clearNeed(); this.student = null; return; }
    this.student = n;
  }

  placeBike() {
    const g = this.game, p = g.player;
    const h = p.heading;
    const [x, z] = g.freeVehicleSpot('bike', p.x - Math.cos(h) * 2.2, p.z + Math.sin(h) * 2.2, h);
    this.bike = g.spawnVehicle('bike', x, z, h);
    this.bike.fromSave = true; // the reset button tidies it away like any extra vehicle
  }

  forgetVehicles() { this.bike = null; }

  blips() {
    const s = this.step;
    if (!s) return [];
    if (s.id === 'help' && this.student && this.student.need) return [{ x: this.student.x, z: this.student.z, color: '#7ee081' }];
    if (s.id === 'ride' && this.bike) return [{ x: this.bike.x, z: this.bike.z, color: '#7fd0ff' }];
    return [];
  }

  stop(done, skipped = false) {
    const g = this.game;
    this.nextBtn.removeEventListener('click', this.onNext);
    $('tut-skip').removeEventListener('click', this.onSkip);
    this.el.hidden = true;
    if (this.imp && !this.imp.dead) this.imp.flee();
    if (g.tutorial === this) g.tutorial = null;
    if (done || skipped) {
      const first = !g.save.tutorialDone;
      g.save.tutorialDone = true;
      if (done && first) {
        g.addCredits(50);
        g.hud.big('TUTORIAL DONE', '+50 Chapel Credits. Now go love your neighbor.', 'gold');
        g.audio.win();
      } else if (skipped) g.toast('Tutorial skipped. You can replay it from the pause menu.');
      g.persist();
    }
  }
}
