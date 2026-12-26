// One short line that explains why something you would expect is not happening, or what you need to do.
// Every animal and every hunter and prey pair must be covered here; selftest.js checks that.
import { NEED } from './tuning.js';
import { nameOf } from './sim.js';

export const DIET = { spider: ['gnat', 'moth', 'firefly', 'butterfly', 'dragonfly'], tadpole: ['algae'], squirrel: ['acorn', 'seed', 'berry'], hawk: ['duck', 'mouse', 'rabbit', 'squirrel', 'snake', 'lizard', 'frog', 'bird'], owl: ['duck', 'bat', 'mouse', 'rabbit', 'squirrel', 'snake', 'lizard', 'frog', 'bird', 'bass'], bass: ['minnow', 'tadpole', 'larva'], minnow: ['algae', 'gnat'], rabbit: ['clover'], fox: ['egg', 'berry', 'duck', 'squirrel', 'rabbit', 'mouse', 'bird', 'frog', 'bass'], duck: ['algae', 'seed', 'acorn', 'tadpole'], bat: ['gnat', 'moth'], raven: ['seed', 'berry', 'cricket', 'egg', 'mouse', 'lizard', 'frog', 'minnow'], caterpillar: ['leaf'], butterfly: ['nectar', 'mud'], frog: ['gnat', 'moth', 'firefly', 'dragonfly', 'butterfly'], larva: ['tadpole'], dragonfly: ['gnat'], snake: ['egg', 'cricket', 'squirrel', 'rabbit', 'duck', 'frog', 'lizard', 'mouse', 'bird'], bird: ['seed', 'berry', 'cricket', 'caterpillar', 'butterfly', 'spider'], lizard: ['cricket', 'caterpillar', 'butterfly'], mouse: ['seed', 'acorn', 'berry', 'cricket'] };
const MANY = { tadpole: 'Tadpoles', frog: 'Frogs', larva: 'Dragonfly larvae', dragonfly: 'Dragonflies', snake: 'Snakes', lizard: 'Lizards', mouse: 'Mice', bird: 'Songbirds', hawk: 'Hawks', owl: 'Owls', rabbit: 'Rabbits', fox: 'Foxes', raven: 'Ravens', caterpillar: 'Caterpillars', butterfly: 'Butterflies', duck: 'Ducks', bat: 'Bats', bass: 'Small bass', minnow: 'Minnows', spider: 'Garden spiders', squirrel: 'Fox squirrels' };
const FOOD = { squirrel: 'acorns, seeds and berries', bass: 'minnows, tadpoles and dragonfly larvae', minnow: 'water plants, and gnats that fall on the water', duck: 'water plants, seeds, acorns and tadpoles', bat: 'gnats and moths', caterpillar: 'the leaves of your own plant', butterfly: 'nectar from flowers', raven: 'seeds, berries, crickets, eggs, mice, lizards, frogs and minnows', rabbit: 'clover', fox: 'rabbits, squirrels, mice, birds, ducks, frogs, small bass, eggs and berries', tadpole: 'green plants', hawk: 'mice, rabbits, squirrels, snakes, lizards, frogs, birds and ducklings', owl: 'mice, rabbits, squirrels, snakes, lizards, frogs, birds, bats, ducklings and small bass', frog: 'gnats, moths, fireflies, dragonflies and butterflies', larva: 'tadpoles', dragonfly: 'gnats', snake: 'frogs, crickets, mice, lizards, birds, eggs, and young rabbits, squirrels and ducklings', bird: 'seeds, berries, crickets, caterpillars and butterflies', lizard: 'crickets, caterpillars and butterflies', mouse: 'seeds, acorns, berries and crickets', spider: 'gnats, moths, fireflies and butterflies that fly into its web' };
const HOSTS = { adonis: 'horseshoe vetch', swallowtail: 'wild carrot', admiral: 'wood nettle' };
const CLICK = { squirrel: 'click a dot to eat', bass: 'click a coloured dot to hunt it', minnow: 'click a green or pale dot to eat', duck: 'click a green or pale dot to eat', bat: 'click a pale dot to catch an insect', caterpillar: 'click a green dot to eat that leaf', butterfly: 'click a pink dot to drink from a flower', raven: 'click a dot to fly there and eat', rabbit: 'click a green dot to eat clover', fox: 'click a coloured dot to hunt that animal', tadpole: 'click a green dot to eat', frog: 'click a pale or blue dot to catch an insect', larva: 'click a yellow dot to hunt a tadpole', dragonfly: 'click a pale dot to catch a gnat', snake: 'click a green dot to hunt', lizard: 'click a pale dot to catch a cricket', mouse: 'click a pale dot to eat', bird: 'click a pale dot to eat', hawk: 'click a coloured dot to dive on that animal', owl: 'click a coloured dot to dive on that animal', spider: 'click the dot on your web to catch it' };
const NEAR = { duck: 1.2, bird: 2, lizard: .6, raven: 6, fox: 5, hawk: 9, owl: 9, snake: 1, larva: .3, frog: .7, bass: 1 }; // how close a hunter must be before you would expect it to act
const low = s => s[0].toLowerCase() + s.slice(1);

