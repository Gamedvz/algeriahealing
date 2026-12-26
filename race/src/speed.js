// Measures on this very device what each part of the picture costs. Waits for the graphics chip after every picture, so the times are real.
import * as THREE from 'three';
const px = new Uint8Array(4), rest = () => new Promise(r => setTimeout(r, 30));
export async function speedTest({ renderer, scene, camera, frame, race, dpr, post, draw, setSharp, say }) {
  const gl = renderer.getContext(), out = [], G = { leaves: [], ground: [], 'people and animals': [], 'rocks and props': [], sky: [] };
  scene.traverse(m => { if (!m.isMesh || !m.visible || m.count === 0) return; const M = [].concat(m.material)[0]; (m.isSkinnedMesh ? G['people and animals'] : m.userData.ground ? G.ground : M.alphaTest > 0 ? G.leaves : M.isShaderMaterial ? G.sky : G['rocks and props']).push(m); });
  const once = () => { const t = performance.now(); draw(); const s = performance.now() - t; gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return [performance.now() - t, s]; };
  const time = async (n = 7) => { once(); once(); const L = []; for (let i = 0; i < n; i++) { L.push(once()); if (i % 3 === 2) await rest(); } const mid = k => L.map(v => v[k]).sort((a, b) => a - b)[n >> 1]; return [mid(0), mid(1)]; };
  const line = (n, v) => { out.push(`${n}: ${v}`); say(out.join('\n') + '\nmeasuring…'); }, f = v => v.toFixed(1) + ' ms';
  const info = gl.getExtension('WEBGL_debug_renderer_info'); line('chip', info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)); line('screen', `${innerWidth}×${innerHeight}, sharpness ${dpr.toFixed(2)} of ${devicePixelRatio.toFixed(2)}`); await rest();
  const [all, send] = await time(); line('whole picture', `${f(all)} (${f(send)} to send)`);
  for (const [n, L] of Object.entries(G)) { if (!L.length) continue; for (const m of L) m.visible = false; try { const [v] = await time(); line(`without ${n}`, `${f(v)}, saves ${f(all - v)}`); } finally { for (const m of L) m.visible = true; } }
  if (post.ok) { await rest(); const c = post.compare(scene, camera); line('plain picture, straight / glow step', `${f(c.straight)} / ${f(c.post)}, now ${post.straight ? 'straight' : 'glow step'}`); line('glow step without glow / without smoothing', `${f(c.plain)} / ${f(c.rough)}`); await rest(); }
  const auto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; line('without moving shadows', f((await time())[0])); renderer.shadowMap.autoUpdate = auto;
  setSharp(dpr * .7); line('half the points', f((await time())[0])); setSharp(dpr);
  const keep = scene.overrideMaterial; scene.overrideMaterial = new THREE.MeshBasicMaterial(); line('no lighting at all', f((await time())[0])); scene.overrideMaterial.dispose(); scene.overrideMaterial = keep;
  const w = race.w, ray = w.ray.bind(w), stp = w.step.bind(w); let rays = 0, rt = 0, bt = 0, bn = 0; w.ray = (...x) => { const t = performance.now(), v = ray(...x); rt += performance.now() - t; rays++; return v; }; w.step = () => { const t = performance.now(), v = stp(); bt += performance.now() - t; bn++; return v; }; const real = renderer.render, L = []; renderer.render = () => {}; try { for (let i = 0; i < 40; i++) { const t = performance.now(); frame(1 / 60); L.push(performance.now() - t); } } finally { renderer.render = real; delete w.ray; delete w.step; } L.sort((a, b) => a - b); line('game code', f(L[20])); line('physics', `${f(bt / (bn || 1))} a step; ${Math.round(rays / (bn || 1))} rays, ${f(rt / (bn || 1))}`);
  say(out.join('\n') + '\ndone'); return out;
}
