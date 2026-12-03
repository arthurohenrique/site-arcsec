// Shared pieces of the 3D objects (site3d.js, sat3d.js, cupola3d.js): how a live 2D canvas becomes a texture without
// stalling the GPU, and how a scene is made ready before its first visible frame.
import * as THREE from 'three';

// A live canvas (the phone's site, the agent's terminal, the checklist) as an sRGB texture, fed through a plain RGBA8
// staging texture. Uploading a canvas straight into an sRGB texture (SRGB8_ALPHA8) leaves the browser's fast GPU copy
// path: measured ~11 ms of GPU per upload of the phone's 624 x 1350 screen, 30 times a second. Into RGBA8 the same
// upload is ~1.7 ms; one pass then decodes it into the sRGB texture (the GPU encodes it back on write), so the texture
// holds the canvas's exact bytes (checked: 0 bytes differ) and is filtered and mipmapped exactly as before.
const FEED_VS = 'varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const FEED_FS = [
  'uniform sampler2D src;',
  'varying vec2 vUv;',
  'vec3 dec(vec3 c) { return mix(c * 0.0773993808, pow(c * 0.9478672986 + 0.0521327014, vec3(2.4)), step(0.04045, c)); }',
  'void main() { vec4 c = texture2D(src, vUv); gl_FragColor = vec4(dec(c.rgb), c.a); }'
].join('\n');

// opts.mip: mipmaps (and trilinear filtering), opts.aniso: anisotropy; as the CanvasTexture it replaces had them
export function canvasFeed(renderer, canvas, opts) {
  const O = opts || {};
  const src = new THREE.CanvasTexture(canvas);
  src.generateMipmaps = false;
  src.minFilter = THREE.NearestFilter;
  src.magFilter = THREE.NearestFilter;
  const rt = new THREE.WebGLRenderTarget(canvas.width, canvas.height, {
    depthBuffer: false,
    colorSpace: THREE.SRGBColorSpace,
    generateMipmaps: !!O.mip,
    minFilter: O.mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    anisotropy: O.aniso || 1
  });
  const mat = new THREE.ShaderMaterial({ uniforms: { src: { value: src } }, vertexShader: FEED_VS, fragmentShader: FEED_FS, depthTest: false, depthWrite: false });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false;
  const cam = new THREE.OrthographicCamera();
  return {
    texture: rt.texture,
    quad: quad,
    cam: cam,
    // the canvas changed: upload it and refresh the texture (and its mipmaps)
    update() {
      if (rt.width !== canvas.width || rt.height !== canvas.height) rt.setSize(canvas.width, canvas.height);
      src.needsUpdate = true;
      const prev = renderer.getRenderTarget(), ac = renderer.autoClear;
      renderer.autoClear = false;
      renderer.setRenderTarget(rt);
      renderer.render(quad, cam);
      renderer.setRenderTarget(prev);
      renderer.autoClear = ac;
    },
    dispose() {
      src.dispose();
      rt.dispose();
      mat.dispose();
      quad.geometry.dispose();
    }
  };
}

// Before the first visible frame: every shader program is compiled off the main thread (KHR_parallel_shader_compile;
// three.js otherwise compiles on first use, which froze the page for ~1 s each time an object first came into view),
// then one frame is drawn into the still hidden canvas, so the geometry, the textures and the shadow pass are on the GPU
// too. `draw` sets a provisional size and draws that frame (the object's own setSize and frame, with dt = 0).
// `step` (optional) is awaited before that frame, which is a step of its own (see stepper).
export async function prewarm(renderer, scene, camera, feeds, draw, step) {
  try {
    await Promise.all([renderer.compileAsync(scene, camera)].concat((feeds || []).map((f) => renderer.compileAsync(f.quad, f.cam))));
  } catch (e) {
    /* compiled on first use instead */
  }
  if (step) await step();
  draw();
}

// The environment map (PMREM, for the reflections): three.js compiles its shaders on the spot, as it draws, and on a
// first visit (no shader cache yet) that alone froze the page for ~330 ms on a fast PC. Here its programs are compiled
// first, off the main thread, as prewarm does for the scene: the PMREM's own materials are made without drawing
// anything (PMREMGenerator's internal steps, three.js r187, with the drawing left out) and compiled with compileAsync
// for a cube target, as fromScene draws them; so is the scene it captures. fromScene then finds every program ready
// and draws the same map as before. If any of that fails (another three.js), fromScene compiles them itself, as before.
export async function envMap(renderer, scene, sigma) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = new THREE.WebGLCubeRenderTarget(16, { type: THREE.HalfFloatType });
  const prev = renderer.getRenderTarget();
  try {
    const cam = new THREE.PerspectiveCamera(90, 1, 0.1, 100);
    const mats = [];
    pmrem._renderCube = (target, lod, m) => { if (mats.indexOf(m) < 0) mats.push(m); };
    let jobs;
    try {
      pmrem._setSize(256);
      const dry = pmrem._allocateTarget();
      pmrem._getSourceTarget(true);
      if (sigma > 0) pmrem._blur(dry, sigma);
      pmrem._applyPMREM(dry);
      dry.dispose();
      // (with a render target set, three.js compiles for it: linear output, no tone mapping, as fromScene draws)
      renderer.setRenderTarget(rt);
      jobs = [renderer.compileAsync(scene, cam)].concat(mats.map((m) => renderer.compileAsync(new THREE.Mesh(pmrem._boxMesh.geometry, m), cam)));
    } finally {
      delete pmrem._renderCube;
      renderer.setRenderTarget(prev);
    }
    await Promise.all(jobs);
  } catch (e) {
    /* compiled by fromScene instead */
  }
  rt.dispose();
  return { pmrem: pmrem, envRT: pmrem.fromScene(scene, sigma) };
}

// Building an object is a pause of the main thread (its WebGL context, its environment map, its geometry, its first
// frame: ~140 ms in all for the balloon on a fast PC, several times that on a weak phone). The engine passes a `step`
// that resolves after the next frame (and not while the visitor scrolls), awaited between those parts, so each is a
// short task of its own with frames drawn between them. Without one, the parts follow each other at once.
export function stepper(opts) {
  return (opts && opts.step) || (() => Promise.resolve());
}
