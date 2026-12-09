// Satélite 3D da estação Site (three.js): o modelo SSL-1300 do acervo NASA 3D Resources, iluminado pelo sol e pela
// Terra, com um monitor embutido no corpo (carcaça anodizada, moldura usinada com parafusos, a tela com o site vivo de
// screen.js numa janela de navegador, que de vez em quando sofre uma interferência: linhas rasgadas, cores separadas,
// estática, a página em preto e branco por instantes e às vezes rolando como sem sincronismo; LEDs de
// status e plaqueta), todo em geometria e canvas. O satélite vira o monitor
// quase de frente e flutua pouco: uma mola amortecida por eixo puxa a atitude para um alvo que vagueia devagar; o
// ponteiro e a rolagem só o tocam de leve. Carregado sob demanda pelo motor (engine.js, satFrame); sem WebGL ou com
// movimento reduzido a estação Site fica com a coluna de texto (e o Agente de IA com a imagem 2D do satélite).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { canvasFeed, envMap, prewarm, stepper } from './gl3d';

// gentle value noise in time: sum of slow sines with incommensurate rates (never visibly loops)
const wander = (t, a, b, c) => Math.sin(t * a) * 0.6 + Math.sin(t * b + 1.7) * 0.3 + Math.sin(t * c + 4.1) * 0.1;

