// Sins and the Campus Safety officers they bring, GTA style: every sin raises your SIN level
// (0-5 stars). The higher it is, the more officers come after you, and the faster and tougher
// they get. It wears off once you've gone a while without sinning and shaken them off; a good
// deed knocks off a star, and repenting at Placerita Bible Church or the cross on Prayer
// Hill clears it all.
//
// stars: how much the SIN level goes up (worse sins, more stars)
// credits: Chapel Credits it costs
// cd: seconds before the same sin counts again (so one fender bender isn't five)

export const SINS = {
  scare: {
    name: 'Reckless driving', stars: 0.5, credits: 5, cd: 3,
    lines: ['Love thy neighbor. Brake for pedestrians!', 'That was close. Your RA felt it spiritually.', 'Students are not speed bumps!', 'Whoa! Watch the crosswalk, Mario Andretti.'],
  },
  crash: {
    name: 'Fender bender (no note left)', stars: 1, credits: 10, cd: 4,
    lines: ['You dented someone\'s car. "Thou shalt not... tailgate?"', 'Crunch. That driver is praying for you now. Not in the good way.', 'Their bumper sticker said "Honk if you love Jesus." You did not honk.'],
  },
  bonk: {
    name: 'Bible-thumping a classmate', stars: 1, credits: 10, cd: 1.5,
    lines: ['You were supposed to read it TO them, not throw it AT them.', 'Bonk! "The word of God is sharper than any two-edged sword" was not a dare.', 'Ow! That was a study Bible. With the maps.'],
  },
  bonkProf: {
    name: 'Bible-thumping a professor', stars: 2, credits: 20, cd: 1.5,
    lines: ['You hit a professor with a Bible. Your GPA felt that.', '"See me after class." (Uh oh.)', 'That professor wrote one of the footnotes in that Bible.'],
  },
  hit: {
    name: 'Ran over a classmate', stars: 2, credits: 25, cd: 2,
    lines: ['You knocked a student flat. They\'ll be fine. Your conscience won\'t.', '"Love your neighbor" does not mean "tap your neighbor with a sedan."', 'A student went down. Somewhere, a dean just sat up in bed.'],
  },
  hitOfficer: {
    name: 'Ran over a Campus Safety officer', stars: 1, credits: 15, cd: 2,
    lines: ['That officer was just doing their job. Now they\'re doing paperwork about you.', 'You flattened Campus Safety. The guard shack has your plate number.', '"Resisting a golf-cart-based authority" is going in your file.'],
  },
  hitProf: {
    name: 'Ran over a professor', stars: 3, credits: 40, cd: 2,
    lines: ['You flattened a professor. Tenure won\'t protect you from this.', 'A professor is down. So is your chance of an A.', 'The professor\'s grading pen went flying. So did your reputation.'],
  },
};

// How many Campus Safety officers hunt you at each SIN level, and how quickly they show up
export const OFFICERS_AT = [0, 2, 4, 6, 8, 11];
export const SPAWN_EVERY = [3, 2.2, 1.9, 1.6, 1.3, 1.0];
