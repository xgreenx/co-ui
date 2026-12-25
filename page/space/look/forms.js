// The kinds of planets that have more than a ground of their own: another shape, rings, moons, a tail.

/** @import { Kind } from '../../planets.js' */
/** @import { Ground } from './grounds.js' */

/**
 * @typedef {object} More
 * @property {number} [share] of a planet's usual radius, where it is not all of it
 * @property {string} [shape] how far `p` is from the body, which is no ball; the ball it lies in has the radius 1
 * @property {{ way: string, dust: string, wide: number }[]} [rings] flat ones: the way each faces, its colour and cover
 *   at the distance `r` and the angle `a`, and how far out it goes
 * @property {string} [moons] calls of `moon(where, radius, tone)`, or of others like it
 * @property {string} [tail] its colour; it points away from the sun
 */

/** @typedef {Ground & More} Form */

const NOTHING = 'return vec4(layers(p * 3., 5), ridges(p * 4., 5), layers(p * 8. + 9., 3), noise(p * 14.));'

/** Three tones, one after the other. */
export const TONES = 'vec3 tones(float x, vec3 a, vec3 b, vec3 c) { return x < .5 ? mix(a, b, smoothstep(0., .5, x)) : mix(b, c, smoothstep(.5, 1., x)); }'

/** Holes of three sizes in the ground: their depth, and their light rim. */
const HOLES = `
  float deep = 0., rim = 0.;
  for (int i = 0; i < 3; i++) {
    float f = 1.7 + float(i) * 1.9;
    vec3 q = p * f + float(i) * 11.3, b = floor(q);
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
      ivec3 k = ivec3(b) + ivec3(x, y, z);
      vec3 m = vec3(k) + vec3(dice(k), dice(k + 31), dice(k + 77));
      float r = .26 + .30 * dice(k + 113), e = length(q - m) / r;
      if (abs(length(m) - f) > r * .9) continue;
      deep = max(deep, (1. - smoothstep(.72, .95, e)) * (1. - float(i) * .2));
      rim = max(rim, smoothstep(.80, 1., e) * (1. - smoothstep(1., 1.35, e)) * (1. - float(i) * .2));
    }
  }`

/** @param {Partial<Form> & Pick<Form, 'lit'>} own @returns {Form} */
const form = (own) => ({
  reach: 1.2, lean: [0.3, 0.25], spin: 0.008, air: 'vec3(.6, .75, 1.)', haze: [0.25, 0.25, 26],
  paint: NOTHING, high: 'return look(p).x * .6;', ...own,
})

/** What a stone, a shard or a lump looks like: `a` in the shade, `b` in the light. @param {string} a @param {string} b */
const stone = (a, b) => `vec4 c = look(n); ground = mix(${a}, ${b}, c.x) * (.75 + .5 * c.y);`