// ---- surface detail, in the shader: the model ships flat colours and no texture coordinates, so the detail is
// computed from the position on the model (in the model's own frame, so it stays put as the satellite turns).
// Solar cells: the wing faces become a grid of dark blue cells with bright gaps, two busbars and fine fingers per
// cell, each cell a touch different in tint; the pattern fades to its average where a cell gets smaller than a few
// pixels (no shimmer). Foil: the thermal blankets crinkle in flat facets (a lattice noise interpolated linearly has a
// constant slope in each cell: the light catches each fold), as a bump in the shading.
const GLSL_COMMON = `
varying vec3 vSp;
varying vec3 vSn;
uniform vec3 uNS;
float sHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
`;
const GLSL_VERT = `
vSp = position * uNS;
vSn = normal;
`;
// faceted lattice noise (linear interpolation), two octaves on skewed lattices
const GLSL_FOIL = `
float fLin(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  float a = mix(mix(sHash(i), sHash(i + vec3(1, 0, 0)), f.x), mix(sHash(i + vec3(0, 1, 0)), sHash(i + vec3(1, 1, 0)), f.x), f.y);
  float b = mix(mix(sHash(i + vec3(0, 0, 1)), sHash(i + vec3(1, 0, 1)), f.x), mix(sHash(i + vec3(0, 1, 1)), sHash(i + vec3(1, 1, 1)), f.x), f.y);
  return mix(a, b, f.z);
}
float foilH(vec3 p) {
  vec3 q = p * uFoil;
  return fLin(q) + 0.45 * fLin(mat3(0.8, 0.36, -0.48, -0.6, 0.48, -0.64, 0.0, 0.8, 0.6) * q * 2.3 + 7.1);
}
vec3 bumpArb(vec3 pos, vec3 n, vec2 dh, float fd) {
  vec3 sx = dFdx(pos), sy = dFdy(pos);
  vec3 r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1) * fd;
  vec3 g = sign(det) * (dh.x * r1 + dh.y * r2);
  return normalize(abs(det) * n - g);
}
`;
// amp: the folds' depth (foil), in model units
function addDetail(m, kind, NS, amp) {
  m.userData.kind = kind;
  m.customProgramCacheKey = () => 'sat-' + kind;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNS = { value: NS };
    sh.uniforms.uFoil = { value: kind === 'foil' ? 0.9 : 0.0 };
    sh.uniforms.uAmp = { value: amp || 0.09 };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + GLSL_COMMON)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + GLSL_VERT);
    let fs = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL_COMMON + 'uniform float uFoil;\nuniform float uAmp;\n' + GLSL_FOIL);
    if (kind === 'cells') {
      fs = fs
        .replace('#include <color_fragment>', `#include <color_fragment>
  vec3 an = abs(vSn);
  vec2 uv = (an.x > an.y && an.x > an.z) ? vSp.yz : ((an.y > an.z) ? vSp.xz : vSp.xy);
  vec2 g = uv / vec2(2.3, 1.55);
  vec2 cf = fract(g), id = floor(g), w = fwidth(g);
  float fade = 1.0 - smoothstep(0.18, 0.42, max(w.x, w.y));
  vec2 e = min(cf, 1.0 - cf);
  float gap = 1.0 - smoothstep(0.035, 0.035 + w.x * 1.5, e.x);
  gap = max(gap, 1.0 - smoothstep(0.045, 0.045 + w.y * 1.5, e.y));
  float bus = 1.0 - smoothstep(0.012, 0.012 + w.x * 1.5, min(abs(cf.x - 0.33), abs(cf.x - 0.67)));
  float fy = fract(cf.y * 14.0), wy = w.y * 14.0;
  float fing = (1.0 - smoothstep(0.06, 0.06 + wy * 1.5, min(fy, 1.0 - fy))) * (1.0 - smoothstep(0.25, 0.6, wy));
  float h = sHash(vec3(id, 3.7));
  vec3 cell = vec3(0.028, 0.045, 0.11) * (0.82 + 0.36 * h) + vec3(0.0, 0.004, 0.012) * cf.y;
  vec3 col = mix(cell, vec3(0.42, 0.44, 0.47), max(gap * 0.9, bus * 0.6));
  col = mix(col, vec3(0.2, 0.21, 0.24), fing * 0.25);
  vec3 avg = vec3(0.05, 0.065, 0.12);
  diffuseColor.rgb = mix(avg, col, fade);
  float cellMetal = mix(0.0, 0.85, max(gap, bus) * fade);
  float cellRough = mix(0.2 + 0.08 * h, 0.38, max(gap, bus) * fade);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = cellRough;')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n  metalnessFactor = cellMetal;');
    } else if (kind === 'tiles') {
      // the bus's radiator: optical solar reflectors, small square mirrors in a grid with dark seams, each laid a hair
      // off flat (each reflects space and the Earth a little differently)
      fs = fs
        .replace('#include <color_fragment>', `#include <color_fragment>
  vec3 an = abs(vSn);
  vec2 uv = (an.x > an.y && an.x > an.z) ? vSp.yz : ((an.y > an.z) ? vSp.xz : vSp.xy);
  vec2 g = uv / 1.35;
  vec2 cf = fract(g), id = floor(g), w = fwidth(g);
  float fade = 1.0 - smoothstep(0.2, 0.45, max(w.x, w.y));
  vec2 e = min(cf, 1.0 - cf);
  float seam = (1.0 - smoothstep(0.03, 0.03 + w.x * 1.5, e.x));
  seam = max(seam, 1.0 - smoothstep(0.03, 0.03 + w.y * 1.5, e.y)) * fade;
  float th = sHash(vec3(id, 9.1)), th2 = sHash(vec3(id, 2.3));
  diffuseColor.rgb = mix(vec3(0.86, 0.88, 0.9) * (0.9 + 0.12 * th), vec3(0.03), seam);
  float tMetal = mix(1.0, 0.1, seam);
  float tRough = mix(0.06 + 0.08 * th, 0.7, seam);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = tRough;')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n  metalnessFactor = tMetal;')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  normal = normalize(normal + (vec3(th, th2, 0.5) - 0.5) * 0.09 * fade);');
    } else {
      // the blanket is sewn in panels: darker seams on a grid, the foil pillowing between them
      fs = fs.replace('#include <color_fragment>', `#include <color_fragment>
  vec3 fan = abs(vSn);
  vec2 fuv = (fan.x > fan.y && fan.x > fan.z) ? vSp.yz : ((fan.y > fan.z) ? vSp.xz : vSp.xy);
  vec2 fq = fuv / 7.0, ff = fract(fq), fwq = fwidth(fq);
  vec2 fe = min(ff, 1.0 - ff);
  float fsFade = 1.0 - smoothstep(0.08, 0.2, max(fwq.x, fwq.y));
  float fseam = max(1.0 - smoothstep(0.012, 0.012 + fwq.x * 1.5, fe.x), 1.0 - smoothstep(0.012, 0.012 + fwq.y * 1.5, fe.y)) * fsFade;
  diffuseColor.rgb *= 1.0 - 0.5 * fseam;`);
      fs = fs.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  {
    float fh = foilH(vSp) * uAmp - uAmp * 1.6 * (1.0 - smoothstep(0.0, 0.14, min(fe.x, fe.y))) * fsFade;
    vec2 dh = vec2(dFdx(fh), dFdy(fh));
    // fades out where the folds get smaller than a pixel or two
    float fw = length(fwidth(vSp * uFoil));
    dh *= 1.0 - smoothstep(0.35, 0.8, fw);
    normal = bumpArb(-vViewPosition, normal, dh, faceDirection);
  }`);
    }
    sh.fragmentShader = fs;
  };
}

// What the metal reflects: black space above, the Earth below (deep ocean, paler towards the limb, a few cloud
// streaks), the thin blue airglow at the horizon and the sun, where the sunlight comes from (sun below).
const ENV_FRAG = `
varying vec3 vD;
void main() {
  vec3 d = normalize(vD);
  float below = smoothstep(0.02, -0.06, d.y), lim = smoothstep(-0.7, -0.02, d.y);
  vec3 earth = mix(vec3(0.02, 0.07, 0.17), vec3(0.16, 0.3, 0.55), lim);
  float c = sin(d.x * 23.0 + sin(d.z * 11.0) * 2.0) * sin(d.z * 19.0 + d.x * 7.0);
  earth += vec3(0.22) * smoothstep(0.5, 0.95, c) * lim;
  vec3 col = mix(vec3(0.0012, 0.0016, 0.0035), earth, below);
  col += vec3(0.3, 0.55, 1.0) * exp(-abs(d.y + 0.01) * 50.0) * 0.7;
  vec3 S = normalize(vec3(-6.0, 5.0, 7.0));
  float sd = max(dot(d, S), 0.0);
  col += vec3(1.0, 0.96, 0.88) * (pow(sd, 1500.0) * 40.0 + pow(sd, 40.0) * 0.3);
  gl_FragColor = vec4(col, 1.0);
}`;

// scrCanvas: the monitor's screen (its size sets the screen's proportions)
// opts.shadow: the sun's shadow map size (phones and tablets: 1024; it is redrawn every frame)
// opts.glb: the model's bytes already downloaded (a promise of an ArrayBuffer, or of null: then it is fetched here)
// opts.mon: how much of the bus's front face the monitor takes (1: as the agent's terminal did; more: a larger screen)
// opts.step: awaited between the parts of the build (stepper, gl3d.js)
export async function createSat3D(canvas, scrCanvas, opts) {
  const O = opts || {};
  const step = stepper(O);
  const renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  // the sun's shadows: the bus shades the wings' roots, the antennas shade the bus
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  await step();
  // reflections: space, the Earth and the sun (ENV_FRAG), so the foil and the cells reflect where they are
  const envScene = new THREE.Scene();
  const envSky = new THREE.Mesh(
    new THREE.SphereGeometry(10, 64, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: ENV_FRAG
    })
  );
  envScene.add(envSky);
  const { pmrem, envRT } = await envMap(renderer, envScene, 0);
  envSky.geometry.dispose();
  envSky.material.dispose();
  scene.environment = envRT.texture;
  // everything this rig put on the GPU: geometries, materials, textures, the environment (renderer.dispose() alone
  // leaves them all behind)
  const free = () => {
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      (Array.isArray(o.material) ? o.material : o.material ? [o.material] : []).forEach((m) => {
        Object.values(m).forEach((v) => { if (v && v.isTexture) v.dispose(); });
        m.dispose();
      });
    });
    envRT.dispose();
    pmrem.dispose();
    renderer.dispose();
    // (the context itself is not forced lost: a remount on this same canvas, as React Fast Refresh does, reuses it;
    // once the canvas leaves the page the browser reclaims it)
  };
  scene.environmentIntensity = 1;
  // the sun from the upper left and slightly in front; the Earth's blue light from below; a faint cool rim
  const SUN = new THREE.Vector3(-6, 5, 7).normalize();
  const sun = new THREE.DirectionalLight(0xfff4e2, 3.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(O.shadow || 2048, O.shadow || 2048);
  sun.shadow.radius = 3;
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0x0a1226, 0x3d6fb8, 0.55));
  const rim = new THREE.DirectionalLight(0x9fc2ff, 0.6);
  rim.position.set(5, -2, -6);
  scene.add(rim);
  const camera = new THREE.PerspectiveCamera(28, 1, 1, 6000);

  const root = new THREE.Group();     // positioned on screen; holds the attitude
  scene.add(root);
  const loader = new GLTFLoader();
  let gltf;
  try {
    const buf = O.glb ? await O.glb : null;
    await step();
    gltf = buf ? await loader.parseAsync(buf, '/journey/') : await loader.loadAsync('/journey/ssl1300-q.glb');
  } catch (err) {
    // a failed load must not leave a live context behind
    free();
    throw err;
  }
  await step();
  const model = gltf.scene;
  // the model's node scale (its positions are quantized to -1..1): the detail shaders work in the model's units
  const NS = new THREE.Vector3(1, 1, 1);
  model.updateMatrixWorld(true);
  model.traverse((o) => { if (o.isMesh) o.getWorldScale(NS); });
  // materials: the model ships flat colours, all very rough; give each family a believable surface, the cells and
  // the blankets their detail (addDetail)
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    mats.forEach((m) => {
      const n = (m.name || '').toLowerCase();
      m.envMapIntensity = 1;
      const foil = (n.includes('-sm') && !n.includes('nofoil')) || n.includes('-foil');
      if (n.includes('solarpanel') && !n.includes('bracket') && !n.includes('edges') && !n.includes('gold') && !n.includes('bronze') && !n.includes('black') && !n.includes('sil')) {
        m.color.setRGB(1, 1, 1); m.metalness = 0; m.roughness = 0.22; m.envMapIntensity = 1.2;
        addDetail(m, 'cells', NS);
      } else if (n.includes('gold') || n.includes('bronze')) {
        m.color.setRGB(0.83, 0.6, 0.22); m.metalness = 1; m.roughness = 0.3;
        if (foil) addDetail(m, 'foil', NS);
      } else if (n.includes('black-foil')) {
        // black Kapton blanket (the bus's front, round the panel): glossy, so its folds catch the sun and the Earth
        m.color.setRGB(0.09, 0.09, 0.1); m.metalness = 0.7; m.roughness = 0.2;
        addDetail(m, 'foil', NS, 0.16);
      } else if (n.includes('silver') || n.includes('sil') || n.includes('foil')) {
        m.metalness = 0.9; m.roughness = 0.28;
        if (foil) addDetail(m, 'foil', NS, 0.1);
      } else if (n.includes('white') || n.includes('dish') || n.includes('mainbody22') || n.includes('default')) {
        m.metalness = 0; m.roughness = 0.55;
      } else if (n === 'lasercom-mainbody.002' || n === 'lasercom-mainbody') {
        m.color.setRGB(1, 1, 1);
        addDetail(m, 'tiles', NS);
      } else {
        m.metalness = 0.2; m.roughness = 0.6;
      }
      m.needsUpdate = true;
    });
  });
  // centre the model and measure it
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3());
  model.position.sub(centre);
  const holder = new THREE.Group();
  holder.add(model);
  root.add(holder);
  // the wings run along the longest axis; turn the model so they lie left-right and its body faces the camera
  const span = Math.max(size.x, size.y, size.z);
  if (size.z === span) holder.rotation.y = Math.PI / 2;
  else if (size.y === span) holder.rotation.z = Math.PI / 2;

  // the body: the middle slab of the model, where the wings are absent; the monitor goes on its front face
  const bodyBox = new THREE.Box3();
  const tmp = new THREE.Vector3();
  holder.updateMatrixWorld(true);
  model.traverse((o) => {
    if (!o.isMesh) return;
    const p = o.geometry.attributes.position;
    for (let i = 0; i < p.count; i += 3) {
      tmp.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
      if (Math.abs(tmp.x) < span * 0.09) bodyBox.expandByPoint(tmp);
    }
  });
  const body = bodyBox.getSize(new THREE.Vector3()), bodyC = bodyBox.getCenter(new THREE.Vector3());
  const sc = sun.shadow.camera;
  sc.left = sc.bottom = -span * 0.56;
  sc.right = sc.top = span * 0.56;
  sc.near = span * 0.2;
  sc.far = span * 2.2;
  sc.updateProjectionMatrix();
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = span * 0.0012;
  sun.target = root;

  // The monitor, built into the satellite's bus: not an object glued on, but an instrument panel of the spacecraft. A
  // dark mounting plate round a dark anodised housing; in it, a machined bezel held by four hex screws, the screen
  // (screen.js draws the live site in a browser window) behind glass that reflects the surroundings, three status LEDs
  // and an engraved plate. All geometry and canvas: it stays sharp however close the camera comes.
  const D = (w, h, draw) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d'), w, h);
    const tx = new THREE.CanvasTexture(c);
    tx.anisotropy = 8;
    return tx;
  };
  const plate = D(512, 96, (c, w, h) => {
    c.fillStyle = '#b9bdc4';
    c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(0,0,0,0.06)';
    for (let y = 0; y < h; y += 2) c.fillRect(0, y, w, 1);
    c.fillStyle = '#2a2d33';
    c.font = '700 34px ui-monospace, Consolas, monospace';
    c.fillText('ARCSEC · SITE NO AR', 22, 46);
    c.font = '600 22px ui-monospace, Consolas, monospace';
    c.fillText('S/N 0011-WEB   28 VDC', 22, 80);
  });
  plate.colorSpace = THREE.SRGBColorSpace;

  // sizes from the bus's front face; the display keeps its canvas's proportions
  const A = scrCanvas.width / scrCanvas.height, mk = O.mon || 1;
  const pw = Math.min(body.x * 0.46, body.y * 0.42 * A) * mk, ph = pw / A;
  const hw = pw * 1.16, hh = ph * 1.42, hd = pw * 0.07, lip = hh - ph * 1.12;
  const metal = (hex, rough, mt) => new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: mt });
  const panel = new THREE.Group();
  // a plain dark mounting plate: the bus keeps its own colours round it
  const mli = new THREE.Mesh(new THREE.PlaneGeometry(hw * 1.08, hh * 1.08), new THREE.MeshStandardMaterial({ color: 0x3a3f47, metalness: 0.6, roughness: 0.5 }));
  mli.position.z = 0.002;
  panel.add(mli);
  const housing = new THREE.Mesh(new RoundedBoxGeometry(hw, hh, hd, 4, hd * 0.35), metal(0x23272e, 0.42, 0.75));
  housing.position.z = hd / 2;
  panel.add(housing);
  // the bezel: a machined frame round the display, a little proud of the housing
  const sy = (hh - ph * 1.12) / 2 - 0.0;          // the display sits in the upper part; the lip below holds LEDs and plate
  const fr = new THREE.Shape();
  const bw = pw * 1.07, bh = ph * 1.1;
  fr.moveTo(-bw / 2, -bh / 2);
  fr.lineTo(bw / 2, -bh / 2);
  fr.lineTo(bw / 2, bh / 2);
  fr.lineTo(-bw / 2, bh / 2);
  fr.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-pw / 2, -ph / 2);
  hole.lineTo(-pw / 2, ph / 2);
  hole.lineTo(pw / 2, ph / 2);
  hole.lineTo(pw / 2, -ph / 2);
  hole.closePath();
  fr.holes.push(hole);
  const bezel = new THREE.Mesh(new THREE.ExtrudeGeometry(fr, { depth: hd * 0.18, bevelEnabled: true, bevelThickness: hd * 0.05, bevelSize: hd * 0.05, bevelSegments: 2 }), metal(0x7b828d, 0.28, 0.9));
  bezel.position.set(0, sy, hd);
  panel.add(bezel);
  // the display and its glass
  // (the page is drawn larger than it is seen: mipmaps keep its fine type from shimmering); fed through RGBA8 (gl3d.js)
  const scrFeed = canvasFeed(renderer, scrCanvas, { mip: true, aniso: 8 });
  const screenTex = scrFeed.texture;
  // Interference, in the screen's shader (frame() drives it; see there): gG how broken the signal is (0: clean),
  // gSeed the pattern of this instant, gMono black and white, gRoll the picture rolling up (sync lost), gBri its
  // brightness. Bands of rows torn sideways with a fine jitter on every row, the colours slipping apart, a noisy
  // tracking band, static and scanlines (in screen pixels: no moiré on the turned screen).
  const GU = { gG: { value: 0 }, gSeed: { value: 0 }, gMono: { value: 0 }, gRoll: { value: 0 }, gBri: { value: 1 } };
  const scrMat = new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false });
  scrMat.customProgramCacheKey = () => 'sat-screen';
  scrMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, GU);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float gG, gSeed, gMono, gRoll, gBri;
float gH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`)
      .replace('#include <map_fragment>', `#ifdef USE_MAP
  vec2 gUv = vMapUv, gDx = dFdx(vMapUv), gDy = dFdy(vMapUv);
  // sync lost: the picture rolls up and wraps round, a dark bar at the seam
  if (gRoll > 0.0) gUv.y = fract(gUv.y - gRoll);
  float gBar = step(0.0001, gRoll) * (1.0 - smoothstep(0.0, 0.025, abs(vMapUv.y - gRoll)));
  // torn bands: some bands of rows slide sideways, each its own way; every row jitters a little
  float gBh = 0.03 + 0.06 * gH(vec2(gSeed, 1.3));
  float gBand = floor((vMapUv.y + gSeed * 0.137) / gBh);
  float gTorn = step(0.7, gH(vec2(gBand, gSeed)));
  float gShift = (gH(vec2(gBand, gSeed + 7.7)) - 0.5) * 0.18 * gTorn;
  float gJit = (gH(vec2(floor(vMapUv.y * 260.0), gSeed + 2.0)) - 0.5) * 0.006;
  gUv.x += (gShift + gJit) * gG;
  // the colours slip apart, more in the torn bands (fetched with the screen's own gradients: no seams at the tears)
  float gCa = (0.003 + 0.01 * gTorn) * gG;
  vec4 gC = textureGrad(map, gUv, gDx, gDy);
  gC.r = textureGrad(map, gUv + vec2(gCa, 0.0), gDx, gDy).r;
  gC.b = textureGrad(map, gUv - vec2(gCa, 0.0), gDx, gDy).b;
  // a tracking band of noise, static all over, scanlines
  vec2 gPx = floor(gl_FragCoord.xy * 0.5);
  float gTb = fract(gSeed * 0.618);
  float gTrk = (1.0 - smoothstep(0.0, 0.035, abs(vMapUv.y - gTb))) * gG;
  gC.rgb = mix(gC.rgb, vec3(gH(gPx + gSeed * 3.1)), gTrk * 0.75);
  gC.rgb = mix(gC.rgb, vec3(gH(gPx + gSeed * 17.0)), 0.2 * gG);
  gC.rgb *= 1.0 - 0.22 * gG * step(2.0, mod(floor(gl_FragCoord.y), 3.0));
  // black and white, the brightness of the moment, the bar
  gC.rgb = mix(gC.rgb, vec3(dot(gC.rgb, vec3(0.2126, 0.7152, 0.0722))), gMono);
  gC.rgb *= gBri * (1.0 - 0.9 * gBar);
  diffuseColor *= gC;
#endif`);
  };
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), scrMat);
  screen.position.set(0, sy, hd + 0.001);
  panel.add(screen);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshPhysicalMaterial({ color: 0x000000, metalness: 0, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.08, transparent: true, opacity: 0.16, envMapIntensity: 1.6 }));
  glass.position.set(0, sy, hd + hd * 0.08);
  panel.add(glass);
  // four hex screws at the bezel's corners
  const screwG = new THREE.CylinderGeometry(hd * 0.16, hd * 0.16, hd * 0.12, 6);
  const screwM = metal(0xa8aeb8, 0.3, 0.95);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach((q) => {
    const sc = new THREE.Mesh(screwG, screwM);
    sc.rotation.x = Math.PI / 2;
    sc.position.set(q[0] * (bw / 2 - hd * 0.3), sy + q[1] * (bh / 2 - hd * 0.3), hd + hd * 0.24);
    panel.add(sc);
  });
  // the lip under the display: three status LEDs (one blinks: the site is serving) and the engraved plate
  const leds = [0x3dff8a, 0xffb347, 0x3dff8a].map((col, i) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(hd * 0.11, hd * 0.11, hd * 0.06, 16), new THREE.MeshStandardMaterial({ color: 0x111111, emissive: new THREE.Color(col), emissiveIntensity: i === 1 ? 0.4 : 1.6 }));
    m.rotation.x = Math.PI / 2;
    m.position.set(hw / 2 - hd * (0.7 + i * 0.5), -hh / 2 + lip * 0.5, hd + hd * 0.03);
    panel.add(m);
    return m;
  });
  const plateM = new THREE.Mesh(new THREE.PlaneGeometry(hw * 0.42, hw * 0.42 * (96 / 512)), new THREE.MeshStandardMaterial({ map: plate, roughness: 0.4, metalness: 0.7 }));
  plateM.position.set(-hw / 2 + hw * 0.25, -hh / 2 + lip * 0.5, hd + 0.002);
  panel.add(plateM);
  // a little of the screen's light on the bezel and the housing
  const glow = new THREE.PointLight(0xe4ecff, 0.3, pw * 2.2);
  glow.position.set(0, sy, hd + pw * 0.3);
  panel.add(glow);
  // the hardware round it, as on a flight unit: two handles on the sides (aluminium tube), rivets round the mounting
  // plate, and the harness: three sleeved cables leaving the housing's underside through connectors and running down
  // into the bus
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const alu = metal(0xc3c8cf, 0.24, 1);
  const tubeR = hd * 0.11;
  [-1, 1].forEach((sd) => {
    const x = sd * (hw / 2 + tubeR * 2.4), x0 = sd * (hw / 2 - tubeR);
    const path = new THREE.CatmullRomCurve3([V(x0, -hh * 0.3, hd * 0.5), V(x, -hh * 0.27, hd * 0.55), V(x, hh * 0.27, hd * 0.55), V(x0, hh * 0.3, hd * 0.5)], false, 'catmullrom', 0.2);
    panel.add(new THREE.Mesh(new THREE.TubeGeometry(path, 32, tubeR, 10, false), alu));
  });
  const rivG = new THREE.SphereGeometry(hd * 0.05, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2);
  rivG.rotateX(Math.PI / 2);
  const mw = (hw * 1.08) / 2 - hd * 0.16, mh = (hh * 1.08) / 2 - hd * 0.16;
  const rivPts = [];
  const nx = 12, ny = 9;
  for (let i = 0; i <= nx; i++) rivPts.push([-mw + (2 * mw * i) / nx, -mh], [-mw + (2 * mw * i) / nx, mh]);
  for (let j = 1; j < ny; j++) rivPts.push([-mw, -mh + (2 * mh * j) / ny], [mw, -mh + (2 * mh * j) / ny]);
  const rivets = new THREE.InstancedMesh(rivG, screwM, rivPts.length);
  const rm = new THREE.Matrix4();
  rivPts.forEach((p, i) => rivets.setMatrixAt(i, rm.makeTranslation(p[0], p[1], 0.004)));
  panel.add(rivets);
  const sleeve = new THREE.MeshStandardMaterial({ color: 0x17191d, roughness: 0.8, metalness: 0.05 });
  const connG = new THREE.CylinderGeometry(1, 1, 1, 14);
  [-0.3, -0.22, 0.32].forEach((fx, i) => {
    const x0 = fx * hw, r = hd * (i === 2 ? 0.11 : 0.085), dx = (i - 1) * hd;
    const cable = new THREE.CatmullRomCurve3([V(x0, -hh / 2 - hd * 0.2, hd * 0.5), V(x0, -hh / 2 - hd * 0.75, hd * 0.42), V(x0 + dx * 0.3, -hh / 2 - hd * 1.15, hd * 0.05), V(x0 + dx * 0.5, -hh / 2 - hd * 1.35, -hd * 0.6)]);
    panel.add(new THREE.Mesh(new THREE.TubeGeometry(cable, 32, r, 8, false), sleeve));
    const conn = new THREE.Mesh(connG, alu);
    conn.scale.set(r * 1.7, hd * 0.32, r * 1.7);
    conn.position.set(x0, -hh / 2 - hd * 0.12, hd * 0.5);
    panel.add(conn);
  });
  panel.position.set(bodyC.x, bodyC.y - body.y * 0.04, bodyBox.max.z - hd * 0.4);
  panel.traverse((o) => { if (o.isMesh && o !== screen && o !== glass) o.castShadow = o.receiveShadow = true; });
  root.add(panel);
  model.updateMatrixWorld(true);

  // attitude: a damped spring per axis (underdamped, so it overshoots a little and settles), target wandering slowly
  // The monitor is what the visitor reads: the satellite turns it nearly to face the camera (a slight angle keeps the
  // body reading as a box) and holds still, floating only a little; the spring is well damped, so a push settles
  // without swinging.
  const att = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
  const K = 1.6, C = 2 * Math.sqrt(K) * 0.7;
  const BASE = { x: 0.16, y: -0.42, z: 0.03 };
  let t = 0, W = 1, H = 1, DPR = 0, ax = 0.5, ay = 0.5, pxW = 1, aim = false;
  // the monitor's glass on the model (from its centre) and its width: the satellite is placed by it (setSize with
  // aim), so the site on it is where the layout wants it and as wide as it asks, whatever the perspective does to a
  // satellite seen this close
  const MC = new THREE.Vector3(panel.position.x, panel.position.y + sy, panel.position.z + hd), MW = pw * Math.cos(BASE.y);
  const mcw = new THREE.Vector3();
  // The sun's shadows are redrawn only when the satellite has moved or turned enough to show it: a quarter of a shadow
  // texel at the tips of the wings (the light moves with the satellite, so only its own motion changes the shadows).
  // Floating at rest it turns a few thousandths of a radian a second: the 189k-triangle depth pass then runs a few
  // times a second instead of every frame; while it travels with the scroll it still runs every frame.
  renderer.shadowMap.autoUpdate = false;
  const shTexel = (sc.right - sc.left) / sun.shadow.mapSize.x;
  const shP = new THREE.Vector3(), shQ = new THREE.Quaternion();
  let shOk = false;
  // Interference on the screen (the shader's GU): clean most of the time; every 3 to 7 seconds, at random, a burst of
  // under half a second made of two to four hits. Each hit lasts a few hundredths of a second: the rows tear, the
  // colours slip, static; most turn the page black and white, some dim it or flash it. Now and then the burst ends with
  // the picture rolling up once, as a set losing its sync. Between hits, and after, the page is straight back in colour.
  let gNext = 2 + Math.random() * 2.5, roll = null;
  const hits = [];

  const api = {
    span: span,
    // anchorX, anchorY: where the model's centre goes, widthPx: its wingspan on screen; or, with aimMonitor, where the
    // monitor's glass is centred and how wide it looks
    setSize(w, h, dpr, anchorX, anchorY, widthPx, aimMonitor) {
      // (the ratio too: a window dragged to a screen with another density keeps its CSS size)
      if (w !== W || h !== H || dpr !== DPR) {
        W = w; H = h; DPR = dpr;
        renderer.setPixelRatio(dpr);
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }
      ax = anchorX; ay = anchorY; pxW = widthPx; aim = !!aimMonitor;
    },
    // input: mx, my in -1..1 (pointer), kick: scroll velocity in screens per second
    frame(dt, input) {
      dt = Math.min(dt, 0.05);
      t += dt;
      const tx = BASE.x + wander(t, 0.07, 0.031, 0.17) * 0.02 - input.my * 0.02;
      const ty = BASE.y + wander(t + 20, 0.05, 0.023, 0.13) * 0.03 + input.mx * 0.04;
      const tz = BASE.z + wander(t + 40, 0.06, 0.027, 0.11) * 0.015;
      att.vx += input.kick * 0.2 * dt;
      att.vz += input.kick * 0.1 * dt;
      att.vx += (-K * (att.x - tx) - C * att.vx) * dt;
      att.vy += (-K * (att.y - ty) - C * att.vy) * dt;
      att.vz += (-K * (att.z - tz) - C * att.vz) * dt;
      att.x += att.vx * dt; att.y += att.vy * dt; att.z += att.vz * dt;
      root.rotation.set(att.x, att.y, att.z);
      const fov = (camera.fov * Math.PI) / 180, tf = Math.tan(fov / 2);
      camera.position.set(0, 0, 0);
      camera.lookAt(0, 0, -1);
      const nx = (ax / W) * 2 - 1, ny = -((ay / H) * 2 - 1);
      if (aim) {
        // the monitor's glass at the depth where it is pxW wide, centred on (ax, ay); the satellite turns round it
        mcw.copy(MC).applyEuler(root.rotation);
        const dm = (MW * (H / 2)) / tf / pxW;
        root.position.set(nx * tf * camera.aspect * dm - mcw.x, ny * tf * dm - mcw.y, -dm - mcw.z);
      } else {
        // place it: the wingspan covers widthPx on screen, centred on (ax, ay) in canvas pixels
        const dist = (H / 2) / tf * (span / pxW);
        const halfH = tf * dist, halfW = halfH * camera.aspect;
        root.position.set(nx * halfW, ny * halfH, -dist);
      }
      // a slow bob in orbit
      root.position.x += wander(t + 60, 0.11, 0.043, 0.2) * span * 0.0015;
      root.position.y += wander(t + 80, 0.09, 0.037, 0.19) * span * 0.0012;
      sun.position.copy(root.position).addScaledVector(SUN, span * 1.2);
      // the activity LED blinks: the site is serving
      leds[0].material.emissiveIntensity = Math.floor(t * 2.4) % 2 ? 1.9 : 0.3;
      // interference: a new burst when it is due, then this instant's state for the shader
      if (t >= gNext) {
        hits.length = 0;
        let s = t;
        for (let i = 0, n = 2 + Math.floor(Math.random() * 3); i < n; i++) {
          const d = 0.03 + Math.random() * 0.06, r = Math.random();
          hits.push({ a: s, b: s + d, g: 0.4 + Math.random() * 0.6, m: i === 0 || Math.random() < 0.7 ? 1 : 0, br: r < 0.2 ? 0.55 + Math.random() * 0.2 : r < 0.32 ? 1.2 : 1 });
          s += d + 0.02 + Math.random() * 0.05;
        }
        roll = Math.random() < 0.3 ? { a: s - 0.04, d: 0.22 + Math.random() * 0.1 } : null;
        gNext = s + 3 + Math.random() * 4;
      }
      let g = 0, mono = 0, bri = 1, rl = 0;
      for (const h of hits) if (t >= h.a && t < h.b) { g = h.g; mono = h.m; bri = h.br; }
      if (roll && t >= roll.a && t < roll.a + roll.d) {
        const p = (t - roll.a) / roll.d;
        rl = p * p * (3 - 2 * p);
        g = Math.max(g, 0.35);
        mono = 1;
      }
      GU.gG.value = g;
      GU.gMono.value = mono;
      GU.gBri.value = bri;
      GU.gRoll.value = rl;
      // (a new tear pattern about every 35 ms: the hits flicker instead of standing still)
      GU.gSeed.value = (Math.floor(t * 28) % 997) * 0.731 + 0.37;
      // the page redraws at most 30 times a second: upload it only when it changed
      if (input.scr !== false) scrFeed.update();
      if (!shOk || root.position.distanceTo(shP) > shTexel * 0.25 || root.quaternion.angleTo(shQ) > (shTexel * 0.25) / (span * 0.5)) {
        shP.copy(root.position);
        shQ.copy(root.quaternion);
        shOk = true;
        renderer.shadowMap.needsUpdate = true;
      }
      renderer.render(scene, camera);
    },
    dispose() {
      scrFeed.dispose();
      free();
    }
  };
  // ready before it is first seen (gl3d.js), drawn once at a provisional size into the hidden canvas
  await prewarm(renderer, scene, camera, [scrFeed], () => {
    api.setSize(360, 360, 1, 180, 180, 300, false);
    api.frame(0, { mx: 0, my: 0, kick: 0, scr: true });
  }, step);
  return api;
}
