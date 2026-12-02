// Professors walking between the academic buildings. All of them are made up.
// Walk up and press E to chat (office hours: a few Chapel Credits now and then).
// Running one over or bonking one with a Bible is a bigger sin than doing it to a student.

import { NPC } from './npcs.js';
import { dressProfessor, makeLabel, randomLook } from './models.js';

export const PROFS = [
  {
    name: 'Dr. Ezra Whitlock', subject: 'Old Testament', hair: 0xd9d9d9, beard: true, blazer: 0x5a4632, tie: 0x7a1f2b, carry: 'books',
    lines: ['"Leviticus is a page-turner if you read it in Hebrew. And slowly. And twice."',
      '"Remember: the minor prophets are only minor in length."',
      '"I assigned all of Chronicles. Both of them. You\'re welcome."'],
  },
  {
    name: 'Dr. Miriam Castellanos', subject: 'Biology', hair: 0x2b1d12, longHair: true, blazer: 0x3f6e4a, carry: 'case',
    lines: ['"Fearfully and wonderfully made. Now label all 206 bones."',
      '"The mitochondria is the powerhouse of the cell. You will see that on the exam. Again."',
      '"Lab coats on, phones away, and nobody name the frog."'],
  },
  {
    name: 'Prof. Gideon Marsh', subject: 'New Testament Greek', hair: 0x8a8a8a, blazer: 0x1b2a4a, tie: 0xc9a227, carry: 'books',
    lines: ['"Quick: parse λύω. ...I\'ll take that blank stare as a present active indicative."',
      '"The aorist is not a tense, it\'s a lifestyle."',
      '"Every word in the Greek New Testament has 400 forms. Learn them all by Friday."'],
  },
  {
    name: 'Dr. Ruth Okafor', subject: 'History', hair: 0x111111, longHair: true, blazer: 0x7a1f2b, carry: 'case',
    lines: ['"Those who don\'t study history are doomed to retake my class."',
      '"Fun fact: the Reformation started with someone posting on a door. Early social media."',
      '"Bring a pen to the midterm. And a second pen. Luther had a quill."'],
  },
  {
    name: 'Prof. Silas Hartley', subject: 'Music', hair: 0xc9a25a, blazer: 0x2b2b2b, tie: 0x1f3a6e, carry: 'books',
    lines: ['"Choir practice is at seven. Bring your voice and leave your vibrato."',
      '"Bach signed his work Soli Deo Gloria. You may sign your theory homework the same way, if it\'s done."',
      '"Doxology in four-part harmony. Tenors, I\'m looking at you."'],
  },
  {
    name: 'Dr. Lydia Brennan', subject: 'English', hair: 0x8a3b1d, longHair: true, blazer: 0x6d6d78, carry: 'books',
    lines: ['"Your thesis statement should be shorter than your thesis."',
      '"C.S. Lewis wrote seven Narnia books. I just want one five-page paper."',
      '"Never use \'utilize\'. Use \'use\'. Utilize that advice."'],
  },
  {
    name: 'Dr. Amos Kettering', subject: 'Theology', hair: 0xf2f2f2, beard: true, blazer: 0x4d4033, tie: 0x3f6e4a, carry: 'case',
    lines: ['"Supralapsarian or infralapsarian? Discuss. You have until chapel."',
      '"Sola Scriptura, sola fide, and sola don\'t-be-late-to-my-class."',
      '"Systematic theology, chapter 47. Bring snacks."'],
  },
  {
    name: 'Prof. Naomi Vance', subject: 'Business', hair: 0x4a2f1b, longHair: true, blazer: 0x1f3a6e, carry: 'case',
    lines: ['"Proverbs is the best business book ever written. And it\'s free in your dorm."',
      '"Profit margins, prayer margins: always leave some room."',
      '"Your case study is due Thursday. The case is: why isn\'t it done yet?"'],
  },
];

// Where professors walk between: the academic side of campus
const ROUNDS = ['library', 'biblical', 'music', 'education', 'king', 'business', 'humanities', 'communication', 'chapelDoor', 'grill', 'reece', 'quad'];

export class Professor extends NPC {
  constructor(game, x, z, def) {
    const look = { ...randomLook(), hair: def.hair, shirt: def.blazer, pants: 0x3a3a40, longHair: !!def.longHair };
    super(game, x, z, look);
    dressProfessor(this.mesh, def);
    this.isProf = true;
    this.def = def;
    this.speed = 1.0 + Math.random() * 0.4; // unhurried; class can't start without them
    this.talkCd = 0;
    this.lineIdx = Math.floor(Math.random() * def.lines.length);
    // Name tag, only shown up close
    this.tag = makeLabel(def.name, def.subject, { width: 2.8, bg: 'rgba(122,31,43,0.88)' });
    this.tag.position.y = 2.6;
    this.tag.visible = false;
    this.mesh.add(this.tag);
  }

  pickTarget() {
    const w = this.game.world;
    const key = ROUNDS[Math.floor(Math.random() * ROUNDS.length)];
    if (w.places[key]) this.home = w.places[key];
    this.target = w.randomOpenSpot(Math.random, this.home, 14);
  }

  update(dt) {
    super.update(dt);
    this.talkCd = Math.max(0, this.talkCd - dt);
    const c = this.game.camera.position;
    this.tag.visible = this.visible && this.state !== 'down' && Math.hypot(c.x - this.x, c.z - this.z) < 20;
  }

  talk() {
    const g = this.game, d = this.def;
    const line = d.lines[this.lineIdx++ % d.lines.length];
    // Face whoever's talking to them
    this.heading = Math.atan2(g.player.x - this.x, g.player.z - this.z);
    this.idle = 3;
    this.target = null;
    if (this.talkCd <= 0) {
      this.talkCd = 90;
      g.addCredits(5);
      g.toast(`🎓 <b>${d.name}</b>: ${line} <i>(Office hours: +5 Chapel Credits)</i>`);
      g.audio.pickup();
    } else g.toast(`🎓 <b>${d.name}</b>: ${line}`);
  }
}
