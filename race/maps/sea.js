// The swell: one formula for the water that is drawn and the water that carries bodies. Deep-water waves: long ones travel faster.
export const SWELL = [[.15, 18, .5], [.07, 9.5, 2.2]]; // height, length in metres, heading
const W = SWELL.map(([a, l, h]) => { const k = 2 * Math.PI / l; return [a, k * Math.cos(h), k * Math.sin(h), Math.sqrt(9.81 * k)]; });
export function swell(x, z, t) { let y = 0; for (const [a, kx, kz, w] of W) y += a * Math.sin(x * kx + z * kz - w * t); return y; }
export function slope(x, z, t) { let sx = 0, sz = 0; for (const [a, kx, kz, w] of W) { const c = a * Math.cos(x * kx + z * kz - w * t); sx += c * kx; sz += c * kz; } return [sx, sz]; }
const f = n => n.toFixed(5), arg = ([, kx, kz, w]) => `p.x*${f(kx)}+p.y*${f(kz)}-t*${f(w)}`;
export const SWELL_GLSL = `float swell(vec2 p, float t){ return ${W.map(q => `${f(q[0])}*sin(${arg(q)})`).join('+')}; }\nvec2 swellSlope(vec2 p, float t){ return ${W.map(q => `${f(q[0])}*cos(${arg(q)})*vec2(${f(q[1])},${f(q[2])})`).join('+')}; }\n`;
