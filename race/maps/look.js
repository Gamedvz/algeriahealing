// Shared look of every map: soft sun shadows, baked contact shade, and air whose colour comes from the sky picture.
import { SWELL_GLSL } from './sea.js';
import * as THREE from 'three';

export const look = {
  uTime: { value: 0 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() },
  uSky: { value: null }, uTurn: { value: 0 }, uHaze: { value: new THREE.Vector2(20, 200) }, // where the air starts, where it closes
  uDust: { value: new THREE.Vector4(.8, .6, .4, 0) },                                        // sandstorm or steam colour, amount
  uAir: { value: new THREE.Color(.7, .75, .8) },                                             // one plain mist colour
  uAO: { value: null }, uAORect: { value: new THREE.Vector4(0, 0, 1, 1) }, uAOTall: { value: 3 },
};
const AIR = `
uniform vec3 uAir; uniform float uTurn; uniform vec2 uHaze; uniform vec4 uDust;
vec3 airColor(vec3 r){ return mix(uAir, uDust.rgb, uDust.a); }
float airAmount(float d){ float f = max(0.0, d-uHaze.x)/uHaze.y; return 1.0-exp(-f*f*2.2-f*0.35); }`;
const C = THREE.ShaderChunk;
C.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vRay;\n#endif';
C.fog_vertex = '#ifdef USE_FOG\n vRay = (vec4(mvPosition.xyz, 0.0)*viewMatrix).xyz;\n#endif';
C.fog_pars_fragment = `#ifdef USE_FOG\n varying vec3 vRay;\n${AIR}\n#endif`;
C.fog_fragment = '#ifdef USE_FOG\n gl_FragColor.rgb = mix(gl_FragColor.rgb, airColor(vRay), airAmount(length(vRay)));\n#endif';

// Light 0 = the sun over everything that never moves; its shadow map is drawn once, when the map loads.
// Light 1 = same sun, no brightness of its own, a small shadow map for the few things that move.
// The penumbra widens with the distance to whatever blocks the sun (PCSS). SUN_SOFT 0 is the cheaper fixed blur.
C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.replace(/#endif\s*$/, '') + `
  #ifndef SUN_SOFT
    #define SUN_SOFT 0
  #endif
  #ifndef SUN_TAPS
    #define SUN_TAPS 4
  #endif
  float sunNoise(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(0.06711056, 0.00583715)))); }
  float sunShadow(sampler2D m, vec2 size, float bias, float spread, vec4 c){
    c.xyz /= c.w; if (c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0 || c.z > 1.0) return 1.0;
    vec2 asp = vec2(size.y/size.x, 1.0); float a = sunNoise(gl_FragCoord.xy)*6.2831853, tx = 1.0/size.y; mat2 R = mat2(cos(a), sin(a), -sin(a), cos(a)); float z = c.z+bias, r = 1.6*tx;
    #if SUN_SOFT == 1
      float n = 0.0, b = 0.0; for (int i = 0; i < 8; i++){ float t = (float(i)+0.5)/8.0, g = float(i)*2.3999632; float d = unpackRGBAToDepth(texture2D(m, c.xy + R*vec2(cos(g), sin(g))*asp*sqrt(t)*spread*0.10)); if (d < z){ n += 1.0; b += d; } }
      if (n < 0.5) return 1.0; r = clamp((z-b/n)*spread, 1.3*tx, 0.05); z -= min(0.0016, r*0.10);
    #endif
    #if SUN_SOFT == 0
      { vec2 q = c.xy*size-0.5, b = floor(q), k = smoothstep(0.0, 1.0, q-b); ivec2 o = ivec2(b), lim = ivec2(size)-1; // four neighbours, weighed smoothly: a soft edge without grain
        vec4 t = vec4(unpackRGBAToDepth(texelFetch(m, min(o, lim), 0)), unpackRGBAToDepth(texelFetch(m, min(o+ivec2(1,0), lim), 0)), unpackRGBAToDepth(texelFetch(m, min(o+ivec2(0,1), lim), 0)), unpackRGBAToDepth(texelFetch(m, min(o+ivec2(1,1), lim), 0))); t = step(vec4(z), t); return mix(mix(t.x, t.y, k.x), mix(t.z, t.w, k.x), k.y); }
    #endif
    float s = 0.0; for (int i = 0; i < SUN_TAPS; i++){ float t = (float(i)+0.5)/float(SUN_TAPS), g = float(i)*2.3999632; s += step(z, unpackRGBAToDepth(texture2D(m, c.xy + R*vec2(cos(g), sin(g))*asp*sqrt(t)*r))); }
    return s/float(SUN_TAPS);
  }
