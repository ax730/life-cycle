// All game-feel numbers live here so they can be reused in another engine.
// REAL SCALE: 1 unit = 1 metre. Times are seconds, speeds metres/second.
// (Unreal uses centimetres: multiply lengths and speeds by 100.)
// What each food is worth to the player: steps toward the next life stage, and energy (0 to 1).
export const WORTH = { spider: { steps: 1, energy: .2 }, berry: { steps: 1, energy: .22 }, acorn: { steps: 2, energy: .35 }, squirrel: { steps: 4, energy: .85 }, egg: { steps: 2, energy: .5 }, algae: { steps: 1, energy: .4 }, tadpole: { steps: 1, energy: .45 }, gnat: { steps: 1, energy: .14 }, moth: { steps: 2, energy: .28 }, dragonfly: { steps: 3, energy: .45 }, cricket: { steps: 1, energy: .2 }, lizard: { steps: 2, energy: .45 }, frog: { steps: 3, energy: .6 }, seed: { steps: 1, energy: .2 }, mouse: { steps: 3, energy: .6 }, bird: { steps: 3, energy: .6 }, snake: { steps: 4, energy: .8 }, clover: { steps: 1, energy: .2 }, rabbit: { steps: 4, energy: .9 }, nectar: { steps: 1, energy: .22 }, mud: { steps: 1, energy: .15 }, caterpillar: { steps: 2, energy: .35 }, butterfly: { steps: 3, energy: .4 }, duck: { steps: 4, energy: .9 }, bat: { steps: 2, energy: .4 }, bass: { steps: 4, energy: .9 }, minnow: { steps: 2, energy: .4 }, larva: { steps: 2, energy: .4 } };
// Steps needed before each animal moves on.
export const NEED = { tadpole: 4, frog: 6, larva: 3, dragonfly: 5, snake: 6, lizard: 5, mouse: 5, bird: 6, hawk: 9, owl: 9, rabbit: 7, fox: 10, raven: 8, caterpillar: 4, butterfly: 5, duck: 7, bat: 10, bass: 6, minnow: 4, spider: 5, squirrel: 7 }; // food boxes of each animal. They show its health; filling them all once makes it grown and ready

