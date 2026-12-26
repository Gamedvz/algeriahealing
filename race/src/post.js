// The last step of every picture: the scene is drawn with four samples a point into a bright-light target, then one pass puts it on the
// screen: soft glow of the brightest spots, darker corners, ACES film tones. Its sharpness can change at any moment without a pause.
import * as THREE from 'three';
const V = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
export class Post {
  constructor(renderer) {
    const gl = renderer.getContext(); this.r = renderer; this.ok = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')); this.scale = 1; this.glow = true; if (!this.ok) return;
    const T = (samples, type, depth) => new THREE.WebGLRenderTarget(4, 4, { samples, type, format: type === THREE.HalfFloatType ? THREE.RGBAFormat : THREE.RGBFormat, depthBuffer: depth, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }), light = gl.getExtension('EXT_color_buffer_float') ? THREE.UnsignedInt101111Type : THREE.HalfFloatType;
    this.rt = T(4, light, true); this.a = T(0, light, false); this.b = T(0, light, false); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.quad); this.scene.matrixWorldAutoUpdate = false;
    const mat = (uniforms, fragmentShader, toneMapped = false) => new THREE.ShaderMaterial({ uniforms, vertexShader: V, fragmentShader, depthTest: false, depthWrite: false, toneMapped });
    this.take = mat({ m: { value: null }, k: { value: new THREE.Vector2(1, 1) }, p: { value: new THREE.Vector2() } }, `uniform sampler2D m; uniform vec2 k, p; varying vec2 v; vec3 g(vec2 o){ return min(texture2D(m, min(v*k+o*p, k-p)).rgb, vec3(6.0)); } void main(){ vec3 c = (g(vec2(-2.0,-2.0))+g(vec2(2.0,-2.0))+g(vec2(-2.0,2.0))+g(vec2(2.0,2.0)))*0.25; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c*smoothstep(0.8, 2.2, l), 1.0); }`);
    this.blur = mat({ m: { value: null }, p: { value: new THREE.Vector2() } }, 'uniform sampler2D m; uniform vec2 p; varying vec2 v; void main(){ vec3 c = texture2D(m, v).rgb*0.227; c += (texture2D(m, v+p*1.385).rgb+texture2D(m, v-p*1.385).rgb)*0.316; c += (texture2D(m, v+p*3.231).rgb+texture2D(m, v-p*3.231).rgb)*0.0703; gl_FragColor = vec4(c, 1.0); }');
    this.last = mat({ m: { value: null }, b: { value: null }, k: { value: new THREE.Vector2(1, 1) }, p: { value: new THREE.Vector2() }, glow: { value: .22 }, crisp: { value: 0 }, asp: { value: 1 } }, `uniform sampler2D m, b; uniform vec2 k, p; uniform float glow, crisp, asp; varying vec2 v; vec3 g(vec2 o){ return texture2D(m, clamp(v*k+o*p, p*0.5, k-p*0.5)).rgb; }
      void main(){ vec3 c = g(vec2(0.0)); if (crisp > 0.0){ vec3 n = g(vec2(1.0,0.0)), s = g(vec2(-1.0,0.0)), e = g(vec2(0.0,1.0)), w = g(vec2(0.0,-1.0)); c = clamp(c+(c*4.0-n-s-e-w)*crisp, min(c, min(min(n,s),min(e,w))), max(c, max(max(n,s),max(e,w)))); }
        c += texture2D(b, v).rgb*glow; vec2 q = (v-0.5)*vec2(min(asp, 1.0)*0.4+0.6, 1.0); c *= 1.0-0.3*smoothstep(0.18, 0.66, dot(q, q)*1.35);
        gl_FragColor = vec4(c, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n gl_FragColor.rgb += (fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))-0.5)/255.0; }`, true);
    this.size = new THREE.Vector2();
  }
  // the target every material must be prepared for
  target() { return this.ok ? this.rt : null; }
  fit() { const s = this.r.getDrawingBufferSize(this.size), t = this.rt; if (t.width !== s.x || t.height !== s.y) { t.setSize(s.x, s.y); this.a.setSize(Math.max(4, s.x >> 3), Math.max(4, s.y >> 3)); this.b.setSize(this.a.width, this.a.height); } return s; }
  pass(m, to) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  draw(scene, camera, seen) {
    const r = this.r; if (!this.ok) { r.render(scene, camera); seen?.(); return; }
    const s = this.fit(), t = this.rt, k = Math.min(1, this.scale), w = Math.max(8, Math.round(s.x * k)), h = Math.max(8, Math.round(s.y * k)); t.viewport.set(0, 0, w, h); t.scissor.set(0, 0, w, h); t.scissorTest = true; r.setRenderTarget(t); r.render(scene, camera); seen?.();
    const auto = r.shadowMap.autoUpdate, clear = r.autoClear; r.shadowMap.autoUpdate = false; r.autoClear = false; const kx = w / s.x, ky = h / s.y;
    if (this.glow) { const T = this.take.uniforms; T.m.value = t.texture; T.k.value.set(kx, ky); T.p.value.set(1 / s.x, 1 / s.y); this.pass(this.take, this.a); const B = this.blur.uniforms; B.m.value = this.a.texture; B.p.value.set(1.6 / this.a.width, 0); this.pass(this.blur, this.b); B.m.value = this.b.texture; B.p.value.set(0, 1.6 / this.a.height); this.pass(this.blur, this.a); }
    const L = this.last.uniforms; L.m.value = t.texture; L.b.value = this.a.texture; L.glow.value = this.glow ? .22 : 0; L.k.value.set(kx, ky); L.p.value.set(1 / s.x, 1 / s.y); L.crisp.value = k < .98 ? .16 : .07; L.asp.value = s.x / s.y; this.pass(this.last, null); r.autoClear = clear; r.shadowMap.autoUpdate = auto;
  }
}
