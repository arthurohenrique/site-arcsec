// Protótipo da estação Começar: dentro da Cúpula da ISS (three.js, carregado sob demanda: engine.js, cupFrame).
// - A moldura: a janela redonda central e as seis laterais trapezoidais, numa placa de alumínio com a espessura das
//   janelas (os "poços"), vista de dentro. Pelos vidros se vê o palco: o amanhecer orbital do shader. A cabine está
//   escura; a luz do sol entra pelas janelas conforme ele nasce e acende as bordas dos poços.
// - Em microgravidade, flutuando diante da janela: a prancheta com a folha do livro de voo (checklist.js), o emblema
//   da missão preso com velcro e uma caneta amarrada por um cordão.
// Tudo é geometria feita aqui (sem modelos baixados). O motor passa a posição da janela e da prancheta em pixels.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { canvasFeed, envMap, prewarm, stepper } from './gl3d';

const wander = (t, a, b, c) => Math.sin(t * a) * 0.6 + Math.sin(t * b + 1.7) * 0.3 + Math.sin(t * c + 4.1) * 0.1;
const FOV = 40;

// opts.step: awaited between the parts of the build (stepper, gl3d.js); opts.aa: antialiasing (default on);
// opts.aniso: texture filtering of the checklist and the patch (default 8)
export async function createCupola(canvas, pageCanvas, patchCanvas, opts) {
  const step = stepper(opts);
  const AN = (opts && opts.aniso) || 8;
  const renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: !(opts && opts.aa === false), powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  await step();
  const room = new RoomEnvironment();
  const { pmrem, envRT } = await envMap(renderer, room, 0.04);
  await step();
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.18;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 20000);
  // light: the sun through the windows (behind the frame, low on the right, where it rises), the blue earthshine,
  // and the cabin's own dim light
  const sun = new THREE.DirectionalLight(0xffd9a8, 0);
  scene.add(sun, sun.target);
  const earth = new THREE.DirectionalLight(0x6f9be0, 0.35);
  scene.add(earth, earth.target);
  // the cabin's lights: a dim LED panel above, whose light falls off across the wall (no flat grey plate), and a soft
  // fill from behind the viewer that keeps the floating checklist readable
  const cabin = new THREE.PointLight(0xdfe6ff, 0, 0, 2);
  scene.add(cabin);
  const fill = new THREE.DirectionalLight(0xe3e9ff, 0.9);
  fill.position.set(-0.3, 0.6, 1);
  scene.add(fill);
  // the sunrise coming in through the window on the right: a warm, low light that catches the right edges of what
  // floats in the cabin (it does not reach the wall's face, turned the other way)
  const dawnRim = new THREE.DirectionalLight(0xffc48a, 0);
  dawnRim.position.set(1, 0.05, -0.35);
  scene.add(dawnRim);
  scene.add(new THREE.HemisphereLight(0x2a3346, 0x0c0f16, 0.55));

  // ---- the frame (built in screen pixels at distance D, rebuilt when the screen or the window moves)
  // dark painted aluminium: the text column sits over it and must stay readable
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x3f444c, roughness: 0.55, metalness: 0.4 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0a0c10, roughness: 0.05, metalness: 1, transparent: true, opacity: 0.12, depthWrite: false });
  // (one material for the handrail, not a new one each time the frame is rebuilt)
  const railMat = new THREE.MeshStandardMaterial({ color: 0x5d7fa8, roughness: 0.45, metalness: 0.2 });
  const frame = new THREE.Group();
  scene.add(frame);
  let built = '';
  const D = 2000;
  function buildFrame(W, H, cx, cy, R) {
    const key = [W, H, Math.round(cx), Math.round(cy), Math.round(R)].join('|');
    if (key === built) return;
    built = key;
    frame.children.forEach((m) => m.geometry.dispose());
    frame.clear();
    // shape in px, origin at the screen centre, y up
    const X = (x) => x - W / 2, Y = (y) => H / 2 - y;
    const plate = new THREE.Shape();
    const M = Math.max(W, H) * 0.7;
    plate.moveTo(-W / 2 - M, -H / 2 - M);
    plate.lineTo(W / 2 + M, -H / 2 - M);
    plate.lineTo(W / 2 + M, H / 2 + M);
    plate.lineTo(-W / 2 - M, H / 2 + M);
    plate.closePath();
    const c = new THREE.Vector2(X(cx), Y(cy));
    const centre = new THREE.Path();
    centre.absarc(c.x, c.y, R, 0, Math.PI * 2, true);
    plate.holes.push(centre);
    // the six side windows: trapezoids round the centre, mullions between them
    const ri = R * 1.2, ro = R * 2.25, half = (Math.PI / 6) * 0.78;
    const sides = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const p = [[ri, a - half], [ro, a - half * 1.06], [ro, a + half * 1.06], [ri, a + half]].map((q) => new THREE.Vector2(c.x + Math.cos(q[1]) * q[0], c.y + Math.sin(q[1]) * q[0]));
      const h = new THREE.Path();
      h.moveTo(p[0].x, p[0].y);
      h.lineTo(p[3].x, p[3].y);
      h.lineTo(p[2].x, p[2].y);
      h.lineTo(p[1].x, p[1].y);
      h.closePath();
      plate.holes.push(h);
      sides.push(p);
    }
    const depth = R * 0.55;
    const geo = new THREE.ExtrudeGeometry(plate, { depth: depth, bevelEnabled: true, bevelThickness: R * 0.04, bevelSize: R * 0.04, bevelSegments: 3, curveSegments: 64 });
    geo.translate(0, 0, -depth);
    frame.add(new THREE.Mesh(geo, frameMat));
    // a raised ring round the central window (its seal) and the glass panes, set back in the wells
    const ring = new THREE.Mesh(new THREE.TorusGeometry(R * 1.03, R * 0.045, 12, 96), frameMat);
    ring.position.set(c.x, c.y, R * 0.02);
    frame.add(ring);
    const g0 = new THREE.Mesh(new THREE.CircleGeometry(R, 64), glassMat);
    g0.position.set(c.x, c.y, -depth * 0.7);
    frame.add(g0);
    sides.forEach((p) => {
      const s = new THREE.Shape(p);
      const g = new THREE.Mesh(new THREE.ShapeGeometry(s), glassMat);
      g.position.z = -depth * 0.7;
      frame.add(g);
    });
    // a handrail under the window, as on every ISS module
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.035, R * 0.035, R * 1.6, 16), railMat);
    rail.rotation.z = Math.PI / 2;
    rail.position.set(c.x, c.y - ro - R * 0.25, R * 0.12);
    frame.add(rail);
    [-1, 1].forEach((sgn) => {
      const st = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.03, R * 0.03, R * 0.14, 12), frameMat);
      st.rotation.x = Math.PI / 2;
      st.position.set(c.x + sgn * R * 0.7, c.y - ro - R * 0.25, R * 0.05);
      frame.add(st);
    });
  }

  // ---- the clipboard: board, sheet (the checklist), clip, the patch on velcro, a pen on a cord
  // (the page is rewritten while the pen writes: fed through RGBA8, see gl3d.js; the patch changes once in a while)
  const pageFeed = canvasFeed(renderer, pageCanvas, { mip: true, aniso: AN });
  const pageTex = pageFeed.texture;
  const patchTex = new THREE.CanvasTexture(patchCanvas);
  patchTex.colorSpace = THREE.SRGBColorSpace;
  patchTex.anisotropy = AN;
  const board = new THREE.Group();
  scene.add(board);
  const bw = 1.0, bh = 1.36;
  board.add(new THREE.Mesh(new RoundedBoxGeometry(bw, bh, 0.03, 4, 0.04), new THREE.MeshStandardMaterial({ color: 0x3a4250, roughness: 0.4, metalness: 0.6 })));
  // the sheet: held flat by the clip at the top, its free end lifting a little off the board (more at the corners)
  const sheetGeo = new THREE.PlaneGeometry(0.9, 1.2, 18, 24);
  const sp0 = sheetGeo.attributes.position;
  for (let i = 0; i < sp0.count; i++) {
    const x = sp0.getX(i), y = sp0.getY(i), f = (0.6 - y) / 1.2;
    sp0.setZ(i, 0.026 * f * f * (0.45 + 0.55 * Math.abs(x) / 0.45));
  }
  sheetGeo.computeVertexNormals();
  const sheet = new THREE.Mesh(sheetGeo, new THREE.MeshStandardMaterial({ map: pageTex, roughness: 0.92, metalness: 0 }));
  sheet.position.set(0, -0.04, 0.017);
  board.add(sheet);
  const clipMat = new THREE.MeshStandardMaterial({ color: 0xb9bec6, roughness: 0.28, metalness: 0.9 });
  const clip = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.11, 0.05, 3, 0.02), clipMat);
  clip.position.set(0, bh / 2 - 0.08, 0.035);
  board.add(clip);
  const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.46, 16), clipMat);
  hinge.rotation.z = Math.PI / 2;
  hinge.position.set(0, bh / 2 - 0.03, 0.05);
  board.add(hinge);
  const velcro = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshStandardMaterial({ color: 0x24272d, roughness: 1 }));
  // (on the sheet's lifted corner: above it)
  velcro.position.set(0.36, -0.5, 0.046);
  board.add(velcro);
  const patch = new THREE.Mesh(new THREE.CircleGeometry(0.17, 64), new THREE.MeshStandardMaterial({ map: patchTex, bumpMap: patchTex, bumpScale: 2.2, roughness: 0.85, transparent: true, alphaTest: 0.5 }));
  patch.position.set(0.36, -0.5, 0.051);
  patch.rotation.z = -0.2;
  board.add(patch);
  const pen = new THREE.Group();
  const penBody = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.42, 16), new THREE.MeshStandardMaterial({ color: 0xe9ecf1, roughness: 0.35, metalness: 0.1 }));
  pen.add(penBody);
  const penCap = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.12, 16), new THREE.MeshStandardMaterial({ color: 0x1f3a8a, roughness: 0.3 }));
  penCap.position.y = 0.17;
  pen.add(penCap);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.05, 16), clipMat);
  tip.position.y = -0.235;
  tip.rotation.z = Math.PI;
  pen.add(tip);
  scene.add(pen);
  const cordGeo = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 24 }, () => new THREE.Vector3()));
  const cord = new THREE.Line(cordGeo, new THREE.LineBasicMaterial({ color: 0x9aa3b2, transparent: true, opacity: 0.8 }));
  scene.add(cord);

  // ---- motion: weightless. Slow tumbles round wandering targets, a lean toward the pointer, the scroll a nudge
  const rb = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
  let t = 0, W = 1, H = 1, DPR = 0, win = { x: 0, y: 0, r: 100 }, bd = { x: 0, y: 0, h: 500 }, enter = 1;
  const at = (px, py, dist) => {
    const f = Math.tan((FOV * Math.PI) / 360);
    return new THREE.Vector3(((px / W) * 2 - 1) * f * dist * camera.aspect, -((py / H) * 2 - 1) * f * dist, -dist);
  };
  const unit = (dist) => (2 * Math.tan((FOV * Math.PI) / 360) * dist) / H;
  const tmp = new THREE.Vector3(), a0 = new THREE.Vector3(), a1 = new THREE.Vector3();
  // the pen's two poses: floating, and writing (held like a hand would: leaning up, right and toward the viewer)
  const fPos = new THREE.Vector3(), wPos = new THREE.Vector3(), tipL = new THREE.Vector3(), eul = new THREE.Euler();
  const fQ = new THREE.Quaternion(), wQ = new THREE.Quaternion();
  const dirL = new THREE.Vector3(0.32, 0.42, 0.85).normalize();
  const qL = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirL);
  let penW = 0, penLast = null, lift = 0.045;
  const qw = new THREE.Quaternion();

  // ---- the visitor's hands: in weightless air what you touch moves and keeps moving.
  // Clipboard: dragged, it follows the pointer and leans with the motion; let go, it carries on with the throw and
  // drifts back to its place slowly. A click or a tap is a push at that point: it turns and wobbles round it.
  // Pen: it flies off when hit and can be dragged, always held by its cord to the clip; left alone, it settles back.
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const off = new THREE.Vector3(), vOff = new THREE.Vector3(), home = new THREE.Vector3(), hitP = new THREE.Vector3();
  const drag = { on: false, what: null, z: 0, grab: new THREE.Vector3(), tgt: new THREE.Vector3(), prev: new THREE.Vector3(), vel: new THREE.Vector3(), pt: 0 };
  const pf = { on: false, w: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), spin: new THREE.Vector3(), q: new THREE.Quaternion(), idle: 0 };
  const qd = new THREE.Quaternion(), ax = new THREE.Vector3(), basePos = new THREE.Vector3(), baseQ = new THREE.Quaternion();
  let S = 1;
  const rayAt = (x, y) => {
    ndc.set((x / W) * 2 - 1, -(y / H) * 2 + 1);
    ray.setFromCamera(ndc, camera);
  };
  const onPlane = (x, y, z, out) => {
    rayAt(x, y);
    plane.constant = -z;
    return ray.ray.intersectPlane(plane, out);
  };
  const pick = (x, y) => {
    rayAt(x, y);
    const hp = ray.intersectObject(pen, true)[0];
    if (hp) return { what: 'pen', point: hp.point.clone() };
    const hb = ray.intersectObject(board, true)[0];
    if (hb) return { what: 'board', point: hb.point.clone() };
    return null;
  };
  const freePen = (kick) => {
    if (!pf.on) {
      pf.p.copy(pen.position);
      pf.q.copy(pen.quaternion);
      pf.v.set(0, 0, 0);
    }
    pf.on = true;
    pf.idle = 0;
    if (kick) {
      pf.v.set((Math.random() - 0.5) * 2.2, 0.6 + Math.random() * 0.8, 0.8).multiplyScalar(S * 0.65);
      pf.spin.set((Math.random() - 0.5) * 3.5, (Math.random() - 0.5) * 3.5, (Math.random() - 0.5) * 3.5);
    }
  };
  const api = {
    // type: 'hover' | 'down' | 'move' | 'up'; x, y in canvas px; touch: a tap (no drag); vx, vy: pointer speed (px/s)
    pointer(type, x, y, touch, vx, vy) {
      if (type === 'move' || type === 'up') {
        if (!drag.on) return null;
        if (type === 'move') {
          const now = performance.now();
          if (onPlane(x, y, drag.z, hitP)) {
            drag.tgt.copy(hitP).add(drag.grab);
            const dtp = Math.max(0.008, (now - drag.pt) / 1000);
            // smoothed, and capped: a flick throws it, it does not shoot it
            tmp.subVectors(drag.tgt, drag.prev).divideScalar(dtp).clampLength(0, S * 1.6);
            drag.vel.lerp(tmp, 0.5);
            drag.prev.copy(drag.tgt);
            drag.pt = now;
          }
          return { what: drag.what, dragging: true };
        }
        // let go: what was dragged carries on with the throw
        if (performance.now() - drag.pt > 90) drag.vel.set(0, 0, 0);
        if (drag.what === 'board') vOff.copy(drag.vel);
        else pf.v.copy(drag.vel);
        drag.on = false;
        return { what: drag.what, dragging: false };
      }
      const h = pick(x, y);
      if (!h) return null;
      if (type === 'hover') {
        // brushing past it quickly: the air of the hand gives it a little push
        const sp = Math.hypot(vx || 0, vy || 0);
        if (h.what === 'board' && sp > 1800) {
          rb.vy += Math.max(-0.15, Math.min(0.15, (vx || 0) * 0.00007));
          rb.vx += Math.max(-0.15, Math.min(0.15, (vy || 0) * 0.00007));
        } else if (h.what === 'pen' && sp > 1600) {
          freePen(false);
          pf.v.x += (vx || 0) * S * 0.0003;
          pf.v.y -= (vy || 0) * S * 0.0003;
          pf.spin.z += (vx || 0) * 0.0012;
        }
        return { what: h.what };
      }
      // down: a push at the point hit, and (with a mouse or a pen) the start of a drag
      let uv = null;
      if (h.what === 'board') {
        const l = board.worldToLocal(h.point.clone());
        rb.vz += -l.x * 0.8 + l.y * 0.15;
        rb.vy += l.x * 0.6;
        rb.vx += -l.y * 0.45;
        vOff.z -= S * 0.08;
        uv = { x: (l.x / 0.9 + 0.5) * 720, y: (0.5 - (l.y + 0.04) / 1.2) * 960 };
      } else freePen(true);
      if (!touch) {
        drag.on = true;
        drag.what = h.what;
        drag.z = h.point.z;
        drag.grab.copy(h.what === 'board' ? board.position : pen.position).sub(h.point);
        drag.tgt.copy(h.what === 'board' ? board.position : pen.position);
        drag.prev.copy(drag.tgt);
        drag.vel.set(0, 0, 0);
        drag.pt = performance.now();
        if (h.what === 'pen') pf.v.set(0, 0, 0);
      }
      return { what: h.what, uv: uv, dragging: !touch };
    },
    // window: centre and radius in px; clip: centre and height of the clipboard in px; e: 0..1 entering the station
    setSize(w, h, dpr, window, clipboard, e) {
      if (w !== W || h !== H || dpr !== DPR) {
        W = w; H = h; DPR = dpr;
        renderer.setPixelRatio(dpr);
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }
      win = window;
      bd = clipboard;
      enter = e;
    },
    frame(dt, input) {
      dt = Math.min(dt, 0.05);
      t += dt;
      buildFrame(W, H, win.x, win.y, win.r);
      // The frame at distance D, in px units. Arriving, the visitor floats in through the central window: at first the
      // whole screen is that window (the satellite leaving through it, nothing of the module in view), then the module
      // closes round them, the frame receding from beyond the edges to its place (an even zoom: exponential) with a
      // slight roll that settles; the cabin lights come up with it and the clipboard drifts up from below last.
      // (Nothing starts until the Agente has begun to leave: the first fifth of the passage is the satellite's.)
      const sm5 = (x) => {
        x = Math.max(0, Math.min(1, x));
        return x * x * x * (x * (x * 6 - 15) + 10);
      };
      const eF = sm5((enter - 0.2) / 0.8), eB = sm5((enter - 0.48) / 0.52);
      const u = unit(D);
      const cxL = win.x - W / 2, cyL = H / 2 - win.y;
      const far = Math.hypot(Math.max(win.x, W - win.x), Math.max(win.y, H - win.y));
      const sc0 = Math.max(1.5, (far * 1.1) / Math.max(1, win.r));
      const sc = Math.exp(Math.log(sc0) * (1 - eF));
      frame.rotation.set(-input.my * 0.012 + wander(t, 0.05, 0.021, 0.11) * 0.004, input.mx * 0.02, (1 - eF) * (1 - eF) * 0.32);
      frame.scale.set(u * sc, u * sc, u);
      // scaled and rolled about the window's centre, which stays where it belongs on the screen
      tmp.set(cxL * u * sc, cyL * u * sc, 0).applyEuler(frame.rotation);
      frame.position.set(cxL * u - tmp.x, cyL * u - tmp.y, -D - tmp.z);
      glassMat.opacity = 0.12 * eF;
      // light: the sun rises with the dawn, low on the right behind the frame; the cabin is dim
      const dawn = input.dawn;
      sun.intensity = 6 * Math.pow(dawn, 2.2);
      dawnRim.intensity = 3.2 * Math.pow(Math.max(0, dawn - 0.5) * 2, 1.6);
      sun.position.set(W * 0.9 * u, -H * 0.15 * u, -D * 3);
      sun.target.position.set(0, 0, -D * 0.4);
      earth.position.set(0, -H * u, -D * 2);
      earth.target.position.set(0, 0, -D * 0.4);
      // the panel above the clipboard, a little in front of the wall: brightest there, falling off to the edges
      // (over the clipboard, not over the text column, which needs a dark wall behind it)
      const lp = at(bd.x + bd.h * 0.15, H * 0.1, D * 0.82);
      cabin.position.copy(lp);
      cabin.intensity = 1.5 * Math.pow(D * 0.5, 2) * (0.1 + 0.9 * eF);
      fill.intensity = 0.9 * (0.25 + 0.75 * eF);
      // the clipboard
      const dist = D * 0.62;
      const p = at(bd.x, bd.y + (1 - eB) * H * 0.85, dist), s = (bd.h * unit(dist)) / bh;
      const K = 1.1, C = 2 * Math.sqrt(K) * 0.34;
      const tx = -0.08 + wander(t, 0.07, 0.03, 0.13) * 0.08 - input.my * 0.03, ty = 0.22 + wander(t + 7, 0.06, 0.025, 0.12) * 0.12 + input.mx * 0.06, tz = 0.06 + wander(t + 13, 0.05, 0.02, 0.1) * 0.06;
      rb.vz += input.kick * 0.25 * dt;
      rb.vx += input.kick * 0.15 * dt;
      rb.vx += (-K * (rb.x - tx) - C * rb.vx) * dt;
      rb.vy += (-K * (rb.y - ty) - C * rb.vy) * dt;
      rb.vz += (-K * (rb.z - tz) - C * rb.vz) * dt;
      rb.x += rb.vx * dt;
      rb.y += rb.vy * dt;
      rb.z += rb.vz * dt;
      S = s;
      home.copy(p);
      home.x += wander(t + 20, 0.09, 0.04, 0.17) * s * 0.03;
      home.y += wander(t + 30, 0.08, 0.035, 0.15) * s * 0.03;
      // away from its place: held by the visitor (a stiff spring to the pointer, leaning with the drag), or drifting
      // back after a throw (a very soft one: weightless, it takes its time)
      if (drag.on && drag.what === 'board') {
        const k = 140, c = 2 * Math.sqrt(k) * 0.9;
        vOff.addScaledVector(tmp.copy(drag.tgt).sub(home).sub(off), k * dt).addScaledVector(vOff, -c * dt);
        rb.vy += Math.max(-2, Math.min(2, drag.vel.x / s)) * 0.3 * dt;
        rb.vx += Math.max(-2, Math.min(2, -drag.vel.y / s)) * 0.3 * dt;
      } else {
        // back home in ~3 s, the cabin air slowing it; and never farther than about its own height (a firmer pull
        // beyond that), so a hard throw does not send it off the screen
        const far = Math.max(0, off.length() / (s * 1.1) - 1);
        const k = 1.1 + far * 6, c = 2 * Math.sqrt(k) * 0.8;
        vOff.addScaledVector(off, -k * dt).addScaledVector(vOff, -c * dt);
      }
      off.addScaledVector(vOff, dt);
      board.position.copy(home).add(off);
      board.scale.setScalar(s);
      // (drifting up, it still turns a little: it settles flat as it arrives)
      board.rotation.set(rb.x + (1 - eB) * 0.45, rb.y - (1 - eB) * 0.3, rb.z + (1 - eB) * 0.25);
      // the pen drifts on its cord, tied to the clip's hinge
      board.updateMatrixWorld(true);
      a0.set(-0.22, bh / 2 - 0.03, 0.05);
      board.localToWorld(a0);
      // the pen: drifting on its cord beside the clipboard; while the page is being written (a new step), it comes to
      // the sheet and its tip follows the stroke being drawn (checklist.js reports where, in page px), then floats off
      fPos.set(-0.62 + wander(t + 40, 0.11, 0.05, 0.2) * 0.06, 0.1 + wander(t + 50, 0.1, 0.045, 0.19) * 0.08, 0.18);
      board.localToWorld(fPos);
      fQ.setFromEuler(eul.set(0.4 + wander(t + 60, 0.13, 0.05, 0.21) * 0.5, 0.2, 0.5 + wander(t + 70, 0.12, 0.06, 0.2) * 0.6));
      const pp = input.pen;
      if (pp) penLast = pp;
      // (coming to the page and leaving it unhurried)
      penW += ((pp ? 1 : 0) - penW) * Math.min(1, dt * (pp ? 2.6 : 1.6));
      pen.scale.setScalar(s);
      // the tip touches the page while a mark is drawn and lifts a few millimetres to travel between marks (eased, as
      // a hand does), higher as the pen leaves; the hand sways a little while it writes
      lift += ((pp && pp.down ? 0 : 0.045) - lift) * Math.min(1, dt * 12);
      if (penW > 0.002 && penLast) {
        const lx = (penLast.x / 720 - 0.5) * 0.9, ly = -0.04 + (0.5 - penLast.y / 960) * 1.2, f = (0.6 - (ly + 0.04)) / 1.2;
        // on the sheet's surface (it lifts toward the free end)
        tipL.set(lx, ly, 0.017 + 0.026 * f * f * (0.45 + 0.55 * Math.abs(lx) / 0.45) + 0.004 + lift + (pp ? 0 : 0.12 * (1 - penW)));
        wPos.copy(tipL).addScaledVector(dirL, 0.26);
        board.localToWorld(wPos);
        qw.setFromEuler(eul.set(Math.sin(t * 2.3) * 0.05 + Math.sin(t * 5.1) * 0.015, 0, Math.sin(t * 1.7 + 1) * 0.06));
        wQ.copy(board.quaternion).multiply(qL).multiply(qw);
        const k = penW * penW * (3 - 2 * penW);
        pen.position.lerpVectors(fPos, wPos, k);
        pen.quaternion.slerpQuaternions(fQ, wQ, k);
      } else {
        pen.position.copy(fPos);
        pen.quaternion.copy(fQ);
      }
      // the pen set loose by the visitor: free flight, held by the cord (it cannot go further than the cord allows
      // from the hinge), spinning down slowly; untouched and nearly still for a while, it settles back
      const Lc = s * 0.95;
      if (pf.on) {
        if (drag.on && drag.what === 'pen') {
          pf.v.copy(drag.tgt).sub(pf.p).multiplyScalar(18);
          pf.idle = 0;
        } else {
          pf.v.multiplyScalar(Math.exp(-0.55 * dt));
          pf.idle = pf.v.length() < s * 0.08 ? pf.idle + dt : 0;
        }
        pf.p.addScaledVector(pf.v, dt);
        tmp.subVectors(pf.p, a0);
        const d = tmp.length();
        if (d > Lc) {
          tmp.multiplyScalar(1 / d);
          pf.p.copy(a0).addScaledVector(tmp, Lc);
          const out = pf.v.dot(tmp);
          if (out > 0) pf.v.addScaledVector(tmp, -out * 1.3);
        }
        pf.spin.multiplyScalar(Math.exp(-0.45 * dt));
        const sl = pf.spin.length();
        if (sl > 1e-4) {
          qd.setFromAxisAngle(ax.copy(pf.spin).multiplyScalar(1 / sl), sl * dt);
          pf.q.premultiply(qd);
        }
        if (pf.idle > 2.2) pf.on = false;
      }
      pf.w += ((pf.on ? 1 : 0) - pf.w) * Math.min(1, dt * (pf.on ? 8 : 1.2));
      if (pf.w > 0.002) {
        const k = pf.w * pf.w * (3 - 2 * pf.w);
        basePos.copy(pen.position);
        baseQ.copy(pen.quaternion);
        pen.position.lerpVectors(basePos, pf.p, k);
        pen.quaternion.slerpQuaternions(baseQ, pf.q, k);
      }
      pen.updateMatrixWorld(true);
      a1.set(0, 0.23, 0);
      pen.localToWorld(a1);
      // the cord: a slack curve between the hinge and the pen's cap, sagging toward the board (taut when pulled)
      const pos = cordGeo.attributes.position, slack = Math.max(0, Math.min(1, ((Lc - a0.distanceTo(a1)) / Lc) * 2.5));
      for (let i = 0; i < 24; i++) {
        const k = i / 23;
        tmp.lerpVectors(a0, a1, k);
        const sag = Math.sin(k * Math.PI) * s * 0.12 * slack;
        tmp.y -= sag;
        tmp.z += Math.sin(k * Math.PI * 2 + t * 0.6) * s * 0.02;
        pos.setXYZ(i, tmp.x, tmp.y, tmp.z);
      }
      pos.needsUpdate = true;
      if (input.page) pageFeed.update();
      if (input.patch) patchTex.needsUpdate = true;
      renderer.render(scene, camera);
    },
    dispose() {
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        (Array.isArray(o.material) ? o.material : o.material ? [o.material] : []).forEach((m) => {
          Object.values(m).forEach((v) => { if (v && v.isTexture) v.dispose(); });
          m.dispose();
        });
      });
      pageFeed.dispose();
      envRT.dispose();
      room.dispose();
      pmrem.dispose();
      renderer.dispose();
    }
  };
  // ready before it is first seen (gl3d.js): the frame is built for a provisional layout so its materials compile too
  const W0 = 480, H0 = 480, win0 = { x: 340, y: 230, r: 70 }, clip0 = { x: 150, y: 240, h: 260 };
  api.setSize(W0, H0, 1, win0, clip0, 1);
  buildFrame(W0, H0, win0.x, win0.y, win0.r);
  await prewarm(renderer, scene, camera, [pageFeed], () => api.frame(0, { mx: 0, my: 0, kick: 0, dawn: 0, page: true, patch: true, pen: null }), step);
  return api;
}