#endif`;
const call = /getShadow\( directionalShadowMap\[ i \], directionalLightShadow\.shadowMapSize, directionalLightShadow\.shadowIntensity, directionalLightShadow\.shadowBias, directionalLightShadow\.shadowRadius, vDirectionalShadowCoord\[ i \] \)/;
if (!call.test(C.lights_fragment_begin)) throw new Error('three.js changed its shadow code');
C.lights_fragment_begin = C.lights_fragment_begin.replace(call, 'sunShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] )*sunMoving')
  .replace('DirectionalLight directionalLight;', `DirectionalLight directionalLight; float sunMoving = 1.0;
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1 && ! defined( NO_MOVING )
    if (receiveShadow) sunMoving = sunShadow(directionalShadowMap[1], directionalLightShadows[1].shadowMapSize, directionalLightShadows[1].shadowBias, directionalLightShadows[1].shadowRadius, vDirectionalShadowCoord[1]);
  #endif`);

// light 1 only lends its shadow map, so its lighting and its second shadow look-up are skipped
{ const i = C.lights_fragment_begin.indexOf('NUM_DIR_LIGHTS > 0'), a = C.lights_fragment_begin.slice(0, i); let b = C.lights_fragment_begin.slice(i); b = b.replace(/UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS/, 'UNROLLED_LOOP_INDEX < 1').replace(/(RE_Direct\( directLight[^;]*;)/, '#if UNROLLED_LOOP_INDEX == 0\n$1\n#endif'); if (!/INDEX < 1/.test(b) || !/INDEX == 0/.test(b)) throw new Error('three.js changed its light loop'); C.lights_fragment_begin = a + b; }

// the air belongs to the light, so it is mixed in before the picture is turned into screen colours; the look is then the same with and without the glow step
C.tonemapping_fragment = C.fog_fragment + '\n' + C.tonemapping_fragment + '\n{ vec3 c = clamp(gl_FragColor.rgb, 0.0, 1.0); c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.05); gl_FragColor.rgb = max(mix(c, c*c*(3.0-2.0*c), 0.22), vec3(0.0)); }'; // a little more colour and contrast C.fog_fragment = '';

const AO = `uniform sampler2D uAO; uniform vec4 uAORect; uniform float uAOTall; varying vec3 vW;
float contact(){ vec2 a = texture2D(uAO, (vW.xz-uAORect.xy)/uAORect.zw).rg; return mix(a.r, 1.0, smoothstep(0.0, uAOTall, vW.y-a.g)); }`;
// colours far from the surface's own mean are pulled in: no pepper and salt at a distance
const CALM = '#ifdef USE_MAP\n diffuseColor.rgb = calm(diffuseColor.rgb, textureLod(map, vMapUv, 5.0).rgb);\n#endif';
const TRI = `
vec3 calm(vec3 c, vec3 m){ vec3 d = (c-m)/(m+0.04); return max(m+(m+0.04)*d/(1.0+0.45*abs(d)), vec3(0.0)); }vec4 tri(sampler2D m, vec3 p, vec3 w){ return texture2D(m, p.zy)*w.x + texture2D(m, p.xz)*w.y + texture2D(m, p.xy)*w.z; }`;
export const quality = { soft: 0, taps: 4, lite: 1, simple: 1 };
// phones: read only the soils and sides that really show at this spot
const TRIG = `
vec4 triG(sampler2D m, vec3 p, vec3 w, vec3 dx, vec3 dy){ vec4 r = vec4(0.0); float s = 0.0; if (w.x > 0.1){ r += textureGrad(m, p.zy, dx.zy, dy.zy)*w.x; s += w.x; } if (w.y > 0.1){ r += textureGrad(m, p.xz, dx.xz, dy.xz)*w.y; s += w.y; } if (w.z > 0.1){ r += textureGrad(m, p.xy, dx.xy, dy.xy)*w.z; s += w.z; } return r/max(s, 0.001); }
vec3 triN(sampler2D m, vec3 p, vec3 w, vec3 dx, vec3 dy){ vec3 r = vec3(0.0); if (w.x > 0.1){ vec2 n = textureGrad(m, p.zy, dx.zy, dy.zy).xy*2.0-1.0; r += vec3(0.0, n.y, n.x)*w.x; } if (w.y > 0.1){ vec2 n = textureGrad(m, p.xz, dx.xz, dy.xz).xy*2.0-1.0; r += vec3(n.x, 0.0, -n.y)*w.y; } if (w.z > 0.1){ vec2 n = textureGrad(m, p.xy, dx.xy, dy.xy).xy*2.0-1.0; r += vec3(n.x, n.y, 0.0)*w.z; } return r; }`;

/* Adds the look to a PBR material.
   kind: 'prop' | 'rock' (scan plus close-up tiling rock detail) | 'ground' (three scanned soils) | 'leaf' (cut-out plants)
   detail: { map, nor, scale, strength, strata } for rock; soils: [a, b, c] for ground */
// The simple look: one picture per surface, one sun, one sky colour, mist. No bumps, no reflections, no glow.
function plain(m, { kind = 'prop', detail, soils, scales = [.3, .3, .2], tints = [1, 1, 1], wind = 0, bright = 1, rim = 0 } = {}) {
  const leaf = kind === 'leaf', ground = kind === 'ground', strata = kind === 'rock' && detail?.strata, V3 = v => `vec3(${[].concat(v, v, v).slice(0, 3).map(x => (+x).toFixed(3)).join()})`, own = ground ? { mB: { value: soils[1].diff }, mC: { value: soils[2].diff }, nA: { value: soils[0].nor }, nB: { value: soils[1].nor } } : {};
  m.type = 'MeshLambertMaterial'; m.isMeshStandardMaterial = false; m.isMeshPhysicalMaterial = false; m.isMeshLambertMaterial = true; if (leaf || ground) m.normalMap = null; m.roughnessMap = m.metalnessMap = m.aoMap = m.bumpMap = m.envMap = null; m.combine = THREE.MultiplyOperation; m.reflectivity = 0; m.defines = { SUN_SOFT: 0, SUN_TAPS: 4 };
  if (kind === 'rock') { m.side = THREE.DoubleSide; m.shadowSide = THREE.BackSide; }
  if (leaf) { m.side = THREE.DoubleSide; m.alphaTest = .4; m.alphaToCoverage = true; m.transparent = false; m.depthWrite = true; }
  m.onBeforeCompile = s => { Object.assign(s.uniforms, look, own); const W = ground || strata;
    s.vertexShader = `uniform float uTime;${W ? ' varying vec3 vW;' : ''}${ground ? ' attribute vec4 mix4; varying vec4 vMix; varying vec3 vN;' : ''}${leaf ? ' attribute float vao; varying float vShut;' : ''}\n` + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      ${ground ? 'vMix = mix4; vN = normal;' : ''}${leaf ? 'vShut = vao;' : ''}${wind ? `{ vec3 o = vec3(0.0);
      #ifdef USE_INSTANCING
        o = instanceMatrix[3].xyz;
      #endif
        transformed.x += ${wind.toFixed(4)}*transformed.y*sin(uTime*1.3+o.x+transformed.y*0.6); }` : ''}`).replace('#include <project_vertex>', `#include <project_vertex>${W ? `
      { vec4 q = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        q = instanceMatrix*q;
      #endif
        vW = (modelMatrix*q).xyz; }` : ''}`);
    let f = `${W ? 'varying vec3 vW;' : ''}${ground ? ' varying vec4 vMix; varying vec3 vN; uniform sampler2D mB, mC, nA, nB;' : ''}${leaf ? ' varying float vShut;' : ''}\n` + s.fragmentShader;
    if (ground) f = f.replace('#include <map_fragment>', `{ vec3 n = abs(vN), w = vMix.xyz; vec2 big = vW.xz*${(scales[0] * .17).toFixed(4)}; vec3 a = texture2D(map, vW.xz*${scales[0].toFixed(3)}).rgb*${V3(tints[0])}, b = texture2D(mB, vW.xz*${scales[1].toFixed(3)}).rgb*${V3(tints[1])};
      vec3 q = vW*${scales[2].toFixed(3)}; vec3 k = pow(n, vec3(3.0)); k /= k.x+k.y+k.z; vec3 c = (texture2D(mC, q.zy).rgb*k.x + texture2D(mC, q.xz).rgb*k.y + texture2D(mC, q.xy).rgb*k.z)*${V3(tints[2])};
      vec3 h = w + 0.25*vec3(a.g, b.g, c.g)*step(0.004, w); float t = max(h.x, max(h.y, h.z))-0.25; w = max(h-t, 0.0); w /= w.x+w.y+w.z; float v = texture2D(map, big.yx).g, wet = smoothstep(0.25, 0.75, vMix.w*1.35-0.5*v);
      diffuseColor.rgb *= (a*w.x + b*w.y + c*w.z)*${bright.toFixed(3)}*(0.75+0.5*smoothstep(0.05, 0.5, v)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*0.45+uAir*0.05, wet); }`);
    else if (bright !== 1) f = f.replace('#include <map_fragment>', `#include <map_fragment>\n diffuseColor.rgb *= ${bright.toFixed(3)};`);
    if (ground) f = f.replace('#include <normal_fragment_maps>', `if (length(vRay) < 38.0) { vec2 a = texture2D(nA, vW.xz*${scales[0].toFixed(3)}).xy*2.0-1.0, b = texture2D(nB, vW.xz*${scales[1].toFixed(3)}).xy*2.0-1.0, q = (a*vMix.x+b*vMix.y)*(1.0-0.6*vMix.w)*(1.0-smoothstep(20.0, 38.0, length(vRay))); normal = normalize(normal + mat3(viewMatrix)*vec3(q.x, 0.0, -q.y)*0.9); }`).replace('#include <opaque_fragment>', `{ float fr = pow(1.0-clamp(dot(-normalize(vRay), vec3(0.0, 1.0, 0.0)), 0.0, 1.0), 3.0); outgoingLight = mix(outgoingLight, uAir, smoothstep(0.35, 0.9, vMix.w)*(0.06+0.42*fr)); }\n#include <opaque_fragment>`);
    if (rim) f = f.replace('#include <opaque_fragment>', `{ float e = pow(1.0-clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0); outgoingLight += (uAir*0.55 + 0.25)*diffuseColor.rgb*e*${(rim*2.4).toFixed(2)}; }\n#include <opaque_fragment>`);
    if (strata) f = f.replace('#include <color_fragment>', `#include <color_fragment>\n { float b = vW.y*0.34 + 0.9*sin(vW.x*0.021+vW.z*0.017); diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(${strata[0]}), vec3(${strata[1]}), smoothstep(0.25, 0.75, 0.5+0.3*sin(b*2.1)+0.2*sin(b*5.7+1.3))), ${(detail.strataAmount ?? .7).toFixed(2)}); }`);
    if (kind === 'rock') f = f.replace('#include <normal_fragment_begin>', '{ vec3 c = diffuseColor.rgb; c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 0.6); diffuseColor.rgb = c/(1.0+0.35*c); }\n#include <normal_fragment_begin>');
    if (leaf) f = f.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= 1.0-0.55*vShut;').replace('#include <alphatest_fragment>', '{ vec2 px = vMapUv*vec2(textureSize(map, 0)); diffuseColor.a *= 1.0+0.14*max(0.0, log2(max(dot(dFdx(px),dFdx(px)), dot(dFdy(px),dFdy(px))))); diffuseColor.a = clamp((diffuseColor.a-0.42)/max(fwidth(diffuseColor.a), 0.0001)+0.5, 0.0, 1.0); if (diffuseColor.a < 0.05) discard; }').replace('#include <normal_fragment_begin>', C.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
    s.fragmentShader = f; };
  m.customProgramCacheKey = () => JSON.stringify(['simple', rim, kind, scales, tints, wind, bright, strata, detail?.strataAmount]);
  m.clone = function () { const c = THREE.MeshStandardMaterial.prototype.clone.call(this); delete c.userData.dressed; return plain(c, { kind, detail, soils, scales, tints, wind, bright, rim }); }; return m;
}
export function dress(m, { kind = 'prop', detail, soils, scales = [.3, .3, .2], tints = [1, 1, 1], wind = 0, bright = 1, wet = 0, ao = true, glow = .5, card = false, dull = false, rim = 0 } = {}) {
  if (m.userData.dressed) return m; m.userData.dressed = true; m.userData.kind = kind; if (quality.simple) return plain(m, { kind, detail, soils, scales, tints, wind, bright, rim });
  const leaf = kind === 'leaf', ground = kind === 'ground', rock = kind === 'rock' && detail;
  if (leaf) { m.side = THREE.DoubleSide; m.alphaTest = .4; m.alphaToCoverage = true; m.transparent = false; m.depthWrite = true; }
  if (kind === 'rock') { m.side = THREE.DoubleSide; m.shadowSide = THREE.BackSide; } // scans are open shells: their backs must not be holes
  m.defines = { ...(m.defines || {}), SUN_SOFT: quality.soft, SUN_TAPS: quality.taps }; const lite = quality.lite; if (lite && leaf) Object.assign(m.defines, { NO_MOVING: 1, SUN_TAPS: 3 });
  const own = {}; if (rock) Object.assign(own, { dMap: { value: detail.map }, dNor: { value: detail.nor } });
  if (ground) Object.assign(own, { mB: { value: soils[1].diff }, nB: { value: soils[1].nor }, aB: { value: soils[1].arm }, mC: { value: soils[2].diff }, nC: { value: soils[2].nor }, aC: { value: soils[2].arm }, tA: { value: new THREE.Color().setScalar(1).fromArray([].concat(tints[0], tints[0], tints[0]).slice(0, 3)) }, tB: { value: new THREE.Color().fromArray([].concat(tints[1], tints[1], tints[1]).slice(0, 3)) }, tC: { value: new THREE.Color().fromArray([].concat(tints[2], tints[2], tints[2]).slice(0, 3)) } });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, look, own);
    s.vertexShader = `varying vec3 vW; uniform float uTime;\n${ground ? 'attribute vec4 mix4; varying vec4 vMix;' + (lite ? 'uniform sampler2D map, mB, mC; varying vec3 lA, lB, lC;' : '') : ''}${leaf ? 'attribute float vao; varying float vShut;' : ''}\n` + s.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${ground ? 'vMix = mix4;' + (lite ? 'lA = textureLod(map, vec2(0.5), 12.0).rgb; lB = textureLod(mB, vec2(0.5), 12.0).rgb; lC = textureLod(mC, vec2(0.5), 12.0).rgb;' : '') : ''}${leaf ? 'vShut = vao;' : ''}
        ${wind ? `{ vec3 o = vec3(0.0);
        #ifdef USE_INSTANCING
          o = instanceMatrix[3].xyz;
        #endif
          float k = ${wind.toFixed(4)}*transformed.y; transformed.x += k*(sin(uTime*1.3+o.x+transformed.y*0.6)+0.4*sin(uTime*3.1+transformed.x*2.0+o.z)); transformed.z += k*0.7*cos(uTime*1.1+o.z+transformed.x); }` : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 q = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          q = instanceMatrix*q;
        #endif
          vW = (modelMatrix*q).xyz; }`);
    let f = `${AO}\n${rock || ground ? TRI + (lite ? TRIG : '') : ''}\nuniform vec3 uSun, uSunCol;\n${lite ? 'vec3 gQx, gQy; vec2 gAx, gAy, gBx, gBy;' : ''}${rock ? 'uniform sampler2D dMap, dNor; vec3 dW; float gNear;' : ''}\n${ground ? 'varying vec4 vMix; ' + (lite ? 'varying vec3 lA, lB, lC; ' : '') + 'uniform sampler2D mB, nB, aB, mC, nC, aC; uniform vec3 tA, tB, tC; vec3 gW, gT; vec2 gA, gB; float gWet;' : ''}\n` + s.fragmentShader;
    if (ao) f = f.replace('#include <aomap_fragment>', `#include <aomap_fragment>
      { float k = contact(); reflectedLight.indirectDiffuse *= k; reflectedLight.indirectSpecular *= k*k; reflectedLight.directDiffuse *= 0.55+0.45*k; }`);
    if (leaf) f = f.replace('#include <normal_fragment_begin>', C.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'))
      .replace('#include <opaque_fragment>', `outgoingLight += diffuseColor.rgb*uSunCol*${glow.toFixed(2)}*pow(max(dot(normalize(vRay), uSun), 0.0), 3.0)*(1.0-0.5*vShut); { float nl = dot(normal, normalize((viewMatrix*vec4(uSun, 0.0)).xyz)); outgoingLight += diffuseColor.rgb*uSunCol*0.13*(max(0.0, (nl+0.6)/1.6)-max(0.0, nl))*contact()*(1.0-vShut); }\n#include <opaque_fragment>`)
      .replace('#include <alphatest_fragment>', `{ vec2 px = vMapUv*vec2(textureSize(map, 0)); float mip = max(0.0, 0.5*log2(max(dot(dFdx(px),dFdx(px)), dot(dFdy(px),dFdy(px))))); diffuseColor.a *= 1.0+0.28*mip; ${card ? 'diffuseColor.a *= smoothstep(0.10, 0.42, abs(dot(normalize(cross(dFdx(vW), dFdy(vW))), normalize(vRay))));' : ''} diffuseColor.a = clamp((diffuseColor.a-0.42)/max(fwidth(diffuseColor.a), 0.0001)+0.5, 0.0, 1.0); if (diffuseColor.a < 0.05) discard; }`);
    if (leaf) f = 'varying float vShut;\n' + f.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= 1.0-0.55*vShut;');
    if (rim) f = f.replace('#include <opaque_fragment>', `{ vec3 e = normalize(vViewPosition); float r = 1.0-max(dot(normal, e), 0.0); r = r*r*r*(0.35+0.65*max(0.0, (vec4(normal, 0.0)*viewMatrix).y+0.25)); outgoingLight += (airColor(normalize(vec3(vRay.x, 0.2, vRay.z)))*0.5+uSunCol*0.10)*r*${rim.toFixed(2)}; }\n#include <opaque_fragment>`);
    if (bright !== 1) f = f.replace('#include <map_fragment>', `#include <map_fragment>\n diffuseColor.rgb *= ${bright.toFixed(3)};`);
    if (rock) f = f.replace('#include <map_fragment>', `#include <map_fragment>
        { vec3 fn = normalize(cross(dFdx(vW), dFdy(vW))); dW = pow(abs(fn), vec3(4.0)); dW /= dW.x+dW.y+dW.z;
          ${lite ? 'gQx = dFdx(vW)*' + detail.scale.toFixed(3) + '; gQy = dFdy(vW)*' + detail.scale.toFixed(3) + ';' : ''} gNear = ${lite ? '1.0-smoothstep(13.0, 21.0, length(vRay))' : '1.0'}; if (gNear > 0.0){ vec3 d = ${lite ? 'triG' : 'tri'}(dMap, vW*${detail.scale.toFixed(3)}, dW${lite ? ', gQx, gQy' : ''}).rgb; float l = dot(d, vec3(0.3,0.6,0.1)); diffuseColor.rgb *= mix(1.0, clamp(l/${(detail.mean || .3).toFixed(3)}, 0.35, 1.9), ${(detail.strength ?? .6).toFixed(2)}*gNear); } diffuseColor.rgb = diffuseColor.rgb*${bright.toFixed(3)};
          ${detail.strata ? `float b = vW.y*0.34 + 0.9*sin(vW.x*0.021+vW.z*0.017) + 0.25*sin(vW.x*0.13-vW.z*0.11); float k1 = 0.5+0.5*sin(b*2.1), k2 = 0.5+0.5*sin(b*5.7+1.3), k3 = 0.5+0.5*sin(b*13.1);
          diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(${detail.strata[0]}), vec3(${detail.strata[1]}), smoothstep(0.25, 0.75, k1*0.6+k2*0.3+k3*0.1)), ${(detail.strataAmount ?? .7).toFixed(2)});` : ''} }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${lite ? `if (gNear > 0.0) normal = normalize(normal + (viewMatrix*vec4(gNear*triN(dNor, vW*${detail.scale.toFixed(3)}, dW, gQx, gQy)*${(detail.bump ?? .8).toFixed(2)}, 0.0)).xyz);` : `{ vec3 p = vW*${detail.scale.toFixed(3)}; vec2 nx = texture2D(dNor, p.zy).xy*2.0-1.0, ny = texture2D(dNor, p.xz).xy*2.0-1.0, nz = texture2D(dNor, p.xy).xy*2.0-1.0;
          vec3 add = vec3(0.0, nx.y, nx.x)*dW.x + vec3(ny.x, 0.0, -ny.y)*dW.y + vec3(nz.x, nz.y, 0.0)*dW.z; normal = normalize(normal + (viewMatrix*vec4(add*${(detail.bump ?? .8).toFixed(2)}, 0.0)).xyz); }`}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${CALM}`).replace(`diffuseColor.rgb *= ${bright.toFixed(3)};`, '').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = max(roughnessFactor, 0.78);');
    if (ground) f = f
      .replace('#include <map_fragment>', `gA = vW.xz*${scales[0].toFixed(3)}; gB = vW.xz*${scales[1].toFixed(3)}; { vec3 fn = normalize(cross(dFdx(vW), dFdy(vW))); gT = pow(abs(fn), vec3(4.0)); gT /= gT.x+gT.y+gT.z; }
        ${lite ? `gAx = dFdx(gA); gAy = dFdy(gA); gBx = dFdx(gB); gBy = dFdy(gB); gQx = dFdx(vW)*${scales[2].toFixed(3)}; gQy = dFdy(vW)*${scales[2].toFixed(3)}; vec3 a = vec3(0.0), a2 = vec3(1.0), b = a, b2 = a2, c = a, c2 = a2;
        if (vMix.x > 0.004) a = textureGrad(map, gA, gAx, gAy).rgb; if (vMix.x > 0.004 || vMix.w > 0.01) a2 = textureGrad(map, gA.yx*0.23+0.37, gAx.yx*0.23, gAy.yx*0.23).rgb; if (vMix.y > 0.004){ b = textureGrad(mB, gB, gBx, gBy).rgb; b2 = textureGrad(mB, gB.yx*0.21+0.7, gBx.yx*0.21, gBy.yx*0.21).rgb; } if (vMix.z > 0.004){ vec3 q = vW*${scales[2].toFixed(3)}; c = triG(mC, q, gT, gQx, gQy).rgb; c2 = triG(mC, q*0.19+0.3, gT, gQx*0.19, gQy*0.19).rgb; }` : `vec3 a = texture2D(map, gA).rgb, a2 = texture2D(map, gA.yx*0.23+0.37).rgb, b = texture2D(mB, gB).rgb, b2 = texture2D(mB, gB.yx*0.21+0.7).rgb, c = tri(mC, vW*${scales[2].toFixed(3)}, gT).rgb, c2 = tri(mC, vW*${(scales[2] * .19).toFixed(4)}+0.3, gT).rgb;`}
        ${lite ? '' : 'vec3 lA = textureLod(map, vec2(0.5), 12.0).rgb, lB = textureLod(mB, vec2(0.5), 12.0).rgb, lC = textureLod(mC, vec2(0.5), 12.0).rgb;'}
        a *= tA*mix(vec3(1.0), a2/lA, 0.55); b *= tB*mix(vec3(1.0), b2/lB, 0.55); c *= tC*mix(vec3(1.0), c2/lC, 0.7);
        vec3 h = vMix.xyz + 0.55*vec3(dot(a, vec3(0.6))/dot(lA*tA, vec3(0.6)), dot(b, vec3(0.6))/dot(lB*tB, vec3(0.6)), dot(c, vec3(0.6))/dot(lC*tC, vec3(0.6)))*step(0.004, vMix.xyz)*0.5; float t = max(h.x, max(h.y, h.z))-0.22; gW = max(h-t, 0.0); gW /= gW.x+gW.y+gW.z;
        gWet = clamp(vMix.w*1.35 - 0.55*(a2.g/lA.g)*vMix.w - 0.02, 0.0, 1.0); gWet = smoothstep(0.12, 0.5, gWet);
        diffuseColor.rgb = calm(a*gW.x + b*gW.y + c*gW.z, lA*tA*gW.x + lB*tB*gW.y + lC*tC*gW.z)*${bright.toFixed(3)}*mix(1.0, 0.42, gWet);`)
      .replace('#include <roughnessmap_fragment>', `${lite ? `vec3 arm = vec3(0.0); if (gW.x > 0.01) arm += textureGrad(roughnessMap, gA, gAx, gAy).rgb*gW.x; if (gW.y > 0.01) arm += textureGrad(aB, gB, gBx, gBy).rgb*gW.y; if (gW.z > 0.01) arm += triG(aC, vW*${scales[2].toFixed(3)}, gT, gQx, gQy).rgb*gW.z;` : `vec3 arm = texture2D(roughnessMap, gA).rgb*gW.x + texture2D(aB, gB).rgb*gW.y + tri(aC, vW*${scales[2].toFixed(3)}, gT).rgb*gW.z;`} float roughnessFactor = mix(clamp(arm.g, 0.3, 1.0), 0.06, gWet);`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = 0.0;')
      .replace('#include <normal_fragment_maps>', `{ ${lite ? `float nr = 1.0-smoothstep(22.0, 34.0, length(vRay)); vec3 up = vec3(0.0), si = up; if (nr > 0.0){ if (gW.x > 0.01){ vec2 n = textureGrad(normalMap, gA, gAx, gAy).xy*2.0-1.0; up += vec3(n.x, 0.0, -n.y)*gW.x; } if (gW.y > 0.01){ vec2 n = textureGrad(nB, gB, gBx, gBy).xy*2.0-1.0; up += vec3(n.x, 0.0, -n.y)*gW.y; } if (gW.z > 0.01) si = triN(nC, vW*${scales[2].toFixed(3)}, gT, gQx, gQy); up *= nr; si *= nr; }` : `vec3 q = vW*${scales[2].toFixed(3)}; vec2 na = texture2D(normalMap, gA).xy*2.0-1.0, nb = texture2D(nB, gB).xy*2.0-1.0, nx = texture2D(nC, q.zy).xy*2.0-1.0, ny = texture2D(nC, q.xz).xy*2.0-1.0, nz = texture2D(nC, q.xy).xy*2.0-1.0;
          vec3 up = vec3(na.x, 0.0, -na.y)*gW.x + vec3(nb.x, 0.0, -nb.y)*gW.y, si = vec3(0.0, nx.y, nx.x)*gT.x + vec3(ny.x, 0.0, -ny.y)*gT.y + vec3(nz.x, nz.y, 0.0)*gT.z;`} vec3 wn = normalize((vec4(normal, 0.0)*viewMatrix).xyz);
          wn = normalize(wn + (up + si*gW.z*1.2)*(1.0-0.93*gWet)); if (gWet > 0.5) wn = normalize(mix(wn, vec3(0.0,1.0,0.0), 0.5)); normal = normalize((viewMatrix*vec4(wn, 0.0)).xyz); }`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= arm.r;\n#include <aomap_fragment>');
    if (dull) f = f.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor = vec3(0.0); material.specularF90 = 0.0;');
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => JSON.stringify([kind, scales, wind, bright, wet, ao, glow, card, dull, rim, !!rock, rock && [detail.scale, detail.strength, detail.strata, detail.strataAmount, detail.bump, detail.mean], quality]);
  return m;
}

export function skyDome(tex) {
  const o = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...look, map: { value: tex } },
    vertexShader: 'varying vec3 vRay; void main(){ vRay = position; gl_Position = (projectionMatrix*vec4(mat3(viewMatrix)*position, 1.0)).xyww; }',
    fragmentShader: `uniform sampler2D map; varying vec3 vRay; ${AIR}
      void main(){ vec3 d = normalize(vRay); float e = asin(clamp(d.y,-1.,1.))*0.63661977; vec3 c = textureLod(map, vec2(fract(atan(d.z, d.x)*0.15915494+0.5+uTurn), clamp(1.0-e, 0.001, 0.999)), 0.0).rgb;
        gl_FragColor = vec4(mix(mix(c, uDust.rgb, uDust.a), airColor(d), 1.0-smoothstep(0.0, 0.16+0.5*uDust.a, d.y)), 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }` }));
  o.frustumCulled = false; o.renderOrder = 5; return o;
}