export const eats = (a, b) => DIET[a]?.includes(b);
export const hunters = kind => Object.keys(DIET).filter(h => eats(h, kind));

// Why is this hunter not coming for me?
export function whyNot(h, me, sim, grace) {
  const e = sim.env, n = h.kind === 'larva' ? 'larva' : h.kind, full = h.cool > 0 && h.ate !== undefined && sim.t - h.ate < 90;
  if (me.safe && grace > 0) return 'You are safe for a few seconds, so nothing can hunt you yet';
  if (h.hib) return `This ${n} is asleep for the winter`;
  if (me.kind === 'spider' && h.kind === 'bird') return h.aim === me ? 'A songbird is coming for you. Press Space to drop down on a thread' : 'Songbirds pick spiders off their webs. If one comes for you, press Space to drop down';
  const air = h.kind === 'hawk' || h.kind === 'owl' || h.kind === 'raven', All = MANY[h.kind];
  if (air && e.raining) return All + ' don\'t hunt in the rain';
  if ((h.kind === 'hawk' || h.kind === 'raven') && e.dark) return All + ' sleep at night. They hunt by day';
  if (h.kind === 'owl' && !e.dark) return 'Owls sleep by day. They hunt at night';
  if (air && (h.prey === me || h.aim === me)) return (h.kind === 'owl' ? 'An owl' : 'A ' + h.kind) + ' is hunting you. ' + ({ frog: 'Dive under water', bird: 'Take off', bat: 'Keep moving', bass: 'Swim deeper', minnow: 'Swim deeper', duck: me.state === 'swim' ? 'Click anywhere to dive' : 'Get to the water' }[me.kind] || (me.kind === 'squirrel' ? me.on ? 'Stay in the tree' : 'Run up a tree' : 'Run to a bush'));
  if (air && me.kind === 'bird' && me.state !== 'ground') return All + ' catch birds on the ground. You are too quick for it up here';
  if (h.kind === 'bass') return me.climb ? 'You are out of the water. The bass can\'t reach you' : sim.inReeds(me) ? 'You are safe in the reeds. The bass can\'t get at you there' : h.prey === me ? 'A small bass is hunting you. Dart away, or hide in the reeds' : e.season === 3 ? 'Bass hardly eat in winter' : full ? 'This bass has just eaten. It isn\'t hungry' : h.cool > 3.01 /* it looks around every 3 seconds; longer is a rest after a miss */ ? 'This bass just missed or gave up. It needs a moment before it tries again' : 'The bass hasn\'t noticed you yet. Careful';
  if ((me.kind === 'bass' || me.kind === 'minnow') && h.prey !== me && sim.hidden(me)) return e.season === 3 ? 'You are safe under the ice' : me.kind === 'minnow' && sim.inReeds(me) ? `You are safe in the reeds. The ${n} can't reach you there` : `You are deep enough. The ${n} can't reach you`;
  if (h.kind === 'bird' || h.kind === 'lizard') {
    const who = h.kind === 'bird' ? 'songbird' : 'lizard'; if (me.climb) return 'Nothing notices a chrysalis. You are safe';
    if (e.raining || e.dark) return `${h.kind === 'bird' ? 'Songbirds' : 'Lizards'} don't hunt ${e.raining ? 'in the rain' : 'at night'}`;
    if (h.prey === me) return `A ${who} is hunting you. ` + (me.kind === 'butterfly' ? 'Stay in the air' : 'Hold still');
    if (me.kind === 'butterfly' && me.state !== 'perch') return `The ${who} can only catch you when you land`;
    if (me.kind === 'caterpillar' && me.still > 1.5) return `You are holding still, so the ${who} can't make you out`;
    if (full) return `This ${who} has just eaten. It isn't hungry`;
    if (h.cool > 0) return `This ${who} just missed or gave up. It needs a moment before it tries again`;
    return `The ${who} hasn't noticed you yet. Careful`;
  }
  if (h.kind === 'fox' && e.raining) return 'Foxes lie down and wait out the rain';
  if (h.kind === 'fox' && (h.prey === me || h.aim === me)) return 'A fox is hunting you. ' + ({ frog: 'Jump into the water', bird: 'Take off', bat: 'Keep moving', bass: 'Swim deeper', minnow: 'Swim deeper', duck: me.state === 'swim' ? 'Click anywhere to dive' : 'Get to the water' }[me.kind] || (me.kind === 'squirrel' ? me.on ? 'Stay in the tree' : 'Run up a tree' : 'Run to a bush'));
  if (me.kind === 'squirrel' && (me.on || me.fling)) return `You are safe in the tree. The ${n} can't get at you there`;
  if (h.kind === 'fox' && me.kind === 'bird' && me.state !== 'ground') return 'Foxes catch birds on the ground. You are out of reach up here';
  if (h.kind === 'fox' && sim.hidden(me)) return me.kind === 'frog' ? 'The fox can\'t reach you in the water' : 'You are safe by the bush. The fox can\'t get in there';
  if (h.kind === 'snake' && ((['rabbit', 'squirrel'].includes(me.kind) && me.grow >= .35) || (me.kind === 'duck' && me.grow >= .6))) return 'You are too big for a snake. It only takes the young';
  if (h.kind === 'snake' && ['tadpole', 'minnow'].includes(me.kind) && !sim.snakeCan(me)) return 'The snake can\'t reach you this deep';
  if (h.kind === 'snake' && e.raining) return 'Snakes don\'t hunt in the rain';
  if (h.kind === 'snake' && e.dark) return 'Snakes rest at night. They hunt by day';
  if (h.kind === 'snake' && me.kind === 'bird' && me.state !== 'ground') return 'Snakes only catch birds on the ground. You are out of reach up here';
  if (h.kind === 'snake' && h.prey === me && h.stalking > .5) return 'A snake is stalking you. Move away before it strikes';
  if (h.prey === me || h.aim === me) return `This ${n} is hunting you. Get away`;
  if (full) return `This ${n} has just eaten. It isn't hungry`;
  if (h.cool > 0) return `This ${n} just struck or gave up. It needs a moment before it tries again`;
  if (h.kind === 'snake' && me.kind === 'frog' && me.pos.y < -.05) return 'The snake can\'t reach you under water';
  if (h.kind === 'frog' && me.pos.y > h.pos.y + .5) return 'You are too high for this frog to reach';
  if (h.kind === 'frog' && h.state !== 'sit') return 'Frogs only strike when they sit still';
  if (h.kind === 'snake' && me.kind === 'mouse' && sim.cover(me.pos).d < .05) return 'You are safe in the bush. Snakes can\'t find you there';
  if (me.kind === 'duck' && me.dive > 0) return `You are under water, where the ${n} can't reach you`;
  if (me.kind === 'duck' && air && me.grow >= .6) return `You are too big for this ${n}. It only takes ducklings`;
  if (me.kind === 'duck' && h.kind === 'fox' && me.state === 'swim') return 'The fox can\'t reach you on the water';
  if (me.kind === 'bat' && me.state === 'hang') return `You are safe under the branch. The ${n} won't find you there`;
  if (air && me.up) return `The ${n} can't get at you while you climb`;
  if (air && sim.hidden(me)) return me.kind === 'frog' ? `The ${n} can't reach you under water` : `You are safe by the bush. The ${n} can't get at you there`;
  if (h.climb) return 'This larva is done hunting. It is climbing out to grow wings';
  return h.kind === 'snake' && me.kind === 'frog' ? 'The snake hasn\'t noticed you yet. Careful, it goes for animals that sit still' : `The ${n} hasn't noticed you yet. Careful`;
}

