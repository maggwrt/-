import * as T from './assets/vendor/three.module.min.js';
import { V, canvasMap, clamp } from './lab-rig.js';
import { motionScenes } from './lab-flight.js';
import { fluidScenes } from './lab-fluid.js';

const stations = { ...motionScenes, ...fluidScenes };

function backdrop() {
  return canvasMap(768, 512, (ctx, w, h) => {
    const light = ctx.createRadialGradient(w * 0.49, h * 0.46, 0, w * 0.5, h * 0.6, w * 0.56);
    light.addColorStop(0, '#1c4778');
    light.addColorStop(0.63, '#0c203f');
    light.addColorStop(1, '#060f21');
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#c9e6ff';
    for (let i = 1; i <= 185; i++) {
      const x = w * ((i * 0.618034) % 1),
        y = h * ((i * i * 0.52131) % 1);
      const size = i % 5 === 0 ? 1.8 : 1;
      ctx.globalAlpha = ((i % 9) + 1) / 14;
      ctx.fillRect(x, y, size, size);
    }
  });
}

// Project the bench and the full swept volume of each experiment once per
// camera change. The frame stays still while the pupil scrubs through time.
function aim(view, yaw, pitch, aspect, bounds) {
  view.aspect = aspect;
  view.updateProjectionMatrix();
  const back = V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  const right = V(Math.cos(yaw), 0, -Math.sin(yaw));
  const up = back.clone().cross(right);
  const pts = bounds.map((p) => V(p.dot(right), p.dot(up), p.dot(back)));
  const middle = new T.Box3().setFromPoints(pts).getCenter(V(0, 0));
  const center = right.multiplyScalar(middle.x).addScaledVector(up, middle.y).addScaledVector(back, middle.z);
  const k = Math.tan((view.fov * Math.PI) / 360);
  const distance = Math.max(
    ...pts.map(
      (p) =>
        p.z - middle.z + Math.max(Math.abs(p.x - middle.x) / (0.92 * aspect), Math.abs(p.y - middle.y) / 0.8) / k,
    ),
  );
  view.position.copy(center).addScaledVector(back, distance);
  view.lookAt(center);
  view.projectionMatrix.elements[9] = 0.088;
}

function readouts(container) {
  const panel = document.createElement('div');
  panel.setAttribute('aria-hidden', 'true');
  panel.style.cssText =
    'position:absolute;inset:0 0 auto;display:flex;justify-content:space-between;gap:8px;pointer-events:none;padding:2.6% 3.4%;font-variant-numeric:tabular-nums;line-height:1.26';
  let caption;
  const cells = ['#79f8dc', '#ffcd88'].map((color, i) => {
    const cell = document.createElement('span');
    const title = document.createElement('span'),
      value = document.createElement('strong');
    cell.style.textAlign = i ? 'right' : 'left';
    title.style.cssText = 'display:block;color:#cadbf1;font-weight:500;letter-spacing:.015em;font-size:.81em';
    value.style.cssText = 'display:block;font-weight:650;color:' + color;
    cell.append(title, value);
    panel.append(cell);
    return { title, value };
  });
  container.append(panel);
  return {
    get caption() {
      return caption;
    },
    resize(w) {
      panel.style.fontSize = Math.max(13, Math.min(w * 0.033, 19)) + 'px';
    },
    set(left, a, right, b) {
      caption = left + ' ' + a + '. ' + right + ' ' + b;
      [left, a, right, b].forEach((text, i) => {
        const node = cells[Math.floor(i / 2)][i % 2 ? 'value' : 'title'];
        if (node.textContent !== text) node.textContent = text;
      });
    },
  };
}

