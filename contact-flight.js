/** Portrait camera for the radio link. The rest of the prologue also works without a GPU. */
import * as T from './assets/vendor/three.module.min.js';
import { createLuma } from './luma-orbit.js?v=orbit-1';

const mix = T.MathUtils.lerp;
const clamp = T.MathUtils.clamp;
// Distance, pitch, yaw and roll. Leave space below the projector in the archive.
const shots = {
  labs: [5.8, 0.04, -0.28, 0.12],
  signal: [5.9, 0.055, 0.38, -0.17],
  link: [5.05, -0.05, 0.08, 0.095],
  archive: [6.3, 0.16, 0.46, -0.09],
  crew: [5.45, 0.04, 0.14, 0.04],
  program: [5.1, 0.02, 0.34, -0.06],
  map: [6.1, 0.1, 0.39, -0.14],
};

// A weak radio feed loses colour and a few scan lines. Once the word is
// decoded, bypass the extra pass and show the normal Three.js portrait.
function radioPass(renderer) {
  const target = new T.WebGLRenderTarget(1, 1, { samples: 2 });
  const plane = new T.PlaneGeometry(2, 2);
  const material = new T.ShaderMaterial({
    depthWrite: false,
    depthTest: false,
    uniforms: { feed: { value: target.texture }, clock: { value: 0 }, noise: { value: 0 } },
    vertexShader: `
      varying vec2 pos;
      void main(){
        pos=uv;
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader: `
      uniform sampler2D feed;
      uniform float clock, noise;
      varying vec2 pos;
      void main(){
        float band=fract(pos.y+.19*clock);
        float lines=.5+.5*cos(pos.y*590.);
        float slice=smoothstep(.905,.931,band)*(1.-smoothstep(.938,.962,band));
        float dx=(.009*slice*sin(17.*clock)+.0014*lines)*noise;
        vec2 p=pos+vec2(dx,0.);
        vec4 base=texture2D(feed,p);
        float split=.0035*noise*(.5+slice);
        vec4 prev=texture2D(feed,p-vec2(split,0.));
        vec4 next=texture2D(feed,p+vec2(split,0.));
        vec3 col=vec3(prev.r,base.g,next.b);
        float light=dot(col,vec3(.28,.58,.14));
        col=mix(col,vec3(.27,.69,1.08)*light,.53*noise);
        col*=1.-.38*noise*lines;
        col+=base.a*noise*slice*vec3(.012,.11,.15);
        gl_FragColor=vec4(col,max(base.a,max(prev.a,next.a)));
        #include <colorspace_fragment>
      }`,
  });
  const screen = new T.Scene(),
    lens = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const mesh = new T.Mesh(plane, material);
  mesh.frustumCulled = false;
  screen.add(mesh);
  return {
    draw(world, camera, time, amount) {
      material.uniforms.clock.value = time;
      material.uniforms.noise.value = amount;
      const { width, height } = renderer.domElement;
      target.setSize(width, height);
      renderer.setRenderTarget(target);
      renderer.render(world, camera);
      renderer.setRenderTarget(null);
      renderer.render(screen, lens);
    },
    dispose() {
      target.dispose();
      plane.dispose();
      material.dispose();
    },
  };
}

export function openCamera(host) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
  if (!context) return;
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  const world = new T.Scene(),
    camera = new T.PerspectiveCamera(25, 1, 0.1, 30);
  const { root, pose } = createLuma();
  const sunlight = new T.DirectionalLight(0xffe2c2, 3.7),
    edge = new T.DirectionalLight(0x4bbfff, 4.4);
  sunlight.position.set(-5, 4, 3);
  edge.position.set(4, 1, -2);
  const fill = new T.HemisphereLight(0xe1f6ff, 0x5a94e7, 1.74);
  world.add(root, sunlight, edge, fill);
  const weak = navigator.deviceMemory <= 4 || navigator.hardwareConcurrency <= 4;
  let radio,
    noise = 1;
  let density = weak ? 1.12 : 1.75,
    w = 0,
    h = 0;
  let clock = 1.36,
    last = 0,
    raf = 0,
    slow = 0,
    disposed = false,
    frozen = false;
  let scene = '',
    strength = 0,
    wave = -5,
    shifted = -5,
    px = 0,
    py = 0,
    x = 0,
    y = 0;
  let current = shots.signal.slice(),
    target = current;
  const stage = host.closest('dialog');

  function draw() {
    if (!w || !h || disposed) return;
    const [z, pitch, yaw, roll] = current;
    const nudge = Math.max(0, 1 - (clock - shifted) * 3);
    const greeting = clamp((clock - wave) / 1.92, 0, 1);
    const float = Math.sin(clock * 1.8);
    camera.position.z = z;
    root.rotation.set(
      pitch - 0.049 * y + 0.023 * float,
      yaw + 0.13 * x + 0.044 * Math.sin(clock * 0.95),
      roll + 0.035 * float + 0.045 * nudge,
    );
    root.position.set(0.035 * x, 0.045 * float + 0.04 * y + 0.04 * nudge, 0);
    fill.intensity = 1.28 + 0.49 * strength;
    edge.intensity = 4.5 + 0.34 * float + 1.6 * nudge;
    pose(clock, { x, y, greeting, restored: scene === 'map' || strength === 1 });
    if (!weak && noise > 0.014 && !frozen) {
      radio ??= radioPass(renderer);
      radio.draw(world, camera, clock, noise);
    } else renderer.render(world, camera);
  }
  function resize() {
    if (disposed) return;
    w = host.clientWidth;
    h = host.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, density, 860 / w));
    renderer.setSize(w, h, false);
    draw();
  }
  function schedule() {
    if (!disposed && !frozen && !document.hidden && stage.open && !raf) raf = requestAnimationFrame(tick);
  }
  function tick(now) {
    raf = 0;
    if (disposed || frozen || document.hidden || !stage.open) return;
    if (last && now - last < (weak ? 42 : 30)) {
      schedule();
      return;
    }
    if (last && now - last > 85 && ++slow === 5) {
      density = 0.95;
      resize();
    }
    const dt = last ? Math.min(0.09, (now - last) * 0.001) : 0.025;
    clock += dt;
    last = now;
    const ease = 1 - Math.exp(-dt * 5.5);
    x = mix(x, px, ease);
    y = mix(y, py, ease);
    noise = mix(noise, 1 - strength, ease);
    current = current.map((v, i) => mix(v, target[i], ease));
    draw();
    schedule();
  }
  function gaze(e) {
    if (e.pointerType === 'touch' || frozen) return;
    const r = host.getBoundingClientRect();
    px = clamp((e.clientX - r.left) / r.width - 0.48, -1, 1);
    py = clamp(0.42 - (e.clientY - r.top) / r.height, -1, 1);
  }
  function wake() {
    last = 0;
    schedule();
  }
  function set(next, level, still) {
    if (disposed) return;
    const entered = next !== scene,
      solved = level === 1 && strength < 1;
    target = shots[next].slice();
    if (next === 'signal') {
      target[0] += 0.4 - level * 0.91;
      target[2] -= 0.2 * level;
      target[3] += 0.14 * level;
    }
    if (!scene || still) {
      current = target.slice();
      noise = 1 - level;
    }
    frozen = still;
    if (frozen) {
      x = 0;
      y = 0;
      wave = next === 'link' ? clock - 0.85 : -5;
      shifted = -5;
      cancelAnimationFrame(raf);
      raf = 0;
    } else if (entered || solved) {
      if (next === 'link' || next === 'map' || solved) wave = clock;
      px = next === 'archive' ? 0.6 : 0.1;
      py = next === 'archive' ? -0.95 : 0;
    } else if (level !== strength) shifted = clock;
    scene = next;
    strength = level;
    draw();
    schedule();
  }
  const observer = new ResizeObserver(resize);
  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(raf);
    observer.disconnect();
    stage.removeEventListener('pointermove', gaze);
    document.removeEventListener('visibilitychange', wake);
    canvas.removeEventListener('webglcontextlost', lost);
    const resources = new Set();
    root.traverse((o) => {
      if (o.geometry) resources.add(o.geometry);
      if (o.material) for (const m of [o.material].flat()) resources.add(m);
    });
    resources.forEach((r) => r.dispose());
    radio?.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
    host.classList.remove('is-live');
  }
  function lost(event) {
    event.preventDefault();
    dispose();
  }
  canvas.addEventListener('webglcontextlost', lost);
  stage.addEventListener('pointermove', gaze);
  document.addEventListener('visibilitychange', wake);
  observer.observe(host);
  host.append(canvas);
  resize();
  host.classList.add('is-live');
  return { dispose, set };
}