// What happens between me and an animal I clicked that is not on my menu
export function relation(me, o) {
  if (o.kind === 'clutch') { const whose = nameOf({ kind: o.of, coat: o.coat }); return !eats(me.kind, 'egg') ? `${MANY[me.kind]} don't eat eggs. You need ${FOOD[me.kind]}` : o.mom === me ? 'These are your own eggs. Leave them to hatch' : me.kind === 'fox' && (o.of === 'raven' || o.of === 'bird') ? 'This nest is too high for a fox. Snakes and ravens can reach it' : `These are ${o.of === 'duck' ? 'duck' : whose} eggs, but you have eaten enough for now`; }
  if (me.kind === 'snake' && ((['rabbit', 'squirrel'].includes(o.kind) && o.grow >= .35) || (o.kind === 'duck' && o.grow >= .6))) return `A grown ${o.kind} is too big for a snake. Only the young are small enough`;
  if (me.kind === o.kind) return `That is another ${nameOf(o)}. ${MANY[me.kind]} don't eat each other`;
  if (eats(me.kind, o.kind)) return o.hib ? `This ${nameOf(o)} is asleep on the pond bottom, out of reach` : o.climb ? 'It is climbing out of the water, out of reach' : `${MANY[me.kind]} do eat ${low(MANY[o.kind])}, but this one is out of reach`;
  if (eats(o.kind, me.kind)) return `${MANY[o.kind]} eat ${low(MANY[me.kind])}. Keep away`;
  return `${MANY[me.kind]} don't eat ${low(MANY[o.kind])}. You need ${FOOD[me.kind]}`;
}