export function showLab3D(host, id, values, trial, onLost, { preview = false, onProgress } = {}) {
  if (!preview && !Array.isArray(trial?.measurements)) return null;
  const limited = navigator.deviceMemory <= 4 || navigator.hardwareConcurrency <= 4;
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
  } catch {
    return null;
  }
  const canvas = renderer.domElement;
  const container = document.createElement('div');
  container.style.cssText = 'width:100%;height:100%;position:relative;overflow:hidden';
  canvas.dataset.lab3d = String(id);
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y';
  container.append(canvas);
  host.append(container);
  const display = readouts(container);
  const world = new T.Scene();
  const view = new T.PerspectiveCamera(29, 1, 0.1, 80);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let sim,
    watcher,
    drag,
    frame,
    lastFrame,
    width,
    height,
    pixelRatio,
    disposed = false;

  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(frame);
    watcher?.disconnect();
    motion.removeEventListener?.('change', motionChanged);
    canvas.removeEventListener('webglcontextlost', lost);
    world.background?.dispose();
    const resources = new Set();
    world.traverse((v) => {
      if (v.isInstancedMesh) resources.add(v);
      if (v.geometry && !v.isSprite) resources.add(v.geometry);
      if (v.material) resources.add(v.material);
      if (v.material?.map) resources.add(v.material.map);
      v.shadow?.dispose();
    });
    resources.forEach((v) => v.dispose());
    renderer.dispose();
    renderer.forceContextLoss();
    container.remove();
  }
  function lost(e) {
    e.preventDefault();
    dispose();
    onLost?.();
  }
  function draw() {
    if (!disposed && width && height) renderer.render(world, view);
  }
  function camera() {
    if (disposed || !width || !height) return;
    aim(view, sim.yaw, sim.pitch, width / height, sim.bounds);
    draw();
  }
  function resize() {
    if (disposed) return;
    if (width === container.clientWidth && height === container.clientHeight) return;
    width = container.clientWidth;
    height = container.clientHeight;
    if (!(width && height)) return;
    pixelRatio = Math.min(window.devicePixelRatio || 1, limited ? 1.25 : 1.65, 1100 / width);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    display.resize(width);
    camera();
  }
  // Reduce fill cost only while running slowly. Stopped frames and manual
  // inspection always recover the original resolution.
  function resolution(ratio) {
    if (ratio && renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
  }
  function sample(fraction) {
    sim.frame(fraction, display.set);
    if (!preview) onProgress?.(fraction, display.caption);
    draw();
  }
  function seek(fraction) {
    if (disposed || !Number.isFinite(fraction)) return;
    cancelAnimationFrame(frame);
    resolution(pixelRatio);
    sample(preview ? 0 : clamp(fraction));
  }
  function replay() {
    if (disposed) return;
    if (preview || motion.matches) return seek(1);
    seek(0);
    lastFrame = 0;
    let start,
      slowFrames = 0;
    const tick = (now) => {
      if (disposed) return;
      start ??= now;
      const p = clamp((now - start) / (sim.seconds * 1000));
      if (p === 1 || now - lastFrame >= (limited ? 38 : 15)) {
        if (lastFrame && now - lastFrame > 62) slowFrames++;
        if (p === 1) resolution(pixelRatio);
        else if (slowFrames >= 3 && pixelRatio) resolution(Math.max(0.68, pixelRatio * 0.72));
        sample(p);
        lastFrame = now;
      }
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }
  function motionChanged() {
    if (motion.matches) seek(1);
  }
  function turn(dx) {
    if (!Number.isFinite(dx)) return;
    sim.yaw += dx;
    camera();
  }
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('pointerdown', (e) => {
    drag = e;
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (disposed || drag?.pointerId !== e.pointerId) return;
    sim.pitch = T.MathUtils.clamp(sim.pitch + (e.clientY - drag.clientY) * 0.008, 0.04, 1.22);
    turn((drag.clientX - e.clientX) * 0.013);
    drag = e;
  });
  canvas.addEventListener('lostpointercapture', () => {
    drag = null;
  });
  motion.addEventListener?.('change', motionChanged);
  try {
    world.background = backdrop();
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.17;
    const key = new T.DirectionalLight(0xfff0d7, 3.2);
    key.position.set(-4, 9, 4);
    const rim = new T.DirectionalLight(0x71caff, 3.3);
    rim.position.set(3, 5, -8);
    world.add(new T.HemisphereLight(0xe2f3ff, 0x597bc9, 1.4), key, rim);
    sim = stations[id](world, values, trial, preview, draw);
    if (!(navigator.deviceMemory <= 2)) {
      renderer.shadowMap.enabled = key.castShadow = true;
      renderer.shadowMap.type = T.PCFSoftShadowMap;
      key.shadow.mapSize.setScalar(limited ? 384 : 640);
      Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 0.5, far: 22 });
      key.shadow.bias = -0.0004;
      key.shadow.normalBias = 0.022;
      world.traverse((obj) => {
        if (obj.material?.isMeshStandardMaterial && !obj.material.transparent)
          obj.castShadow = obj.receiveShadow = true;
      });
    }
    replay();
    resize();
    watcher = new ResizeObserver(resize);
    watcher.observe(container);
  } catch (error) {
    console.warn('3D-сцена недоступна', error);
    dispose();
    return null;
  }
  return { dispose, replay, seek, turn };
}
