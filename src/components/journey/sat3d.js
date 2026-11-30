// Satélite 3D da estação Agente de IA (three.js): o modelo SSL-1300 do acervo NASA 3D Resources, iluminado pelo sol e
// pela Terra, com um monitor CRT de verdade preso ao corpo (caixa com as faces da foto do DEC VT100 e a tela de fósforo
// verde viva de crt.js). O movimento é físico: uma mola amortecida por eixo puxa a atitude para um alvo que vagueia
// devagar e se inclina para o ponteiro; a rolagem dá impulsos que o fazem balançar e assentar. Carregado sob demanda
// pelo motor (engine.js, satFrame); sem WebGL ou com movimento reduzido fica a imagem 2D.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const SCREEN = { x: 0.24, y: 0.236, w: 0.722, h: 0.593 };   // glass of the tube on the front texture (0..1)

// gentle value noise in time: sum of slow sines with incommensurate rates (never visibly loops)
const wander = (t, a, b, c) => Math.sin(t * a) * 0.6 + Math.sin(t * b + 1.7) * 0.3 + Math.sin(t * c + 4.1) * 0.1;

export async function createSat3D(canvas, crtCanvas) {
  const renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  // reflections: a neutral studio environment, dimmed, so metal and glass have something to reflect
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;
  // the sun from the upper left and slightly in front; the Earth's blue light from below; a faint cool rim
  const sun = new THREE.DirectionalLight(0xfff4e2, 3.4);
  sun.position.set(-6, 5, 7);
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0x0a1226, 0x3d6fb8, 0.9));
  const rim = new THREE.DirectionalLight(0x9fc2ff, 0.6);
  rim.position.set(5, -2, -6);
  scene.add(rim);
  const camera = new THREE.PerspectiveCamera(28, 1, 1, 6000);

  const root = new THREE.Group();     // positioned on screen; holds the attitude
  scene.add(root);
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync('/journey/ssl1300-q.glb');
  const model = gltf.scene;
  // materials: the model ships flat colours, all very rough; give each family a believable surface
  model.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    mats.forEach((m) => {
      const n = (m.name || '').toLowerCase();
      m.envMapIntensity = 1;
      if (n.includes('solarpanel') && !n.includes('bracket') && !n.includes('edges') && !n.includes('gold') && !n.includes('bronze') && !n.includes('black') && !n.includes('sil')) {
        m.color.multiplyScalar(0.55); m.metalness = 0.5; m.roughness = 0.22; m.envMapIntensity = 0.5;
      } else if (n.includes('gold') || n.includes('bronze')) {
        m.color.setRGB(0.83, 0.6, 0.22); m.metalness = 1; m.roughness = 0.34;
      } else if (n.includes('silver') || n.includes('sil') || n.includes('foil')) {
        m.metalness = 0.9; m.roughness = 0.3;
      } else if (n.includes('white') || n.includes('dish') || n.includes('mainbody22') || n.includes('default')) {
        m.metalness = 0; m.roughness = 0.55;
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

  // the CRT: a beige case whose front and right side are the photo of a real VT100, and the live phosphor screen
  const tl = new THREE.TextureLoader();
  const [front, side] = await Promise.all([tl.loadAsync('/journey/vt100-front.webp'), tl.loadAsync('/journey/vt100-side.webp')]);
  front.colorSpace = side.colorSpace = THREE.SRGBColorSpace;
  const cw = body.x * 0.72, ch = cw * (566 / 672), cd = cw * 0.8;
  const beige = new THREE.MeshStandardMaterial({ color: 0xcdc5b2, roughness: 0.55, metalness: 0 });
  const crt = new THREE.Group();
  const caseMesh = new THREE.Mesh(new THREE.BoxGeometry(cw * 0.97, ch * 0.97, cd), [
    new THREE.MeshStandardMaterial({ map: side, roughness: 0.55, transparent: true, alphaTest: 0.5 }), beige, beige, beige, beige, beige
  ]);
  crt.add(caseMesh);
  const frontMesh = new THREE.Mesh(new THREE.PlaneGeometry(cw, ch), new THREE.MeshStandardMaterial({ map: front, roughness: 0.5, transparent: true, alphaTest: 0.5 }));
  frontMesh.position.z = cd / 2 + 0.02;
  crt.add(frontMesh);
  const screenTex = new THREE.CanvasTexture(crtCanvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  const sw = cw * SCREEN.w, sh = ch * SCREEN.h;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }));
  screen.position.set(-cw / 2 + cw * SCREEN.x + sw / 2, ch / 2 - ch * SCREEN.y - sh / 2, cd / 2 + 0.05);
  crt.add(screen);
  // glass over the tube: faint reflections of the environment
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshPhysicalMaterial({ color: 0x000000, metalness: 0, roughness: 0.08, transparent: true, opacity: 0.18, envMapIntensity: 1.4 }));
  glass.position.copy(screen.position);
  glass.position.z += 0.06;
  crt.add(glass);
  // a little green light spilling from the tube onto whatever is in front of it
  const glow = new THREE.PointLight(0x55ff88, 0.6, cw * 2.5);
  glow.position.set(screen.position.x, screen.position.y, cd / 2 + cw * 0.3);
  crt.add(glow);
  crt.position.set(bodyC.x, bodyC.y, bodyBox.max.z + cd / 2 - cd * 0.25);
  root.add(crt);
  model.updateMatrixWorld(true);

  // attitude: a damped spring per axis (underdamped, so it overshoots a little and settles), target wandering slowly
  const att = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
  const K = 1.6, C = 2 * Math.sqrt(K) * 0.38;
  const BASE = { x: 0.24, y: -0.62, z: 0.05 };   // three-quarter view, a little from above: the body reads as a box
  let t = 0, W = 1, H = 1, ax = 0.5, ay = 0.5, pxW = 1;

  return {
    span: span,
    setSize(w, h, dpr, anchorX, anchorY, widthPx) {
      if (w !== W || h !== H) {
        W = w; H = h;
        renderer.setPixelRatio(dpr);
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }
      ax = anchorX; ay = anchorY; pxW = widthPx;
    },
    // input: mx, my in -1..1 (pointer), kick: scroll velocity in screens per second
    frame(dt, input) {
      dt = Math.min(dt, 0.05);
      t += dt;
      const tx = BASE.x + wander(t, 0.07, 0.031, 0.17) * 0.07 - input.my * 0.09;
      const ty = BASE.y + wander(t + 20, 0.05, 0.023, 0.13) * 0.12 + input.mx * 0.16;
      const tz = BASE.z + wander(t + 40, 0.06, 0.027, 0.11) * 0.05;
      att.vx += input.kick * 0.9 * dt;
      att.vz += input.kick * 0.5 * dt;
      att.vx += (-K * (att.x - tx) - C * att.vx) * dt;
      att.vy += (-K * (att.y - ty) - C * att.vy) * dt;
      att.vz += (-K * (att.z - tz) - C * att.vz) * dt;
      att.x += att.vx * dt; att.y += att.vy * dt; att.z += att.vz * dt;
      root.rotation.set(att.x, att.y, att.z);
      // place it: the wingspan covers widthPx on screen, centred on (ax, ay) in canvas pixels
      const fov = (camera.fov * Math.PI) / 180;
      const dist = (H / 2) / Math.tan(fov / 2) * (span / pxW);
      camera.position.set(0, 0, 0);
      camera.lookAt(0, 0, -1);
      const nx = (ax / W) * 2 - 1, ny = -((ay / H) * 2 - 1);
      const halfH = Math.tan(fov / 2) * dist, halfW = halfH * camera.aspect;
      root.position.set(nx * halfW, ny * halfH, -dist);
      // a slow bob in orbit
      root.position.x += wander(t + 60, 0.11, 0.043, 0.2) * span * 0.006;
      root.position.y += wander(t + 80, 0.09, 0.037, 0.19) * span * 0.005;
      screenTex.needsUpdate = true;
      renderer.render(scene, camera);
    },
    dispose() {
      renderer.dispose();
      pmrem.dispose();
    }
  };
}