// What an animal is doing, for the label when you point at it
export function doing(o, sim) {
  const e = sim.env, full = o.cool > 0 && o.ate !== undefined && sim.t - o.ate < 90, nest = o.rear === 'tend' && o.fam?.nest; if (nest && !nest.gone && !nest.hatched) return o.asleep ? 'asleep on its eggs' : 'sitting on its eggs'; if (o.hib) return 'asleep for the winter'; if (o.asleep) return o.rest || ['bass', 'tadpole', 'frog', 'caterpillar', 'lizard'].includes(o.kind) ? { fox: 'asleep under a bush', mouse: 'asleep in its bush', rabbit: 'asleep in its bush', snake: 'asleep under cover', lizard: 'asleep under cover', frog: 'asleep among the plants', bass: 'asleep under a lily pad', tadpole: 'asleep among the water plants' }[o.kind] || 'asleep' : 'going to sleep'; if (o.eggs || o.forage?.type === 'egg') return 'going to steal eggs';
  if (o.kind === 'snake') return o.up ? (o.up.way < 0 ? 'climbing down' : 'climbing') : e.raining ? 'sheltering from the rain' : e.dark ? 'resting for the night' : o.prey ? (o.stalking > .5 ? 'stalking' : 'hunting') : o.watch ? 'watching something' : full ? 'full, not hungry' : o.goal ? 'looking for food' : 'basking';
  if (o.kind === 'butterfly') return o.munch > 0 ? (o.at?.type === 'mud' ? 'sipping minerals from the mud' : 'drinking nectar') : o.state === 'perch' ? (e.raining ? 'waiting out the rain' : e.dark ? 'asleep for the night' : 'warming its wings') : 'looking for flowers';
  if (o.kind === 'caterpillar') return o.climb ? 'changing into a butterfly' : o.munch > 0 ? 'eating' : 'on its plant';
  if (o.kind === 'bass') return o.munch > 0 ? 'swallowing' : o.lunge ? 'lunging' : o.prey ? 'hunting' : e.season === 3 ? 'resting under the ice' : full ? 'full, not hungry' : 'looking for prey';
  if (o.kind === 'minnow') return o.fear > 0 ? 'darting away' : e.season === 3 ? 'resting under the ice' : 'feeding with its school';
  if (o.kind === 'duck') return o.dive > 0 ? 'diving' : o.state === 'fly' ? 'flying' : o.munch > 0 ? 'feeding' : e.dark ? 'asleep among the reeds' : o.grow < 1 ? 'following its mother' : o.state === 'swim' ? 'swimming' : 'looking for seeds';
  if (o.kind === 'bat') return o.state === 'hang' ? (e.dark && e.raining ? 'waiting out the rain' : 'asleep, hanging under a branch') : 'hunting insects by sound';
  if (o.kind === 'raven') return o.munch > 0 ? 'eating' : o.state === 'perch' ? (e.raining ? 'waiting out the rain' : e.dark ? 'asleep for the night' : 'watching from its tree') : o.state === 'ground' ? 'looking for food on foot' : o.prey ? 'hunting' : o.forage ? 'looking for food' : 'flying with its group';
  if (o.kind === 'squirrel') return o.nurse > 0 ? 'waiting in the nest' : o.nested ? 'asleep in its nest of leaves' : o.fear > 0 ? (o.on ? 'keeping still up here' : 'running for a tree') : o.fling ? 'leaping' : o.munch > 0 ? 'eating' : o.carry ? 'looking for a place to bury its acorn' : o.dig > 0 ? 'digging' : o.on ? (o.speed > .2 ? 'climbing' : 'resting on its branch') : 'looking for food';
  if (o.kind === 'rabbit') return o.fear > 0 ? 'running for cover' : o.munch > 0 ? (e.season === 3 ? 'eating twigs and buds' : 'eating clover') : o.out ? (e.season === 3 ? 'looking for twigs and buds' : 'looking for clover') : 'resting by its bush';
  if (o.kind === 'fox') return o.munch > 0 ? 'eating' : o.leap ? 'pouncing' : o.prey ? 'hunting' : o.rest ? (e.raining ? 'waiting out the rain' : 'resting') : 'looking for food';
  if (o.kind === 'owl') return o.munch > 0 ? 'eating' : o.state === 'perch' ? (e.raining ? 'waiting out the rain' : !e.dark ? 'asleep for the day' : 'listening from its tree') : o.prey ? 'hunting' : 'flying without a sound';
  if (o.kind === 'hawk') return o.munch > 0 ? 'eating' : o.state === 'perch' ? (e.raining ? 'waiting out the rain' : e.dark ? 'asleep for the night' : 'watching from its tree') : o.prey ? 'hunting' : 'soaring';
  if (o.kind === 'bird') return o.song > 0 ? 'singing' : o.munch > 0 ? 'eating' : o.state === 'fly' ? 'flying' : o.state === 'perch' ? (e.raining ? 'waiting out the rain' : e.dark ? 'asleep for the night' : 'resting') : 'looking for food';
  if (o.kind === 'mouse') return o.fear > 0 ? 'running for cover' : o.munch > 0 ? 'eating' : o.out ? 'looking for seeds' : 'hiding in its bush';
  if (o.kind === 'lizard') return o.fear > 0 ? 'running away' : e.raining ? 'sheltering from the rain' : e.dark ? 'resting for the night' : o.bug ? 'chasing a cricket' : 'basking';
  if (o.kind === 'frog') return o.wind > 0 ? 'about to strike' : o.state === 'swim' ? 'swimming' : o.state === 'air' ? 'leaping' : 'waiting for insects';
  if (o.kind === 'dragonfly') return o.state === 'perch' ? (e.raining ? 'waiting out the rain' : e.dark ? 'resting for the night' : 'resting') : o.goal?.k ? 'hunting gnats' : 'flying';
  if (o.kind === 'larva') return o.climb ? 'climbing out to grow wings' : e.season === 3 ? 'resting under the ice' : full ? 'full, not hungry' : 'waiting for a tadpole';
  return o.burst ? 'fleeing' : 'feeding';
}