export const FORMS = /** @satisfies {Partial<Record<Kind, Form>>} */ ({
  // Balls whose ground tells them apart.
  craters: form({
    share: 0.95,
    // Four holes so large that they cut its edge, whichever side it shows.
    shape: 'float s = length(p) - 1.; s = max(s, .50 - length(p - vec3(.96, .42, .59))); s = max(s, .46 - length(p - vec3(-.72, .60, -.74))); s = max(s, .52 - length(p - vec3(-.36, -.90, .71))); return max(s, .48 - length(p - vec3(.42, -.48, -1.02)));',
    air: 'vec3(.7)', haze: [0, 0, 40],
    paint: `${HOLES} return vec4(layers(p * 2., 5), deep, rim, layers(p * 9., 4));`,
    high: 'vec4 c = look(p); return c.z * .8 - c.y * .9 + c.w * .15;',
    lit: 'vec4 c = look(n); ground = mix(vec3(.15, .12, .10), vec3(.40, .33, .27), c.x); ground = mix(ground, vec3(.05, .04, .035), c.y * .9); ground = mix(ground, vec3(.78, .68, .56), c.z * .8); bump = .05;',
  }),
  desert: form({
    air: 'vec3(1., .72, .45)', haze: [0.5, 0.4, 28], lean: [0.35, -0.1],
    paint: `vec3 w = bent(p * 2.4, 4); float cut = abs(p.y * .9 + p.x * .32 + w.y * .42 - .02);
      return vec4(layers(p * 3. + w, 6), (1. - smoothstep(.05, .13, cut)) * smoothstep(-.35, .25, p.z + w.x), smoothstep(.70, .80, abs(p.y) + w.x * .22), ridges(p * 9., 4));`,
    high: 'vec4 c = look(p); return c.x * .4 + c.w * .1 - c.y * .8;',
    lit: 'vec4 c = look(n); ground = tones(c.x, vec3(.30, .11, .05), vec3(.55, .22, .10), vec3(.72, .34, .18)); ground = mix(ground, vec3(.10, .03, .02), c.y); ground = mix(ground, vec3(.97), c.z); bump = .05;',
  }),
  stripes: form({
    lean: [0.15, 1.35], spin: 0.02, air: 'vec3(.6, .95, 1.)', haze: [0.7, 0.4, 30],
    paint: 'float y = p.y + (layers(p * vec3(3., 1., 3.), 4) - .5) * .09; return vec4(smoothstep(.44, .56, .5 + .5 * sin(y * 13.)), layers(p * vec3(2., 9., 2.), 5), 0., 0.);',
    high: 'return 0.;',
    lit: 'vec4 c = look(n); ground = mix(vec3(.02, .30, .38), vec3(.95, .93, .80), c.x) * (.75 + .45 * c.y);',
  }),
  halves: form({
    air: 'vec3(1., .85, .7)', haze: [0.3, 0.3, 30], lean: [0.05, 1.05],
    paint: 'vec3 w = bent(p * 3., 5); return vec4(smoothstep(-.03, .03, p.y + w.y * .5), layers(p * 5., 5), ridges(p * 4., 5), 0.);',
    lit: 'vec4 c = look(n); ground = mix(vec3(.36, .15, .06), vec3(.97, .93, .82), c.x) * (.65 + .5 * c.y); bump = .04;',
  }),
  rivers: form({
    air: 'vec3(.55, .55, 1.)', haze: [0.5, 0.4, 26],
    paint: 'vec3 w = bent(p * 2.2, 5); float river = abs(layers(p * 1.5 + w * .7, 4) - .5); return vec4(layers(p * 7. + w, 5), 1. - smoothstep(.02, .045, river), ridges(p * 6., 5), 0.);',
    lit: 'vec4 c = look(n); ground = mix(vec3(.05, .05, .20), vec3(.16, .17, .46), c.x * .6 + c.z * .4); ground = mix(ground, vec3(.75, .92, 1.), c.y); shine = c.y * .8; bump = .04;',
  }),
  scales: form({
    air: 'vec3(.85, .9, .7)', haze: [0.35, 0.3, 26],
    paint: 'vec2 c = cells(p * 1.8); return vec4(smoothstep(.09, .24, c.x), c.y, smoothstep(.05, .5, c.x), layers(p * 9., 4));',
    high: 'return look(p).z * .8;',
    lit: 'vec4 c = look(n); ground = mix(vec3(.24, .27, .10), vec3(.62, .62, .36), c.y) * (.6 + .5 * c.z); ground = mix(vec3(.02, .02, .01), ground, c.x); bump = .06; shine = .3;',
  }),
  crown: form({
    reach: 1.9, lean: [0.25, -0.25], air: 'vec3(.5, .5, 1.)', haze: [0.5, 0.35, 24],
    lit: 'vec4 c = look(n); ground = mix(vec3(.03, .04, .12), vec3(.16, .20, .42), c.x); bump = .03;',
    moons: `
      for (int side = 0; side < 2; side++) {
        float a = dot(d.xz, d.xz), b = dot(o.xz, d.xz), k = b * b - a * (dot(o.xz, o.xz) - .34);
        if (k < 0.) break;
        float t = (-b + (side == 0 ? 1. : -1.) * sqrt(k)) / a; vec3 q = o + d * t; float up = q.y - .80, turn = atan(q.z, q.x);
        float fold = look(normalize(vec3(cos(turn), .3 + time * .01, sin(turn)))).x, high_ = .45 + .9 * fold;
        float sheet = smoothstep(0., .22, up) * (1. - smoothstep(high_ * .2, high_, up)) * smoothstep(.36, .62, look(normalize(vec3(cos(turn * 2.), 1.1, sin(turn * 2.)))).x);
        if (t < hit || cover <= 0.) c.rgb += mix(vec3(.35, .95, 1.), vec3(1., .35, .95), smoothstep(.1, .8, up)) * sheet * 1.3 * firm;
      }`,
  }),
  storm: form({
    air: 'vec3(1., .85, .7)', haze: [0.45, 0.35, 34], lean: [0.8, -0.6], spin: 0.03,
    paint: 'float r = acos(clamp(p.y, -1., 1.)), a = atan(p.z, p.x) + r * 3.1 + (layers(p * 3., 4) - .5) * .9; return vec4(.5 + .5 * sin(a * 2.), r / 3.2, layers(p * 6., 5), 0.);',
    high: 'return 0.;',
    lit: 'vec4 c = look(n); float r = c.y * 3.2; ground = mix(vec3(.33, .12, .16), vec3(1., .82, .66), smoothstep(.25, .75, c.x)) * (.8 + .35 * c.z); ground = mix(ground, vec3(.10, .02, .05), 1. - smoothstep(.14, .24, r));',
  }),
  spots: form({
    air: 'vec3(1., .9, .4)', haze: [0.3, 0.3, 26], lean: [0.9, -0.7],
    paint: `${HOLES} return vec4(layers(p * 3., 5), deep, rim, layers(p * 6. + 3., 4));`,
    lit: 'vec4 c = look(n); ground = mix(vec3(.72, .55, .05), vec3(.98, .90, .42), c.x); ground = mix(ground, vec3(1., .97, .85), c.z * .7); ground = mix(ground, vec3(.06, .03, .015), c.y); bump = .02;',
  }),
  sash: form({
    air: 'vec3(1., .7, .9)', haze: [0.4, 0.35, 30], lean: [0.1, -0.7],
    paint: 'float y = p.y + (layers(p * 3., 4) - .5) * .10; return vec4(smoothstep(.24, .28, abs(y)), layers(p * vec3(2., 8., 2.), 5), 0., 0.);',
    high: 'return 0.;',
    lit: 'vec4 c = look(n); ground = mix(vec3(1., .92, .80), vec3(.40, .09, .30), c.x) * (.8 + .35 * c.y);',
  }),
  bubble: form({
    air: 'vec3(.55, .85, 1.)', haze: [0, 0, 40], reach: 1.1, high: 'return 0.;',
    lit: 'glow = vec3(0.);',
    moons: `
      vec3 skin_ = .5 + .5 * cos(6.283 * (look(normalize(o + d * hit)).x * 1.5 + off * .8 + vec3(.0, .33, .55)));
      c = vec4(mix(skin_, vec3(.75, .95, 1.), .25) * (pow(off, 5.) * 1.1 + .10) + vec3(1.) * pow(max(0., dot(normalize(o + d * hit), normalize(l - d))), 90.) * 2., .12 + pow(off, 4.) * .4) * cover;
      for (int i = 0; i < 9; i++) { vec3 q = vec3(dice(ivec3(i, 3, 9)), dice(ivec3(i, 7, 2)), dice(ivec3(i, 1, 4))) * 1.1 - .55; float b = length(cross(d, spun(q, time * .1) - o)), g = .05 + .07 * dice(ivec3(i, 5, 5));
        c.rgb += mix(vec3(1., .55, .15), vec3(1., .9, .6), dice(ivec3(i, 6, 1))) * exp(-b * b / (g * g)) * 1.6 * firm; }`,
  }),
  magma: form({
    air: 'vec3(1., .72, .25)', haze: [0.4, 0.9, 9], reach: 1.6,
    paint: 'vec3 w = bent(p * 2., 4); vec2 c = cells(p * 2.3 + w * .5); return vec4(smoothstep(.10, .22, c.x) * step(.42, c.y), layers(p * 4. + w, 6), c.y, ridges(p * 6., 4));',
    lit: 'vec4 c = look(n); glow = tones(c.y, vec3(1., .42, .02), vec3(1., .74, .16), vec3(1., .97, .70)) * 1.25 * (1. - c.x); ground = vec3(.05, .035, .03) * c.x; bump = .05;',
  }),
  veins: form({
    air: 'vec3(.55, .5, 1.)', haze: [0.4, 0.3, 24],
    paint: 'vec3 w = bent(p * 3., 5); return vec4(layers(p * 4., 5), smoothstep(.70, .86, ridges(p * 1.7 + w * .8, 3)), 0., layers(p * 2.1 + 5., 3));',
    lit: 'vec4 c = look(n); ground = mix(vec3(.018, .022, .10), vec3(.05, .07, .26), c.x); glow = mix(vec3(.25, .85, 1.), vec3(.85, 1., 1.), c.y) * c.y * (.9 + .4 * sin(time + c.w * 20.)) * 2.2; bump = .02;',
  }),
  // Rings.
  halo: form({
    share: 0.85,
    reach: 2.3, lean: [0.35, -0.3], air: 'vec3(1., .85, .6)', haze: [0.3, 0.3, 40],
    paint: 'return vec4(noise(vec3(1., p.y * 7., 3.)), layers(p * vec3(2., 10., 2.), 5), 0., 0.);', high: 'return 0.;',
    lit: 'vec4 c = look(n); ground = tones(c.x, vec3(.62, .45, .26), vec3(.88, .74, .50), vec3(.97, .90, .74)) * (.85 + .3 * c.y);',
    rings: [{ way: 'vec3(0., 1., 0.)', wide: 2.25, dust: 'float g = smoothstep(1.3, 1.36, r) * (1. - smoothstep(2.16, 2.22, r)) * (1. - .92 * smoothstep(1.76, 1.79, r) * (1. - smoothstep(1.87, 1.90, r))); return vec4(vec3(.93, .80, .56) * (.62 + .5 * noise(vec3(r * 26., 1., 2.))), g * .92);' }],
  }),
  hoop: form({
    reach: 2.0, lean: [0.1, 1.25], air: 'vec3(.4, .7, 1.)', haze: [0.6, 0.4, 30], high: 'return 0.;',
    lit: 'vec4 c = look(n); ground = mix(vec3(.03, .10, .42), vec3(.12, .34, .82), c.x);',
    rings: [{ way: 'vec3(0., 1., 0.)', wide: 1.95, dust: 'return vec4(vec3(.85, .95, 1.), smoothstep(1.5, 1.54, r) * (1. - smoothstep(1.84, 1.88, r)));' }],
  }),
  cross: form({
    reach: 2.0, lean: [0.2, 0.1], haze: [0.2, 0.2, 40], air: 'vec3(1., .7, .9)', high: 'return 0.;',
    lit: 'vec4 c = look(n); ground = mix(vec3(.13, .05, .10), vec3(.36, .14, .26), c.x);',
    rings: [
      { way: 'normalize(vec3(.62, .70, .1))', wide: 1.9, dust: 'float g = smoothstep(1.45, 1.5, r) * (1. - smoothstep(1.78, 1.84, r)); return vec4(vec3(1., .78, .88), g * .95);' },
      { way: 'normalize(vec3(-.62, .70, .1))', wide: 1.9, dust: 'float g = smoothstep(1.45, 1.5, r) * (1. - smoothstep(1.78, 1.84, r)); return vec4(vec3(.72, .55, .95), g * .95);' },
    ],
  }),
  beads: form({
    reach: 2.0, lean: [0.45, 0.2], haze: [0, 0, 40],
    lit: stone('vec3(.40, .13, .09)', 'vec3(.92, .42, .26)') + ' bump = .05;',
    moons: 'for (int i = 0; i < 13; i++) { float k = float(i), a = k * .4833 + time * .05; c = moon(c, vec3(cos(a), .03 * sin(k * 5.), sin(a)) * 1.72, .105 + .055 * dice(ivec3(i, 3, 1)), vec3(.80, .66, .52), hit); }',
  }),
  disc: form({
    share: 0.5,
    reach: 3.1, lean: [0.4, 0.35], air: 'vec3(1., .75, .85)', haze: [0.4, 0.5, 18], high: 'return 0.;',
    lit: 'ground = vec3(.98, .80, .78);',
    rings: [{ way: 'vec3(0., 1., 0.)', wide: 3.05, dust: 'float s = look(normalize(vec3(cos(a + r * .6), r * .5 - .8, sin(a + r * .6)))).x; float g = smoothstep(1.35, 1.7, r) * (1. - smoothstep(1.9, 3.0, r)); return vec4(mix(vec3(1., .66, .62), vec3(.50, .24, .62), smoothstep(1.5, 2.8, r)), g * (.35 + .9 * s));' }],
  }),
  rubble: form({
    reach: 2.1, lean: [0.45, 0.2], air: 'vec3(.8, 1., .9)', haze: [0.4, 0.3, 30],
    lit: 'vec4 c = look(n); ground = mix(vec3(.16, .20, .30), vec3(.42, .50, .64), c.x); bump = .04;',
    rings: [{ way: 'vec3(0., 1., 0.)', wide: 2.05, dust: 'float b = a + time * .05, f = look(normalize(vec3(cos(b), .2, sin(b)))).x + (look(normalize(vec3(cos(b), r - 1.2, sin(b)))).z - .5) * .8; float g = smoothstep(1.35, 1.5, r) * (1. - smoothstep(1.8, 2.0, r)) * smoothstep(.46, .58, f); return vec4(vec3(1., .84, .42) * (.6 + f), g);' }],
  }),
  // Moons and pairs.
  mother: form({
    reach: 2.2, lean: [0.2, 0.2], air: 'vec3(1., .7, .65)', haze: [0.5, 0.4, 28],
    lit: 'vec4 c = look(n); ground = mix(vec3(.60, .20, .24), vec3(1., .55, .50), c.x); bump = .03;',
    moons: 'float a = time * .10; c = moon(c, vec3(cos(a) * 1.72, .30, sin(a) * 1.72), .36, vec3(.95, .90, .78), hit);',
  }),
  three: form({
    reach: 2.3, lean: [0.2, -0.2], air: 'vec3(1., .65, .3)', haze: [0.5, 0.4, 28],
    lit: 'vec4 c = look(n); ground = mix(vec3(.62, .28, .05), vec3(1., .62, .20), c.x);', high: 'return 0.;',
    moons: 'for (int i = 0; i < 3; i++) { float k = float(i), a = time * (.13 - .03 * k) + k * 2.1; c = moon(c, vec3(cos(a), .12 * k, sin(a)) * (1.45 + .33 * k), .17, i == 0 ? vec3(.35, .75, 1.) : i == 1 ? vec3(1.) : vec3(.75, .5, 1.), hit); }',
  }),
  swarm: form({
    share: 0.85,
    reach: 2.5, haze: [0, 0, 40],
    lit: stone('vec3(.08, .26, .24)', 'vec3(.25, .66, .60)'),
    moons: 'for (int i = 0; i < 26; i++) { vec3 q = vec3(dice(ivec3(i, 1, 9)), dice(ivec3(i, 5, 2)), dice(ivec3(i, 8, 4))) * 2. - 1.; float f = 1.35 + .95 * dice(ivec3(i, 6, 6)); c = moon(c, spun(normalize(q), time * .05 + float(i)) * f, .06 + .07 * dice(ivec3(i, 2, 7)), vec3(.85, .92, 1.), hit); }',
  }),
  double: form({
    share: 1.4,
    reach: 1.35, haze: [0, 0, 40], lean: [0.2, 0.5], spin: 0.02,
    shape: 'return min(length(p - vec3(.52, 0., 0.)) - .46, length(p + vec3(.52, 0., 0.)) - .46);',
    lit: 'vec4 c = look(n); ground = at.x > 0. ? mix(vec3(.02, .14, .46), vec3(.25, .60, .95), c.x) : mix(vec3(.60, .30, .08), vec3(1., .78, .42), c.x);',
  }),
  snowman: form({
    share: 1.25,
    reach: 1.2, haze: [0, 0, 40], lean: [0.3, 0.9], spin: 0.02,
    shape: 'float a = length(p - vec3(0., -.34, 0.)) - .62, b = length(p - vec3(.04, .55, 0.)) - .40, h = clamp(.5 + .5 * (b - a) / .16, 0., 1.); return mix(b, a, h) - .16 * h * (1. - h) + (look(normalize(p + .01)).x - .5) * .06;',
    lit: 'vec4 c = look(n); ground = mix(vec3(.42, .20, .13), vec3(.78, .50, .36), c.x); ground = mix(ground, vec3(.96, .90, .82), 1. - smoothstep(.0, .10, abs(at.y - .20)));',
  }),
  bridge: form({
    reach: 2.5, lean: [0.15, 0.3], air: 'vec3(1., .8, .5)', haze: [0.3, 0.3, 30], high: 'return 0.;',
    lit: 'vec4 c = look(n); ground = mix(vec3(.86, .80, .70), vec3(1., .97, .90), c.x);',
    moons: `vec3 far_ = vec3(cos(time * .08), .35, sin(time * .08)) * 2.0;
      vec3 e = normalize(far_), g = cross(d, e); float line = abs(dot(o, g)) / max(length(g), .05); float b = dot(d, e), s = (dot(o, e) - dot(o, d) * b) / max(.03, 1. - b * b);
      float gas = exp(-line * line * mix(9., 60., smoothstep(.9, 1.9, s))) * smoothstep(.6, .95, s) * (1. - smoothstep(1.8, 2.05, s)); c = over(vec4(vec3(1., .62, .25) * gas * 1.7, gas * .8), c);
      c = moon(c, far_, .42, vec3(.10, .55, .72), hit);`,
  }),
  // Other shapes.
  geode: form({
    reach: 1.15, haze: [0, 0, 40], lean: [0.35, -0.3], spin: 0.006,
    shape: 'vec4 c = look(normalize(p + .001)); return max(length(p) - .98 + (c.x - .5) * .08, .80 - length(p - vec3(.72, .80, .30)));',
    lit: 'float r = length(at), wave = .5 + .5 * sin(r * 26. + look(n).x * 11.); vec3 inside = tones(smoothstep(.2, .95, r), vec3(.95, .98, 1.), vec3(.10, .45, .95), vec3(.98, .72, .30)) * (.55 + .6 * wave); ground = mix(inside, mix(vec3(.16, .13, .12), vec3(.42, .36, .32), look(n).x), smoothstep(.90, .93, r)); glow = inside * .28 * (1. - smoothstep(.88, .92, r)); shine = .8;',
  }),
  crystal: form({
    share: 1.5,
    reach: 1.15, haze: [0, 0, 40], lean: [0.2, 0.25], spin: 0.015,
    shape: `float s = 9.; for (int i = 0; i < 7; i++) { vec3 e = normalize(i == 0 ? vec3(.05, 1., 0.) : vec3(dice(ivec3(i, 4, 4)) - .5, dice(ivec3(i, 9, 2)) * 1.1 - .45, dice(ivec3(i, 7, 5)) - .5));
      float y = dot(p, e), lng = i == 0 ? .98 : .62 + .3 * dice(ivec3(i, 1, 3)); vec3 u = normalize(cross(e, vec3(.31, .2, .9))), v = cross(e, u); vec2 q = vec2(dot(p, u), dot(p, v)); float a = max(abs(q.x), abs(q.x) * .5 + abs(q.y) * .866);
      s = min(s, max(max(a - .19, (a + y * .42 - lng * .42) * .92), -y - .2)); } return s;`,
    lit: 'float f = abs(dot(m, d)); ground = mix(vec3(.16, .30, .85), vec3(.70, .95, 1.), f) * (.7 + .6 * look(n).x); glow = mix(vec3(.45, .25, 1.), vec3(.35, .85, 1.), .5 + .5 * at.y) * (.22 + pow(1. - f, 2.) * .7); shine = 2.;',
  }),
  shattered: form({
    reach: 1.35, haze: [0, 0, 40], lean: [0.1, 0.2], spin: 0.004, air: 'vec3(1., .7, .3)',
    shape: `float b = length(p) - .82, cut = dot(p, normalize(vec3(-.55, .55, .65))) - .18 + (look(normalize(p + .01)).y - .5) * .4; float s = min(max(b, cut), length(p) - .34);
      for (int i = 0; i < 6; i++) { vec3 q = vec3(dice(ivec3(i, 2, 2)), dice(ivec3(i, 3, 8)), dice(ivec3(i, 5, 1))) - .5; vec3 k = p - normalize(vec3(-.55, .55, .65) + q * 1.5) * (.82 + .32 * dice(ivec3(i, 8, 8))); s = min(s, max(max(abs(k.x + k.y * .4), abs(k.y - k.z * .3)), abs(k.z)) - .06 - .07 * dice(ivec3(i, 4, 6))); } return s;`,
    lit: 'vec4 c = look(n); float r = length(at); ground = mix(vec3(.10, .12, .15), vec3(.36, .40, .44), c.x); glow = mix(vec3(1., .80, .35), vec3(1., .36, .05), smoothstep(.34, .72, r)) * (1. - smoothstep(.40, .80, r)) * 1.7;',
  }),
  split: form({
    reach: 1.25, haze: [0, 0, 40], lean: [0.15, 0.5], spin: 0.003, air: 'vec3(.5, .9, 1.)',
    shape: 'float w = (look(normalize(p + .01)).x - .5) * .22; vec3 q = p; float s = sign(q.y + w); q.y -= s * .17; return min(max(length(q) - .82, -(s * q.y) + .02 - s * w), length(p) - .26);',
    lit: 'vec4 c = look(n); float r = length(at.xz); ground = mix(vec3(.12, .10, .16), vec3(.42, .38, .50), c.x); glow = vec3(.45, .95, 1.) * (1. - smoothstep(.10, .32, abs(at.y))) * (1.1 - r * .8) * 1.5;',
  }),
  lump: form({
    share: 1.35,
    reach: 1.15, haze: [0, 0, 40], lean: [0.1, 0.5], spin: 0.03,
    paint: `${HOLES} return vec4(layers(p * 2.4, 5), deep, rim, layers(p * 7., 4));`,
    shape: 'vec4 c = look(normalize(p + .001)); return (length(p * vec3(1., 2.2, 1.9)) - .86 - (c.x - .5) * .42 + c.y * .12) * .5;',
    lit: 'vec4 c = look(n); ground = mix(vec3(.42, .24, .12), vec3(.86, .56, .32), c.w); ground = mix(ground, vec3(.05, .04, .035), c.y * .8);',
  }),
  lens: form({
    share: 1.5,
    reach: 1.2, haze: [0, 0, 40], lean: [-0.1, -0.35], spin: 0.05,
    paint: 'return vec4(smoothstep(.35, .65, .5 + .5 * sin(p.y * 15.)), layers(p * vec3(2., 12., 2.), 5), 0., 0.);',
    shape: 'float r = length(p.xz); return (length(vec2(r, p.y * 3.6)) - 1.) * .3;',
    lit: 'vec4 c = look(normalize(at * vec3(1., 3.6, 1.))); ground = tones(c.x, vec3(.12, .20, .62), vec3(.50, .62, .95), vec3(.98)) * (.8 + .35 * c.y);',
  }),
  hollow: form({
    share: 1.25,
    reach: 1.15, haze: [0, 0, 40], lean: [-0.15, 0.3], spin: 0.02,
    shape: 'vec4 c = look(normalize(p + .01)); return min(length(vec2(length(p.xz) - .74, p.y)) - .24 + (c.x - .5) * .30, length(p) - .22) * .8;',
    lit: 'vec4 c = look(n); float core = 1. - smoothstep(.24, .28, length(at)); ground = mix(vec3(.30, .20, .14), vec3(.78, .60, .42), c.x) * (1. - core); glow = vec3(.45, .80, 1.) * core * 1.5; glow += vec3(.10, .20, .28) * (1. - smoothstep(.45, .75, length(at.xz)));',
  }),
  comet: form({
    share: 0.55,
    reach: 4.6, air: 'vec3(.6, .9, 1.)', haze: [0.8, 0.8, 8], spin: 0.02,
    lit: 'vec4 c = look(n); ground = mix(vec3(.45, .60, .70), vec3(.95, 1., 1.), c.x); glow = vec3(.25, .4, .5);',
    tail: 'vec3(.45, .82, 1.)',
  }),
  spikes: form({
    share: 1.35,
    reach: 1.2, haze: [0, 0, 40], lean: [0.1, 0.1], spin: 0.015,
    shape: 'float s = length(p) - .48; for (int i = 0; i < 22; i++) { float y = 1. - (float(i) + .5) / 11., r = sqrt(1. - y * y), a = float(i) * 2.5; vec3 e = vec3(cos(a) * r, y, sin(a) * r); float t = clamp(dot(p, e), 0., 1.); s = min(s, length(p - e * t) - .13 * (1. - t)); } return s * .8;',
    lit: 'float r = length(at); ground = mix(vec3(.05, .03, .10), vec3(.55, .30, .75), smoothstep(.45, .95, r)); shine = 2.; ground *= .6 + .8 * look(n).x; glow = vec3(.9, .55, 1.) * smoothstep(.75, 1., r) * .5;',
  }),
  cubes: form({
    share: 1.35,
    reach: 1.2, haze: [0, 0, 40], lean: [0.45, 0.35], spin: 0.012,
    shape: 'vec3 q = abs(p) - .44; float s = length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - .02; vec3 k = abs(p - vec3(.42, .42, .30)) - .25; s = min(s, length(max(k, 0.)) + min(max(k.x, max(k.y, k.z)), 0.) - .02); k = abs(p + vec3(.44, .36, -.36)) - .22; return min(s, length(max(k, 0.)) + min(max(k.x, max(k.y, k.z)), 0.) - .02);',
    lit: 'vec4 c = look(n); ground = mix(vec3(1., .50, .62), vec3(1., .74, .80), c.x); shine = .8;',
  }),
})
