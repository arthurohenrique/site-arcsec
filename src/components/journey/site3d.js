// Balão de sondagem da estação Agente de IA (three.js, carregado sob demanda pelo motor: engine.js, balloonFrame).
// Um balão de látex sobe levando, sob o paraquedas, um celular cuja tela é a conversa viva do agente (chat.js). O
// celular pendura como um pêndulo amortecido e gira devagar na linha; o vento e a rolagem o fazem balançar e
// assentar. Tudo é geometria feita aqui (sem modelos baixados). Luz: o sol alto à esquerda, como no céu do palco, e
// um branco suave vindo de baixo.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { canvasFeed, envMap, prewarm, stepper } from './gl3d';

// gentle value noise in time: sum of slow sines with incommensurate rates (never visibly loops)
const wander = (t, a, b, c) => Math.sin(t * a) * 0.6 + Math.sin(t * b + 1.7) * 0.3 + Math.sin(t * c + 4.1) * 0.1;

// aa: antialiasing (off for integrated GPUs; quality.js)
async function stage(canvas, fov, step, aa) {
  const renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: aa !== false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  // (the context and the environment map are two steps: see stepper, gl3d.js)
  await step();
  const room = new RoomEnvironment();
  const { pmrem, envRT } = await envMap(renderer, room, 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.45;
  const sun = new THREE.DirectionalLight(0xfff3e0, 3.0);
  sun.position.set(-6, 6, 5);
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0x9cc0ee, 0xf0ece4, 1.15));
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.05, 6000);
  const S = {
    renderer: renderer, scene: scene, camera: camera, W: 1, H: 1,
    size(w, h, dpr) {
      if (w === S.W && h === S.H && dpr === S.dpr) return;
      S.W = w;
      S.H = h;
      S.dpr = dpr;
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    },
    // the point `dist` in front of the camera that lands on canvas pixel (ax, ay)
    at(ax, ay, dist) {
      const f = Math.tan((camera.fov * Math.PI) / 360);
      return new THREE.Vector3(((ax / S.W) * 2 - 1) * f * dist * camera.aspect, -((ay / S.H) * 2 - 1) * f * dist, -dist);
    },
    // world units per screen pixel at distance `dist`
    unit(dist) {
      return (2 * Math.tan((camera.fov * Math.PI) / 360) * dist) / S.H;
    },
    // everything on the GPU: geometries, materials, textures, the environment (renderer.dispose() alone leaves them)
    dispose() {
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        (Array.isArray(o.material) ? o.material : o.material ? [o.material] : []).forEach((m) => {
          Object.values(m).forEach((v) => { if (v && v.isTexture) v.dispose(); });
          m.dispose();
        });
      });
      envRT.dispose();
      room.dispose();
      pmrem.dispose();
      renderer.dispose();
      // (the context itself is not forced lost: a remount on this same canvas, as React Fast Refresh does, reuses it;
      // once the canvas leaves the page the browser reclaims it)
    }
  };
  return S;
}

// a thin cord between two points
function cord(a, b, r, mat) {
  const d = new THREE.Vector3().subVectors(b, a), len = d.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 5, 1, true), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}
// a rounded rectangle with UVs over its full extent (for the phone's screen)
function roundRectGeo(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ShapeGeometry(s, 12);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - x) / w, (p.getY(i) - y) / h);
  return g;
}

// ================================================================ the balloon carrying a phone
// Units: the phone is 1 tall. The rig hangs from the point where the parachute's lines meet (the pivot): the phone
// below it on a short line, the parachute, a longer line and the balloon above it.
// The proportions are a liberty (a real one is ~40 phones tall). The wind aloft carries the balloon back and to the
// right of its payload, so balloon, parachute and phone read apart and the balloon stays whole under the menu.
// ps: the phone's size in the rig (it is the thing to read: drawn large against the balloon); the units above stay
// those of a phone 1 tall.
const B = { fov: 50, lean: 0.95, side: -0.55, lh: 0.42, lb: 0.45, R: 0.78, ps: 1.8 };