const DAY = new Set(['hawk', 'raven', 'bird', 'duck', 'snake', 'lizard', 'dragonfly']), WET = { hawk: 'hunt', owl: 'hunt', raven: 'hunt', bird: 'hunt', lizard: 'hunt', snake: 'hunt', fox: 'hunt', dragonfly: 'fly' };
// What I need to do next, in order of importance: [key, text, seconds it must stay true first]
export function needs(me, x) {
  const { env, steps, spot, dots, idle, missed } = x, k = me.kind, s = env.season, full = steps(me) >= NEED[k], out = [], say = (key, text, wait = 3) => out.push([key, text, wait]);
  if (me.climb) return out;
  if (full && k === 'frog') s === 2 ? say('late', 'Frogs lay eggs in spring and summer. You are ready to sleep through the winter') : me.state !== 'swim' && say('water', 'You need to be in the water to lay eggs. Click the white dot');
  if (full && k === 'larva') s === 2 ? say('ice', 'It is too late in the year to climb out. You need to wait in the pond for spring') : s === 3 ? say('ice', 'You need to wait for spring. You can\'t climb out through the ice') : !spot.reed && say('reed', 'You need to reach a reed to climb out. Click a white dot');
  if (full && k === 'dragonfly' && !spot.water) say('pond', 'You need to fly low over the pond to lay your eggs. Click the white dot');
  if (full && (['hawk', 'owl', 'raven'].includes(k))) s > 1 ? say('late', MANY[k] + ' nest in spring and summer. You need to wait for spring') : !spot.nest && say('nest', 'You need the fork of a tall tree to nest in. Click the white dot');
  if (full && k === 'bird') s > 1 ? say('late', 'Songbirds nest in spring and summer. You need to wait for spring') : !spot.nest && say('nest', 'You need a bush to nest in. Click the white dot');
  if (full && k === 'caterpillar' && !me.plant) say('plant', 'You need to be on a plant to change. Click the white dot');
  if (full && k === 'butterfly') s > 1 ? say('late', 'Butterflies lay eggs in spring and summer. You need to wait for spring') : !spot.nest && say('host', `You need to lay your eggs on ${HOSTS[me.coat]}. Click the white dot`);
  if (full && (k === 'bass' || k === 'minnow')) s > 1 ? say('late', 'Fish lay eggs in spring and summer. You need to wait for spring') : !spot.nest && say('nest', 'You need a shallow spot by the plants to lay your eggs. Click the white dot');
  if (full && k === 'duck') s > 1 ? say('late', 'Ducks nest in spring and summer. You are ready for the journey south') : !spot.nest && say('nest', 'You need a nest on the bank. Click the white dot');
  if (full && k === 'bat') s > 1 ? say('late', 'Bats have their young in spring and summer. You are ready to sleep through the winter') : !spot.nest && say('nest', 'You need to hang under a branch to have your pup. Click the white dot');
  if (full && k === 'rabbit') s === 3 ? say('late', 'Rabbits have their young from spring to autumn. You need to wait for spring') : !spot.nest && say('nest', 'You need a safe bush to have your young. Click the white dot');
  if (full && k === 'squirrel') s === 3 ? say('late', 'Squirrels have their young in spring and summer. You need to wait for spring') : s < 2 && !spot.nest && say('nest', 'You need a nest of leaves in a tree to have your young. Click the white dot');
  if (full && k === 'fox') s > 1 ? say('late', 'Foxes have their kits in spring and summer. You need to wait for spring') : !spot.nest && say('nest', 'You need a den among the rocks or in the hollow log. Click the white dot');
  if (full && k === 'mouse') s === 3 ? say('late', 'Mice have their young from spring to autumn. You need to wait for spring') : !spot.nest && say('nest', 'You need a safe bush to have your young. Click the white dot');
  if (full && (k === 'snake' || k === 'lizard')) { const birth = 'lay eggs'; s === 2 ? say('late', `${MANY[k]} ${birth} in spring and summer. You are ready to sleep through the winter`) : !spot.nest && say('nest', `You need warm, bare soil to ${birth}. Click the white dot`); }
  if (full && (spot.reed || spot.water || spot.nest || (k === 'frog' && me.state === 'swim')) && s < 2) say('ready', 'You need to click anywhere now. You are ready', 5);
  if (full) return out;
  if (k === 'butterfly' && env.dark) { say('night', 'Butterflies rest at night. Settle among the leaves until the sun is up'); return out; }
  if (env.raining && WET[k]) say('rain', `${MANY[k]} don't ${WET[k]} in the rain. Find shelter until it stops`, 6); else if (env.dark && DAY.has(k)) say('night', `${MANY[k]} sleep at night. Find a safe place to rest until the sun is up`, 6);
  if (!dots) say('nofood', s === 3 && k === 'larva' ? 'Nothing to hunt now. Tadpoles return in spring' : s === 3 && !['hawk', 'owl', 'raven', 'rabbit', 'fox', 'mouse', 'squirrel', 'bird', 'bass', 'minnow'].includes(k) ? `There is nothing for ${low(MANY[k])} to eat in winter` : { squirrel: 'No food nearby. You need to look around one of the two oaks', bass: s === 3 ? 'Nothing to hunt close by. The minnows rest in deep water now' : 'Nothing to hunt close by. You need to swim along the shallows', minnow: 'The plants here are eaten. You need to look further along the pond', tadpole: 'The plants here are eaten. They grow back, so look further along the pond', frog: 'No insects close by. You need to move along the bank', larva: 'No tadpoles left nearby. New eggs will hatch soon', dragonfly: 'No gnats close by. You need to look along the bank', hawk: 'Nothing is out in the open. You need to keep flying over the meadow', owl: 'Nothing is out in the open. You need to keep flying over the meadow', caterpillar: 'No leaves left here. You need to wait, they grow back', duck: 'No food here. You need to swim along the shallows', bat: 'No insects close by. You need to fly along the bank', butterfly: 'No flowers in sight. You need to fly on over the meadow', raven: 'No food in sight. You need to keep flying over the meadow', rabbit: (s === 3 ? 'No buds' : 'No clover') + ' nearby. You need to look around the bushes', fox: 'Nothing is out in the open. You need to move on through the meadow', bird: 'No seeds nearby. You need to look around the bushes', mouse: 'No seeds nearby. You need to look around the bushes', snake: 'No frogs, mice or lizards nearby. You need to search along the bank', lizard: 'No crickets nearby. You need to look in the open grass' }[k], s === 3 && k === 'larva' ? 0 : 4);
  if (missed) say('missed-' + missed, ['hawk', 'owl', 'raven'].includes(k) ? 'It got away into cover. You need to pick one out in the open' : k === 'fox' && missed === 'frog' ? 'Frogs escape into the water. You need to pick one farther from the pond' : k === 'fox' ? 'It got away. You need to pick one out in the open, away from a bush' : { minnow: 'It darted away. You need to come closer before you rush', larva: 'It got away. You need to try another', egg: 'The eggs are gone. You need to look for another nest', algae: 'You need to click another green dot', nectar: 'You need to click another pink dot', mud: 'You need to click another blue dot', leaf: 'You need to click another green dot', caterpillar: 'It held still and you lost it. You need to look again', butterfly: 'It fluttered off. You need to wait until it lands', clover: 'You need to click another green dot', acorn: 'You need to click another brown dot', cache: 'You need to click another brown dot', squirrel: 'It ran up a tree. You need to creep closer while it is on the ground', seed: 'You need to click another pale dot', firefly: 'It drifted off. You need to try one closer to you', moth: 'It heard you and dropped away. You need to try another', gnat: k === 'frog' ? 'That one was too high or too quick. You need to try one closer to you' : 'It slipped away. You need to click it again', dragonfly: 'Dragonflies are fast. You need to wait until one comes close', tadpole: 'It darted away. You need to pick one that is feeding, and come closer', frog: 'It leapt away. Frogs feel a snake that moves fast. You need to creep closer', lizard: 'It ran. Lizards are quicker than you. You need to creep closer', cricket: 'It hopped away. You need to click it again', mouse: 'It ran for its bush. You need to creep closer', bird: 'It flew off. You need to creep closer while it feeds' }[missed], .2);
  if (k === 'snake' && me.dash && x.prey < 1) say('fast', 'Too fast. You need to creep closer before you strike', .6);
  if (me.energy <= 1.3 / NEED[k] && (s !== 3 || k === 'mouse' || k === 'bird' || ['hawk', 'owl', 'raven'].includes(k) || k === 'rabbit' || k === 'fox' || k === 'squirrel')) say('hungry', `You need to eat soon. ${CLICK[k][0].toUpperCase() + CLICK[k].slice(1)}`, 1);
  if (k === 'bat' && !env.dark) say('day', 'Bats sleep by day. You need to wait for night, when the insects gather', 8);
  if (k === 'owl' && !env.dark && dots) say('day', 'Owls sleep by day. You need to wait for night, when the mice come out', 7);
  if (dots && idle > 9 && !(env.raining && WET[k]) && !(env.dark && DAY.has(k))) say('next', `You need to ${s === 3 && k === 'minnow' ? 'click a green dot to eat' : s === 3 && k === 'rabbit' ? 'click a green dot to eat buds and twigs' : CLICK[k]}`, 0);
  return out;
}