// Sprites that stay soft where they are far away: steam, dust, sand. rows: x y z size speed phase
export function puffs(rows, { color, opacity = .3, rise = 1, drift = [0, 0], life = 6, grow = 2, stretch = 1 }) {
  const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)); g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(rows.flatMap(r => r.slice(0, 4))), 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(rows.flatMap(r => r.slice(4, 6))), 2)); g.instanceCount = rows.length;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...look, col: { value: new THREE.Color(color) }, op: { value: opacity } },
    vertexShader: `attribute vec4 iA; attribute vec2 iB; uniform float uTime; varying vec2 vU; varying float vA; varying vec3 vRay;
      void main(){ float t = fract(uTime*iB.x/${life.toFixed(1)}+iB.y); vU = uv*2.0-1.0; vA = smoothstep(0.0,0.15,t)*(1.0-smoothstep(0.45,1.0,t)); float s = iA.w*(1.0+t*${grow.toFixed(2)}), a = iB.y*6.28+t*(iB.y-0.5)*3.0; vec2 q = mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy*s*vec2(${stretch.toFixed(2)},1.0);
        vec3 w = iA.xyz + vec3(${drift[0].toFixed(2)},${rise.toFixed(2)},${drift[1].toFixed(2)})*t*${life.toFixed(1)}*vec3(1.0, 1.0-0.35*t, 1.0); vec4 v = viewMatrix*vec4(w,1.0); v.xy += q; vRay = w-cameraPosition; vA *= smoothstep(1.0, 6.0, length(vRay)); gl_Position = projectionMatrix*v; }`,
    fragmentShader: `uniform vec3 col; uniform float op; varying vec2 vU; varying float vA; varying vec3 vRay; ${AIR}
      void main(){ float r = dot(vU,vU); if (r > 1.0) discard; float a = op*vA*pow(1.0-r, 1.6)*(0.75+0.25*sin(vU.x*5.0+vA*7.0)*cos(vU.y*4.0)); gl_FragColor = vec4(mix(col, airColor(vRay), airAmount(length(vRay))), a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 20; o.userData.fx = true; return o;
}

function sheet(X, Z) { const P = [], N = [], I = [], n = X.length; for (const z of Z) for (const x of X) { P.push(x, 0, z); N.push(0, 1, 0); } for (let j = 1; j < Z.length; j++) for (let i = 1; i < n; i++) { const a = (j - 1) * n + i - 1; I.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); return g; }
export function water(color, { size = 600, rough = .08, y = 0, x = 0, z = 0, wave = .35, grid = null } = {}) { // grid: [x lines, z lines] around the course gives the sheet a real swell
  const m = new THREE.MeshLambertMaterial({ color }); m.defines = { SUN_SOFT: 0, SUN_TAPS: 4 };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, look); s.vertexShader = 'varying vec3 vW;\n' + (grid ? 'uniform float uTime;\n' + SWELL_GLSL : '') + s.vertexShader.replace('#include <project_vertex>', (grid ? 'transformed.y += swell((modelMatrix*vec4(transformed,1.0)).xz, uTime);\n' : '') + '#include <project_vertex>\n vW = (modelMatrix*vec4(transformed,1.0)).xyz;');
    s.fragmentShader = 'uniform float uTime; uniform vec3 uSun, uSunCol; varying vec3 vW;\n' + (grid ? SWELL_GLSL : '') + s.fragmentShader.replace('#include <opaque_fragment>', `{ vec2 p = vW.xz; float t = uTime, far = 1.0/(1.0+length(vRay)*0.02); vec2 n = far*${(wave * .3).toFixed(3)}*(vec2(0.8, 0.6)*cos(dot(p, vec2(0.8, 0.6))*1.1+t*1.5) + vec2(-0.5, 0.86)*cos(dot(p, vec2(-0.5, 0.86))*2.3+t*2.2) + vec2(0.3, -0.95)*cos(dot(p, vec2(0.3, -0.95))*4.7+t*3.1)); vec2 sl = ${grid ? 'swellSlope(p, t)' : 'vec2(0.0)'}; vec3 N = normalize(vec3(n.x-sl.x, 1.0, n.y-sl.y)), E = normalize(vRay); float fr = pow(1.0-clamp(dot(-E, N), 0.0, 1.0), 4.0); outgoingLight = mix(outgoingLight, uAir, 0.08+0.6*fr) + uSunCol*0.8*pow(max(dot(reflect(E, N), uSun), 0.0), 90.0); }\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'water' + wave + !!grid; const o = new THREE.Mesh(grid ? sheet(...grid) : new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), m); o.position.set(x, y, z); o.receiveShadow = true; o.userData.noAO = true; return o;
}