// opts.step: awaited between the parts of the build (stepper, gl3d.js); opts.aa: antialiasing (default on)
export async function createBalloon(canvas, phoneCanvas, opts) {
  const step = stepper(opts);
  const S = await stage(canvas, B.fov, step, opts && opts.aa);
  await step();
  const { scene } = S;
  const base = new THREE.Group();
  scene.add(base);
  const up = new THREE.Group();
  const hang = new THREE.Group();
  base.add(up, hang);
  const cordMat = new THREE.MeshStandardMaterial({ color: 0xc9c2b4, roughness: 0.8 });

  // ---- the phone, built as a flagship is: a titanium band with rounded corners and eased edges (the contour), the
  // front all glass (a thin black border round the live screen, the glass over it), the back in frosted glass with
  // the camera plateau (three lenses in steel rings, the flash); keys on the sides, antenna breaks in the band, the
  // port and speaker holes at the foot. A mount holds it by the top: two rubber-lined jaws on a block, a knurled knob,
  // and the eyelet the line is tied to.
  const phone = new THREE.Group();
  phone.scale.setScalar(B.ps);
  phone.position.y = -B.lh - (0.06 + 0.5) * B.ps;
  hang.add(phone);
  const PW = 0.49, PH = 1.0, PD = 0.056, PR = 0.078, BV = 0.013;
  const rrShape = (w, h, r) => {
    const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
    s.lineTo(x + w, y + h - r);
    s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
    s.lineTo(x + r, y + h);
    s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
    s.lineTo(x, y + r);
    s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
    return s;
  };
  const titanium = new THREE.MeshPhysicalMaterial({ color: 0x7d7f84, metalness: 1, roughness: 0.3, clearcoat: 0.4, clearcoatRoughness: 0.2 });
  const bandG = new THREE.ExtrudeGeometry(rrShape(PW - 2 * BV, PH - 2 * BV, PR - BV), { depth: PD - 2 * BV, bevelEnabled: true, bevelThickness: BV, bevelSize: BV, bevelSegments: 6, curveSegments: 20 });
  bandG.translate(0, 0, -(PD - 2 * BV) / 2);
  phone.add(new THREE.Mesh(bandG, titanium));
  // the agent's live chat, redrawn up to 30 times a second: fed through RGBA8 (gl3d.js)
  const feed = canvasFeed(S.renderer, phoneCanvas, { mip: true, aniso: (opts && opts.aniso) || 8 });
  const tex = feed.texture;
  // the screen keeps the chat's 390 x 844; the black border round it is thin and even
  const sh = PH - 0.032, sw = sh * (390 / 844);
  const front = new THREE.Mesh(roundRectGeo(PW - 0.008, PH - 0.008, PR - 0.004), new THREE.MeshStandardMaterial({ color: 0x040405, roughness: 0.18 }));
  front.position.z = PD / 2 + 0.0004;
  phone.add(front);
  const screen = new THREE.Mesh(roundRectGeo(sw, sh, PR - 0.014), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  screen.position.z = PD / 2 + 0.0008;
  phone.add(screen);
  const glass = new THREE.Mesh(roundRectGeo(PW - 0.008, PH - 0.008, PR - 0.004), new THREE.MeshPhysicalMaterial({ color: 0x000000, metalness: 0, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.03, transparent: true, opacity: 0.14, envMapIntensity: 1.5 }));
  glass.position.z = PD / 2 + 0.0013;
  phone.add(glass);
  const back = new THREE.Mesh(roundRectGeo(PW - 0.008, PH - 0.008, PR - 0.004), new THREE.MeshPhysicalMaterial({ color: 0x3b3d42, roughness: 0.55, metalness: 0.15, clearcoat: 0.5, clearcoatRoughness: 0.45 }));
  back.rotation.y = Math.PI;
  back.position.z = -PD / 2 - 0.0004;
  phone.add(back);
  // the camera plateau (top left, seen from the back) and its lenses
  const plat = new THREE.Mesh(new THREE.ExtrudeGeometry(rrShape(0.2, 0.2, 0.05), { depth: 0.006, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 3, curveSegments: 12 }), new THREE.MeshPhysicalMaterial({ color: 0x45474c, roughness: 0.25, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 }));
  plat.rotation.y = Math.PI;
  plat.position.set(0.122, 0.375, -PD / 2 - 0.0004);
  phone.add(plat);
  const steel = new THREE.MeshStandardMaterial({ color: 0x9a9da3, metalness: 1, roughness: 0.22 });
  const lensGlass = new THREE.MeshPhysicalMaterial({ color: 0x07080c, metalness: 0.2, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6 });
  [[0.165, 0.418], [0.165, 0.332], [0.079, 0.375]].forEach((q) => {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 0.016, 32), steel);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(q[0], q[1], -PD / 2 - 0.016);
    phone.add(ring);
    const lg = new THREE.Mesh(new THREE.CircleGeometry(0.028, 32), lensGlass);
    lg.rotation.y = Math.PI;
    lg.position.set(q[0], q[1], -PD / 2 - 0.0242);
    phone.add(lg);
  });
  const flash = new THREE.Mesh(new THREE.CircleGeometry(0.012, 20), new THREE.MeshStandardMaterial({ color: 0xe8e2cf, roughness: 0.4, emissive: 0x1a1812 }));
  flash.rotation.y = Math.PI;
  flash.position.set(0.079, 0.442, -PD / 2 - 0.0128);
  phone.add(flash);
  // keys: action and volume on the left, power on the right, a little proud of the band
  [[-1, 0.31, 0.045], [-1, 0.22, 0.085], [-1, 0.115, 0.085], [1, 0.17, 0.13]].forEach((k) => {
    const key = new THREE.Mesh(new RoundedBoxGeometry(0.012, k[2], 0.02, 3, 0.0045), titanium);
    key.position.set(k[0] * (PW / 2 + 0.002), k[1], 0);
    phone.add(key);
  });
  // antenna breaks: thin dark bands across the band, near the corners
  const brk = new THREE.MeshStandardMaterial({ color: 0x2a2b2e, roughness: 0.6 });
  [[-1, 0.43], [1, 0.43], [-1, -0.43], [1, -0.43]].forEach((q) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.006, PD - 2 * BV), brk);
    b.position.set(q[0] * (PW / 2 - 0.0015), q[1], 0);
    phone.add(b);
  });
  // the foot: the port and the speaker and microphone holes
  const holeM = new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.9 });
  const port = new THREE.Mesh(new RoundedBoxGeometry(0.07, 0.008, 0.016, 3, 0.0035), holeM);
  port.position.set(0, -PH / 2 + 0.002, 0);
  phone.add(port);
  const holeG = new THREE.CylinderGeometry(0.0038, 0.0038, 0.006, 10);
  [-0.17, -0.15, -0.13, -0.11, 0.11, 0.13, 0.15, 0.17].forEach((x) => {
    const h = new THREE.Mesh(holeG, holeM);
    h.position.set(x, -PH / 2 + 0.001, 0);
    phone.add(h);
  });
  // the mount
  const mountM = new THREE.MeshStandardMaterial({ color: 0x1b1c20, roughness: 0.5, metalness: 0.3 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.95 });
  const blk = new THREE.Mesh(new RoundedBoxGeometry(0.19, 0.034, PD + 0.034, 3, 0.008), mountM);
  blk.position.y = PH / 2 + 0.017;
  phone.add(blk);
  [-1, 1].forEach((sd) => {
    const jaw = new THREE.Mesh(new RoundedBoxGeometry(0.17, 0.085, 0.009, 3, 0.0035), mountM);
    jaw.position.set(0, PH / 2 - 0.022, sd * (PD / 2 + 0.0105));
    phone.add(jaw);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.06, 0.003), rubber);
    pad.position.set(0, PH / 2 - 0.028, sd * (PD / 2 + 0.0035));
    phone.add(pad);
  });
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.02, 18), mountM);
  knob.rotation.x = Math.PI / 2;
  knob.position.set(0.06, PH / 2 + 0.017, PD / 2 + 0.027);
  phone.add(knob);
  const eye = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.0045, 8, 24), steel);
  eye.position.set(0, PH / 2 + 0.052, 0);
  phone.add(eye);
  hang.add(cord(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -B.lh - 0.01, 0), 0.0028, cordMat));
  // the swivel where the lines meet: the phone turns on it without twisting the line
  const swivel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.045, 12), new THREE.MeshStandardMaterial({ color: 0x8f9298, metalness: 1, roughness: 0.3 }));
  swivel.position.y = -0.03;
  hang.add(swivel);
  await step();

  // ---- the parachute (open, as it rides up): gores of nylon with sewn seams, each bulging a little, the vent at the
  // apex, the hem at the skirt, and the shroud lines down to the ring at the pivot
  const rimY = 0.42, rimR = 0.25, apexY = 0.58, ventR = 0.035;
  const prof = [];
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * (Math.PI / 2);
    const r = rimR * Math.cos(a) * (1 - 0.06 * Math.sin(a * 2));
    prof.push(new THREE.Vector2(Math.max(ventR, r), rimY + (apexY - rimY) * Math.sin(a)));
  }
  const GORES = 12;
  const canG = new THREE.LatheGeometry(prof, GORES * 6);
  const cols = [];
  const pos = canG.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const ang = Math.atan2(z, x), g = (((ang + Math.PI) / (Math.PI * 2)) * GORES) % 1;
    // lighter in the middle of a gore, darker at the seam
    const seam = Math.abs(g - 0.5) > 0.42 ? 0.78 : 1;
    const c = (0.86 + 0.08 * Math.sin(g * Math.PI)) * seam;
    cols.push(c, c * 0.985, c * 0.96);
    const k = 1 + 0.035 * Math.sin(g * Math.PI);
    pos.setXYZ(i, x * k, pos.getY(i), z * k);
  }
  canG.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  canG.computeVertexNormals();
  const canopy = new THREE.Mesh(canG, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }));
  up.add(canopy);
  const hem = new THREE.Mesh(new THREE.TorusGeometry(rimR * 1.01, 0.006, 6, 72), new THREE.MeshStandardMaterial({ color: 0xbdb6a8, roughness: 0.8 }));
  hem.rotation.x = Math.PI / 2;
  hem.position.y = rimY;
  canopy.add(hem);
  for (let i = 0; i < GORES; i++) {
    const a = (i / GORES) * Math.PI * 2;
    up.add(cord(new THREE.Vector3(0, 0.012, 0), new THREE.Vector3(Math.cos(a) * rimR, rimY, Math.sin(a) * rimR), 0.0015, cordMat));
  }
  const ringM = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.004, 8, 20), new THREE.MeshStandardMaterial({ color: 0x8f9298, metalness: 1, roughness: 0.3 }));
  ringM.rotation.x = Math.PI / 2;
  ringM.position.y = 0.012;
  up.add(ringM);

  // ---- the line to the balloon and the balloon: milky latex, stretched thin at altitude
  const neckY = apexY + B.lb;
  up.add(cord(new THREE.Vector3(0, apexY, 0), new THREE.Vector3(0, neckY, 0), 0.0045, cordMat));
  const R = B.R;
  const bp = [[0.0, -1.2], [0.05, -1.19], [0.08, -1.13], [0.2, -1.04], [0.42, -0.9], [0.64, -0.7], [0.83, -0.44], [0.95, -0.16], [1.0, 0.12], [0.98, 0.38], [0.9, 0.62], [0.75, 0.83], [0.53, 0.97], [0.28, 1.04], [0.0, 1.06]];
  const ballG = new THREE.LatheGeometry(bp.map((p) => new THREE.Vector2(p[0] * R, p[1] * R)), 72);
  // stretched latex is milky: thin where we look straight through it (the sky shows behind), dense at the edges,
  // and it glows with the sunlight coming through from above
  const latex = new THREE.MeshPhysicalMaterial({
    color: 0xf7f4ee, roughness: 0.38, metalness: 0, transparent: true, depthWrite: false,
    sheen: 0.7, sheenRoughness: 0.4, sheenColor: new THREE.Color(0xffffff), clearcoat: 0.6, clearcoatRoughness: 0.14,
    emissive: new THREE.Color(0x6f6a60)
  });
  // Latex details, in the balloon's own space (vB, in radii): the film is uneven (soft blotches), and near the neck,
  // where it is gathered, it is thicker and creased in fine radial folds.
  latex.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vB;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = position / ' + R.toFixed(3) + ';');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vB;\n' +
        'float hB(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }\n' +
        'float nB(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);\n' +
        '  return mix(mix(mix(hB(i), hB(i + vec3(1,0,0)), f.x), mix(hB(i + vec3(0,1,0)), hB(i + vec3(1,1,0)), f.x), f.y),\n' +
        '             mix(mix(hB(i + vec3(0,0,1)), hB(i + vec3(1,0,1)), f.x), mix(hB(i + vec3(0,1,1)), hB(i + vec3(1,1,1)), f.x), f.y), f.z); }')
      .replace(
        '#include <opaque_fragment>',
        'float fr = 1.0 - abs(dot(normalize(normal), normalize(vViewPosition)));\n' +
          'float blot = nB(vB * 3.1) * 0.6 + nB(vB * 7.3) * 0.4;\n' +
          'float neck = 1.0 - smoothstep(-1.15, -0.55, vB.y);\n' +
          'float fold = neck * (0.5 + 0.5 * sin(atan(vB.z, vB.x) * 34.0 + blot * 3.0));\n' +
          // (fr can come out a hair below 0 in float: pow with a negative base is undefined in GLSL)
          'diffuseColor.a = mix(0.46, 0.97, pow(max(fr, 0.0), 1.3)) + (blot - 0.5) * 0.12 + neck * 0.3;\n' +
          'diffuseColor.a = clamp(diffuseColor.a, 0.0, 1.0);\n' +
          'outgoingLight *= 1.0 - fold * 0.22 - (blot - 0.5) * 0.06;\n' +
          'outgoingLight += vec3(1.0, 0.97, 0.92) * 0.22 * (1.0 - fr) * (1.0 - neck);\n' +
          // (seen edge-on the film is thicker: a faint amber, as stretched latex is; the cap at the top, stretched
          // most, is the clearest part)
          'outgoingLight *= mix(vec3(1.0), vec3(1.0, 0.93, 0.82), pow(max(fr, 0.0), 2.0) * 0.5);\n' +
          'diffuseColor.a *= 1.0 - smoothstep(0.55, 1.0, vB.y) * 0.18;\n' +
          '#include <opaque_fragment>'
      );
  };
  const ball = new THREE.Mesh(ballG, latex);
  ball.position.y = neckY + 1.2 * R;
  up.add(ball);
  // the neck: a short latex tube folded over and tied, with the cord wound round it
  const neckMat = new THREE.MeshStandardMaterial({ color: 0xe4ddd0, roughness: 0.55, transparent: true, opacity: 0.92 });
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.26, 14), neckMat);
  tube.position.y = neckY + 0.1;
  up.add(tube);
  [0.02, 0.05, 0.08].forEach((dy) => {
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 6, 18), cordMat);
    wrap.rotation.x = Math.PI / 2;
    wrap.position.y = neckY + dy;
    up.add(wrap);
  });

  // ---- motion: a chain driven from the top. The balloon is what the air moves: gusts push it around its place and
  // it bobs on its own buoyancy. The parachute hangs from it and follows late, as a pendulum under the balloon; the
  // phone hangs from the parachute and follows later still, as a second pendulum, turning slowly on its line. So a
  // push travels down: the balloon leads, the line tilts, the parachute swings, the phone swings after it.
  // The balloon also spins slowly on its line (the blotches and the folds at the neck show it), its thin latex
  // breathes and wobbles after a jolt, and the parachute's canopy flutters in the air going past.
  const Y = new THREE.Vector3(0, 1, 0);
  const rest = new THREE.Vector3(0, neckY, 0).applyEuler(new THREE.Euler(-B.lean, 0, B.side));   // neck, from the pivot
  const bal = { p: new THREE.Vector3(), v: new THREE.Vector3() };    // balloon: offset from its place
  const piv = { p: new THREE.Vector3(), v: new THREE.Vector3(), a: new THREE.Vector3() };   // pivot: offset, under it
  const sw2 = { x: 0, z: 0, vx: 0, vz: 0, yaw: -0.3, vyaw: 0 };   // phone: swing angles, turn on the line
  const wob = { e: 0, v: 0 }, gust = new THREE.Vector3(), dir = new THREE.Vector3(), prevV = new THREE.Vector3();
  let t = 0, ax = 0, ay = 0, pxH = 260, spin = 0, spinV = 0.05;
  const api = {
    setSize(w, h, dpr, anchorX, anchorY, phonePx) {
      S.size(w, h, dpr);
      ax = anchorX;
      ay = anchorY;
      pxH = phonePx;
    },
    frame(dt, input) {
      dt = Math.min(dt, 0.05);
      t += dt;
      // the balloon: a soft spring to its place, pushed by gusts (slow drifts with quicker turbulence on top) and by
      // the scroll; vertically it bobs on its buoyancy
      gust.set(
        wander(t, 0.11, 0.043, 0.29) * 0.26 + wander(t + 3, 0.71, 1.13, 1.9) * 0.1 + input.mx * 0.08,
        wander(t + 7, 0.19, 0.067, 0.41) * 0.09 + wander(t + 5, 0.93, 1.41, 2.3) * 0.03,
        wander(t + 13, 0.09, 0.037, 0.23) * 0.2
      );
      const kb = 1.1, cb = 2 * Math.sqrt(kb) * 0.35;
      bal.v.x += (kb * (gust.x - bal.p.x) - cb * bal.v.x) * dt;
      bal.v.y += (kb * 1.6 * (gust.y - bal.p.y) - cb * bal.v.y) * dt + input.kick * 0.22 * dt;
      bal.v.z += (kb * (gust.z - bal.p.z) - cb * bal.v.z) * dt;
      bal.v.x += input.kick * 0.12 * dt;
      bal.p.addScaledVector(bal.v, dt);
      // the parachute: a pendulum hanging from the balloon (it lags sideways, stays on its line vertically)
      const kp = 1.5, cp = 2 * Math.sqrt(kp) * 0.14;
      piv.a.set(kp * (bal.p.x - piv.p.x) - cp * piv.v.x, 0, kp * (bal.p.z - piv.p.z) - cp * piv.v.z);
      piv.v.x += piv.a.x * dt;
      piv.v.z += piv.a.z * dt;
      piv.p.x += piv.v.x * dt;
      piv.p.z += piv.v.z * dt;
      piv.p.y = bal.p.y;
      // the line from the pivot to the balloon's neck sets the tilt of everything above the pivot
      dir.copy(rest).add(bal.p).sub(piv.p).normalize();
      up.quaternion.setFromUnitVectors(Y, dir);
      // the phone: a pendulum under the pivot, thrown the other way when the pivot accelerates
      const L = B.lh + 0.56 * B.ps, K = 3.4 * (0.98 / L), C = 2 * Math.sqrt(K) * 0.1;
      sw2.vz += (-K * sw2.z - C * sw2.vz - piv.a.x / L + wander(t + 11, 0.47, 0.83, 1.7) * 0.06) * dt;
      sw2.vx += (-K * sw2.x - C * sw2.vx + piv.a.z / L + wander(t + 17, 0.39, 0.77, 1.5) * 0.03 + input.kick * 0.4) * dt;
      sw2.x += sw2.vx * dt;
      sw2.z += sw2.vz * dt;
      hang.rotation.set(sw2.x, 0, sw2.z);
      const ty = -0.3 + wander(t + 30, 0.05, 0.021, 0.13) * 0.28 + input.mx * 0.3;
      sw2.vyaw += (-0.6 * (sw2.yaw - ty) - 0.5 * sw2.vyaw) * dt;
      sw2.yaw += sw2.vyaw * dt;
      phone.rotation.y = sw2.yaw;
      // the balloon spins slowly on its line, now one way, now the other
      spinV += ((wander(t + 40, 0.031, 0.013, 0.07) * 0.16) - spinV) * Math.min(1, dt * 0.4);
      spin += spinV * dt;
      ball.rotation.y = spin;
      // its latex breathes, and wobbles after a jolt (the balloon's acceleration feeds a soft, quick oscillator)
      const jolt = prevV.distanceTo(bal.v) / Math.max(dt, 1e-3);
      prevV.copy(bal.v);
      wob.v += (-(6.3 * 6.3) * wob.e - 1.6 * wob.v + Math.min(jolt, 3) * 0.35) * dt;
      wob.e += wob.v * dt;
      const e = 0.007 * Math.sin(t * 1.3) + 0.004 * Math.sin(t * 2.3 + 1.1) + wob.e * 0.02;
      ball.scale.set(1 + e, 1 - e * 1.4, 1 + e);
      // the canopy flutters: its rim breathes unevenly and it turns a little in the airflow
      const f = Math.sin(t * 5.1) * 0.05 + Math.sin(t * 8.3 + 1.3) * 0.025 + Math.sin(t * 13.1 + 0.4) * 0.012;
      canopy.scale.set(1 + f, 1 - f * 0.8, 1 + f * 0.7);
      canopy.rotation.set(Math.sin(t * 3.7) * 0.04, Math.sin(t * 0.6) * 0.3, Math.sin(t * 4.3 + 1) * 0.04);
      // place it: the phone (B.ps units) is pxH tall on screen, its centre at rest over (ax, ay); the chain moves
      // around that
      const dist = 1 / S.unit(1) / (pxH / B.ps);
      const p = S.at(ax, ay, dist);
      base.position.set(p.x + piv.p.x, p.y + 0.56 * B.ps + B.lh + piv.p.y, p.z + piv.p.z);
      if (input.scr) feed.update();
      S.renderer.render(scene, S.camera);
      return null;
    },
    dispose() {
      S.dispose();
      feed.dispose();
    }
  };
  // ready before it is first seen (gl3d.js), drawn once at a provisional size into the hidden canvas
  await prewarm(S.renderer, scene, S.camera, [feed], () => {
    api.setSize(360, 360, 1, 180, 240, 200);
    api.frame(0, { mx: 0, my: 0, kick: 0, scr: true });
  }, step);
  return api;
}