export class Hints {
  constructor(x) { Object.assign(this, { x, held: {}, rest: {}, left: 0, shown: 0, gap: 0, key: null, el: document.querySelector('#hint') }); }
  // everything worth saying right now, most important first
  collect() {
    const { G, sim } = this.x, me = G.me, out = []; if (!me) { if (G.mode === 'play' && !G.killer && G.still > 12) out.push(['free', 'You need to click an animal, or its coloured dot, to become it', 0]); return out; }
    let best = null, bd = 9; for (const k of hunters(me.kind)) { const h = sim.nearest(me.pos, k, NEAR[k]); if (h) { const d = h.pos.distanceTo(me.pos); if (d < bd) { bd = d; best = h; } } } if (eats('hawk', me.kind) || eats('owl', me.kind)) best = sim.nearest(me.pos, 'hawk', 45, h => h.prey === me) || sim.nearest(me.pos, 'owl', 45, h => h.prey === me) || best; for (const k of ['bird', 'lizard']) if (eats(k, me.kind)) best = sim.nearest(me.pos, k, 20, h => h.prey === me) || best; if (eats('bass', me.kind)) best = sim.nearest(me.pos, 'bass', 4, h => h.prey === me) || best; if (eats('raven', me.kind)) best = sim.nearest(me.pos, 'raven', 45, h => h.prey === me) || best; if (eats('fox', me.kind)) best = sim.nearest(me.pos, 'fox', 20, h => h.prey === me) || best; // a hunter right beside you, or a hawk coming down
    const hunts = t => / (is hunting|is stalking) you/.test(t); if (best) { const t = whyNot(best, me, sim, G.grace); if (!(hunts(t) && this.x.knows?.(best.kind))) out.push([/^You are safe for a few seconds/.test(t) ? 'why-safe' : 'why-' + best.kind + '-' + t, t, / is hunting you/.test(t) ? .3 : 1.2]); }
    if ((me.kind === 'butterfly' || me.kind === 'dragonfly') && me.state !== 'perch' && !me.webbed && sim.webs && sim.webSeason() && sim.webs.some(w => w.c.distanceTo(me.pos) < w.r + .7)) out.push(['nearweb', 'There is a spider web right beside you. Fly around it, or you will stick to it', 1.1]);
    out.push(...needs(me, this.x.state(me)));
    if (me.kind === 'dragonfly' && sim.env.raining && sim.of('dragonfly').some(o => o !== me && o.state === 'perch' && o.pos.distanceTo(me.pos) < 4)) out.push(['roost', 'The other dragonflies are waiting out the rain on the reeds', 4]);
    if (me.kind === 'lizard' && (sim.env.raining || sim.env.dark) && sim.of('lizard').some(o => o !== me && o.pos.distanceTo(me.pos) < 4)) out.push(['shelter', sim.env.raining ? 'The other lizards are sheltering from the rain' : 'The other lizards are resting for the night', 4]);
    return out;
  }
  say(key, text, time = 6.5) { this.key = key; this.left = time; this.shown = 0; this.rest[key] = / is hunting you/.test(text) ? 8 : 50; /* a danger warning must never be held back for long */ this.el.textContent = text; this.el.classList.add('on'); if (/ (is hunting|is stalking) you/.test(text) && key.startsWith('why-')) this.x.told?.(key.split('-')[1]); }
  hide() { this.left = 0; this.key = null; this.gap = 3; this.el.classList.remove('on'); }
  ask(text) { this.x.G.toastT = 0; document.querySelector('#toast').classList.remove('on'); this.say('asked', text, 5); } // you clicked it, so answer at once
  update(dt) {
    const { G } = this.x; if (G.mode !== 'play' || G.killer) { if (this.left > 0) this.hide(); this.held = {}; return; }
    for (const k in this.rest) if ((this.rest[k] -= dt) <= 0) delete this.rest[k]; this.gap -= dt; const now = this.collect(), keys = new Set(now.map(c => c[0])); for (const k in this.held) if (!keys.has(k)) delete this.held[k]; for (const [k] of now) this.held[k] = (this.held[k] || 0) + dt;
    if (this.left > 0) { this.shown += dt; this.left -= dt; const urgent = now[0] && / is hunting you/.test(now[0][1]) && now[0][0] !== this.key && this.held[now[0][0]] > .3 && !this.rest[now[0][0]]; if (urgent) this.say(now[0][0], now[0][1]); else if (this.left <= 0 || (this.key !== 'asked' && !this.key.startsWith('missed') && !keys.has(this.key) && this.shown > 3)) this.hide(); return; }
    if (G.toastT > 0) { this.gap = Math.max(this.gap, .6); return; } if (this.gap > 0) return; for (const [k, t, wait] of now) if (this.held[k] >= wait && !this.rest[k]) { this.say(k, t); if (k.startsWith('missed')) G.missed = null; return; }
  }
}
