// Every model and movement the gameplay needs: where its file goes, how big it is in the world, which movements it must have.
// Swap a model by replacing the file at `file`. Nothing else has to change unless its movements have unusual names.
//   size    [axis, metres]: the model is scaled so its bounding box measures this
//   turn    extra yaw in radians, only for models without head and tail bones that face the wrong way
//   clips   the movements a mount must have, each with the names to look for, best first; `loop` ones repeat
//   seat    where the rider sits: 0 = tail end, 1 = nose
//   grip    how an item lies in the right hand: position in metres, rotation in radians, both relative to the palm
const quad = (special, names) => ({ idle: [/^idle(_0?1)?$/i, /idle/i, /stand/i], walk: [/^walk/i, /walk|trot/i], run: [/gallop$/i, /gallop(?!.*jump)|sprint|run(?!.*jump)/i], jump: [/gallop.?jump/i, /jump|leap/i], hit: [/hit.?react|stumble|hurt|damage|hit/i], [special]: names });
const swim = (special, names) => ({ idle: [/idle|float|rest/i], walk: [/^swim$/i, /^swim\b/i, /swim|anim/i], run: [/accelerat|faster|fast|sprint|dash/i], jump: [/jump|breach|leap/i], hit: [/hurt|hit|damage/i], [special]: names });
export const LOOPS = ['idle', 'walk', 'run', 'ride'];

export const MOUNTS = {
  camel: { name: 'Camel', map: 'desert_dunes', file: 'mounts/camel/camel', size: ['y', 2.35], seat: .5, special: 'spit', clips: quad('spit', [/spit/i]) },
  donkey: { name: 'Donkey', map: 'mountain_forest', file: 'mounts/donkey/donkey', size: ['y', 1.62], seat: .42, special: 'kick', clips: quad('kick', [/kick/i]) },
  bull: { name: 'Bull', map: 'canyon_valleys', file: 'mounts/bull/bull', size: ['y', 1.75], seat: .42, special: 'charge', clips: quad('charge', [/head.?butt|charge|attack(?!.*kick)/i]) },
  cow: { name: 'Cow', map: 'canyon_valleys', file: 'mounts/cow/cow', size: ['y', 1.6], seat: .42, special: 'charge', clips: quad('charge', [/head.?butt|charge|attack(?!.*kick)/i]) },
  dolphin: { name: 'Dolphin', map: 'algiers_city', file: 'mounts/dolphin/dolphin', size: ['z', 2.6], seat: .66, special: 'wave_jump', body: /^(UBERROT|ROOT-pos|WaterSurface)/, clips: swim('wave_jump', [/splash|jump|breach|leap/i]) },
  turtle: { name: 'Sea turtle', map: 'algiers_city', file: 'mounts/turtle/turtle', size: ['z', 1.7], seat: .5, special: 'dash', clips: { walk: [/swim|anim/i] } },
};
// Its file holds walk, run, flapping jump, duck and falling over; it has no idle movement of its own.
MOUNTS.chicken = { name: 'Chicken', map: null, file: 'mounts/chicken/chicken', size: ['y', 2.15], seat: .5, rough: .95, special: 'flap', clips: { idle: [/idle/i], walk: [/^walk/i], run: [/^run/i], jump: [/^jump/i], hit: [/duck|hit/i], flap: [/jump|flap/i], fall: [/fall_over/i] } };
export const ITEMS = {
  axe: { name: 'Axe', file: 'items/axe/axe', size: ['max', .62], held: true, grip: { p: [0, 0, 0], r: [0, 0, 0], hold: .26 } },
  lasso: { name: 'Lasso', file: 'items/lasso/lasso', size: ['max', .42], held: true, surface: 'rope', grip: { p: [0, 0, 0], r: [0, 0, 0], hold: .02 } },
  banana: { name: 'Banana peel', file: 'items/banana/banana', size: ['max', .30] },
  oil: { name: 'Oil slick', file: 'items/oil/oil', size: ['max', 1.5] },
  slipper: { name: 'La Claquette', file: 'items/slipper/slipper', size: ['max', .29], held: true, grip: { p: [0, 0, 0], r: [0, 0, 0], hold: .5 } },
  pepper: { name: 'Hot pepper', file: 'items/pepper/pepper', size: ['max', .20], held: true, grip: { p: [0, 0, 0], r: [0, 0, 0], hold: .5 } },
  crate: { name: 'Pickup crate', file: 'items/crate/crate', size: ['max', .95] },
};
// Player movements. A file named after the slot (ride.fbx straight from Mixamo, or ride.glb) wins over the shared packs.
export const PLAYER_PACKS = ['animations/player/locomotion', 'animations/player/actions'];
export const MOVES = {
  idle: {}, jog: {}, sprint: {}, jump_start: { once: true }, jump_loop: {}, jump_land: { once: true }, slide: { once: true },
  ride: { inPlace: true }, mount: { once: true }, axe_swing: { once: true }, lasso_throw: { once: true, file: 'throw' }, slipper_throw: { once: true, file: 'throw' }, slip_fall: { once: true, from: 'fall' }, swim: {}, tread: {}, get_up: { once: true }, dismount: { once: true }, hit: { once: true }, knockback: { once: true, from: 'hit_head' }, dizzy: { inPlace: true }, eat_pepper: { once: true },
};