export const T = {
  gravity: 9.81,
  // adult body length, nose to tail tip (frog: nose to rump)
  size: { spider: 0.025, frog: 0.08, tadpole: 0.045, hatchling: 0.012, larva: 0.042, larvaYoung: 0.014, dragonfly: 0.074, snake: 0.75, snakeYoung: 0.2, lizard: 0.155, lizardYoung: 0.05, mouse: 0.17, mouseYoung: 0.06, squirrel: 0.55, squirrelYoung: 0.2, sparrow: 0.16, wren: 0.12, robin: 0.25, hawk: 0.52, owl: 0.55, rabbit: 0.4, rabbitYoung: 0.13, fox: 1.05, foxYoung: 0.4, raven: 0.63, duck: 0.58, duckling: 0.16, bat: 0.24, bass: 0.24, bassYoung: 0.05, minnow: 0.07, minnowYoung: 0.02, butterfly: { adonis: 0.036, swallowtail: 0.08, admiral: 0.062 }, caterpillar: { adonis: 0.02, swallowtail: 0.045, admiral: 0.035 } },

  start: { frog: 11, tadpole: 26, larva: 12, dragonfly: 11, eggs: 3, snake: 5, lizard: 12, mouse: 10, bird: 12, hawk: 2, owl: 2, rabbit: 9, fox: 2, squirrel: 4, raven: 5, butterfly: 12, caterpillar: 9, duck: 7, bat: 5, bass: 4, minnow: 14 },
  max: { frog: 16, tadpole: 40, larva: 18, dragonfly: 16, eggs: 5, snake: 8, lizard: 17, mouse: 15, bird: 16, hawk: 3, owl: 3, rabbit: 12, fox: 5, squirrel: 7, raven: 5, butterfly: 17, caterpillar: 15, duck: 12, bat: 8, bass: 6, minnow: 20 },
  min: { frog: 4, tadpole: 10, larva: 5, dragonfly: 6, snake: 3, lizard: 8, mouse: 9, bird: 8, hawk: 2, owl: 2, rabbit: 7, fox: 1, squirrel: 3, raven: 5, butterfly: 8, caterpillar: 7, duck: 2, bat: 4, bass: 3, minnow: 8 },
  energyDrain: 1 / 170,

  eggs: { hatchTime: 45, hatchlings: 14 },
  tadpole: { speed: 0.2, burst: 0.6, eatRate: 0.6, growPerAlgae: 0.05, reach: 0.11, seeRange: 0.4, seeStalker: 0.07 },
  frog: {
    crawl: 0.13, swim: 0.55, hopForward: [1.1, 1.5], hopUp: [1.3, 1.2], charge: 0.75,
    tongueRange: 0.34, tongueTime: 0.11, tongueCooldown: 0.7, aimCone: 0.26,
    aiLunge: 1.0, aiWindup: 0.35, aiCooldown: 5, aiError: 0.03, mealsToBreed: 2, babyScale: 0.35,
  },
  larva: { crawl: 0.11, jet: 0.75, jetCooldown: 1.6, strikeRange: 0.09, strikeCone: 0.6, strikeTime: 0.09, sense: 0.9, aiHit: 0.6, aiRest: 40, mealsToClimb: 3, climbTime: 6 },
  snake: { notice: 1.7, speed: 0.42, burst: 0.95, sense: 4, strikeRange: 0.24, strikeFull: 0.36, aiHit: 0.6, aiRest: 70, hunger: 0.42 },
  lizard: { walk: 0.3, run: 1.15 },
  mouse: { walk: 0.4, run: 1.5 },
  bird: { speed: 4.2, dash: 8, hop: 0.45 },
  hawk: { speed: 7, dive: 14, sense: 40, aiHit: 0.55, aiRest: 80, noticed: 0.3 },
  owl: { speed: 6, dive: 12, sense: 40, aiHit: 0.6, aiRest: 80, noticed: 0.12 }, // silent, so prey rarely hears it
  rabbit: { hop: 0.75, run: 4.6 },
  squirrel: { walk: 0.85, run: 4.6, climb: 1.15, climbRun: 2.7, leap: 4.2 }, // climbs and runs along branches; leap is its speed through the air
  fox: { trot: 1.5, stalk: 0.75, run: 5.4, sense: 26, aiHit: 0.62, aiRest: 75 },
  raven: { speed: 7.5, dive: 10, sense: 40, aiHit: 0.5, aiRest: 70, noticed: 0.3 },
  butterfly: { speed: 2, dash: 3.6 },
  caterpillar: { crawl: 0.12, change: 7 },
  duck: { swim: 0.55, rush: 1.1, walk: 0.4, run: 1.2, fly: 9, dash: 14 },
  bat: { speed: 4.2, dash: 7 },
  bass: { swim: 0.42, dash: 1.5, aiHit: 0.5, aiRest: 70 },
  minnow: { swim: 0.3, dash: 0.95 },
  // HUNTING: how fast wild hunters get hungry again (1 = as slowly as at first), and how much they like what they rarely caught (lower = more tempting)
  hunt: { often: 1.8, likes: { minnow: 0.3, bass: 0.3, lizard: 0.55, duck: 0.8, squirrel: 0.8 } },
  // how fast YOU go compared with a wild animal out for a walk; holding C makes you creep
  you: { walk: 1.6, creep: 0.5, snakeFar: 2.1 },
  // HOT ZONES: seconds each of the five busy places (pond, boulder pile, wildflower patch, fallen giant, seep) has its turn, and the share of visitors it pulls in
  zones: { every: 150, pull: .55 },
  // PACING: seconds between things happening near the player, and the breather after being hunted
  pace: { every: 60, calm: 35 },
  dragonfly: { speed: 3.5, dash: 9, grab: 0.1, gnatsToBreed: 5 },
};
