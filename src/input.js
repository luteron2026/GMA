// Keyboard + touch input, mapped to the same small set of actions.
//
// 'throw' is the "main button": Space, a click, Q or J. Vehicles (horn, chopper climb, forks,
// tank shell) and the sports read it. On foot it splits in two: Space jumps ('jump') and a
// click, Q or J throws a Bible ('bible').

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  Space: ['throw', 'jump'], KeyQ: ['throw', 'bible'], KeyJ: ['throw', 'bible'],
  KeyE: 'action', KeyF: 'action', Enter: 'action',
  ShiftLeft: 'sprint', ShiftRight: 'sprint', KeyK: 'sprint',
  Escape: 'pause', KeyP: 'pause',
  KeyM: 'mute',
  KeyC: 'camera',
  KeyT: 'chat', Slash: 'chat',
};
const actionsOf = (v) => (Array.isArray(v) ? v : [v]);

export class Input {
  constructor() {
    this.down = new Set();
    this.pressed = new Set();
    this.joy = { x: 0, y: 0, active: false };
    this.touchButtons = new Set();
    this.isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

    const typing = (e) => e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA');
    addEventListener('keydown', (e) => {
      const a = KEYMAP[e.code];
      if (!a || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Space' || e.code === 'Slash' || e.code.startsWith('Arrow')) e.preventDefault();
      for (const x of actionsOf(a)) {
        if (!this.down.has(x)) this.pressed.add(x);
        this.down.add(x);
      }
    });
    addEventListener('keyup', (e) => {
      const a = KEYMAP[e.code];
      if (a) for (const x of actionsOf(a)) this.down.delete(x);
    });
    addEventListener('blur', () => { this.down.clear(); this.touchButtons.clear(); });
  }

  bindCanvas(canvas) {
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0 && !this.isTouch) { this.pressed.add('throw'); this.pressed.add('bible'); }
    });
  }

  bindTouch(root) {
    const stick = root.querySelector('#joystick');
    const knob = root.querySelector('#joystick .knob');
    let pid = null, cx = 0, cy = 0;
    const R = 50;
    const move = (e) => {
      let dx = e.clientX - cx, dy = e.clientY - cy;
      const d = Math.hypot(dx, dy);
      if (d > R) { dx = (dx / d) * R; dy = (dy / d) * R; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.joy.x = dx / R;
      this.joy.y = dy / R;
    };
    stick.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      pid = e.pointerId;
      stick.setPointerCapture(pid);
      const r = stick.getBoundingClientRect();
      cx = r.left + r.width / 2; cy = r.top + r.height / 2;
      this.joy.active = true;
      move(e);
    });
    stick.addEventListener('pointermove', (e) => { if (e.pointerId === pid) move(e); });
    const end = (e) => {
      if (e.pointerId !== pid) return;
      pid = null;
      this.joy.active = false; this.joy.x = this.joy.y = 0;
      knob.style.transform = '';
    };
    stick.addEventListener('pointerup', end);
    stick.addEventListener('pointercancel', end);

    for (const btn of root.querySelectorAll('[data-action]')) {
      const acts = btn.dataset.action.split(' '); // one button can do several things ("throw bible")
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        btn.setPointerCapture(e.pointerId);
        for (const a of acts) {
          if (!this.touchButtons.has(a)) this.pressed.add(a);
          this.touchButtons.add(a);
        }
        btn.classList.add('on');
      });
      const up = () => { for (const a of acts) this.touchButtons.delete(a); btn.classList.remove('on'); };
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
    }
  }

  isDown(a) { return this.down.has(a) || this.touchButtons.has(a); }
  wasPressed(a) { return this.pressed.has(a); }

  // -1..1 (positive = forward)
  get forward() {
    let v = (this.isDown('up') ? 1 : 0) - (this.isDown('down') ? 1 : 0);
    if (this.joy.active) v += -this.joy.y;
    return Math.max(-1, Math.min(1, v));
  }

  // -1..1 (positive = right)
  get turn() {
    let v = (this.isDown('right') ? 1 : 0) - (this.isDown('left') ? 1 : 0);
    if (this.joy.active) v += this.joy.x;
    return Math.max(-1, Math.min(1, v));
  }

  // Let go of everything (e.g. when the chat box takes the keyboard)
  releaseAll() { this.down.clear(); this.pressed.clear(); }

  endFrame() { this.pressed.clear(); }
}
