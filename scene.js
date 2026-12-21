import * as T from './assets/vendor/three.module.min.js';
import { createLuma } from './luma-orbit.js?v=orbit-1';

// Sample the source maps in display colour space and grade the final pixel in
// this shader. The lights are a second texture, not the inverse of daylight.
const globeVertex = `
  varying vec2 coord;
  varying vec3 normalView;
  varying vec3 eye;
  void main(){
    coord=uv;
    normalView=normalMatrix*normal;
    vec4 p=modelViewMatrix*vec4(position,1.);
    eye=-p.xyz;
    gl_Position=projectionMatrix*p;
  }`;
const globeFragment = `
  varying vec2 coord;
  varying vec3 normalView;
  varying vec3 eye;
  uniform sampler2D day,night,clouds,ocean;
  uniform float drift;
  uniform float mapMix;
  void main(){
    vec3 n=normalize(normalView), v=normalize(eye);
    vec3 sun=normalize(vec3(-.72,.80,.13+mapMix*.55));
    float light=dot(n,sun);
    float lit=smoothstep(-.18,.27,light);
    float edge=1.-clamp(dot(n,v),0.,1.);
    vec3 ground=texture2D(day,coord).rgb;
    float sea=texture2D(ocean,coord).r;
    vec2 weather=coord+vec2(drift,.0);
    float mist=texture2D(clouds,weather).r;
    float shade=texture2D(clouds,weather+vec2(-.0015,.0012)).r;
    vec3 water=vec3(.025,.20,.47)+ground*vec3(.27,.5,.75);
    vec3 land=ground*vec3(1.05,1.04,.94)+vec3(.025,.07,.095);
    vec3 daySide=mix(land,water,sea)*(1.-.45*shade);
    float spec=pow(max(0.,dot(n,normalize(sun+v))),42.);
    daySide+=vec3(.5,.72,.83)*spec*sea;
    daySide=mix(daySide,vec3(1.,1.,1.),min(1.,1.24*mist));
    daySide*=.46+.76*sqrt(max(light,0.));
    daySide+=vec3(.02,.12,.29)*edge;
    float city=max(0.,texture2D(night,coord).r-.063);
    vec3 nightSide=vec3(.009,.025,.071)+ground*vec3(.045,.08,.115)+mist*vec3(.052,.085,.133);
    nightSide+=vec3(1.,.705,.335)*city*1.67*(1.-mist*.68);
    vec3 col=mix(nightSide,daySide,lit);
    float rim=pow(edge,3.);
    col=mix(col,vec3(.08,.47,.99),rim*(.36+.56*lit));
    col+=pow(edge,7.)*vec3(.74,1.,1.)*(.13+.96*lit);
    col+=pow(edge,1.45)*vec3(.01,.105,.27)*lit;
    gl_FragColor=vec4(col,1.);
  }`;

async function makePlanet() {
  const loader = new T.TextureLoader();
  const maps = await Promise.all(
    ['earth-day.jpg', 'earth-night.png', 'cloud-density.jpg', 'earth-water.jpg'].map((name) =>
      loader.loadAsync(new URL('./assets/' + name, import.meta.url).href),
    ),
  );
  for (const tex of maps) tex.wrapS = T.RepeatWrapping;
  const [day, night, clouds, ocean] = maps.map((value) => ({ value }));
  const uniforms = { day, night, clouds, ocean, drift: { value: 0 }, mapMix: { value: 0 } };
  const planet = new T.Mesh(
    new T.SphereGeometry(1, 128, 80),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: globeVertex,
      fragmentShader: globeFragment,
    }),
  );
  // The aureole is tangent to the projected sphere even as the lens moves.
  const air = new T.Mesh(
    new T.PlaneGeometry(3.2, 3.2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      premultipliedAlpha: true,
      vertexShader: `varying vec2 point;
      void main(){point=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 point;
      void main(){
        float r=length(point);
        float x=max(r-1.,0.);
        float sun=.5+.5*dot(point/r,vec2(-.65,.76));
        vec3 col=(vec3(.015,.23,.68)*exp(-9.*x)+vec3(.08,.4,1.)*exp(-48.*x)
          +vec3(.8,1.,1.)*exp(-190.*x))*(.12+sun*sun);
        float fog=smoothstep(.988,1.,r);
        gl_FragColor=vec4(col*fog,min(1.,col.b)*fog);
      }`,
    }),
  );
  air.renderOrder = -2;
  return { planet, air, uniforms };
}

function orbitPath(incline, tilt, radius, opacity) {
  const ring = new T.Group();
  ring.rotation.order = 'ZXY';
  ring.rotation.set(incline, 0, tilt);
  const pts = new T.EllipseCurve(0, 0, radius, radius).getPoints(240);
  const line = new T.Line(
    new T.BufferGeometry().setFromPoints(pts),
    new T.LineBasicMaterial({
      color: 0x9deaff,
      transparent: true,
      opacity,
      depthWrite: false,
    }),
  );
  ring.add(line);
  const spark = new T.Mesh(new T.SphereGeometry(0.01, 12, 10), new T.MeshBasicMaterial({ color: 0xffffff }));
  const halo = new T.Mesh(
    new T.SphereGeometry(0.019, 12, 10),
    new T.MeshBasicMaterial({ color: 0x59e8ff, transparent: true, opacity: 0.32, depthWrite: false }),
  );
  spark.add(halo);
  ring.add(spark);
  return { ring, line, spark, opacity, radius };
}

const mix = T.MathUtils.lerp;
const ease = (t) => t * t * (3 - 2 * t);
const clamp = (t) => Math.min(1, Math.max(0, t));

// All coordinates are read from CSS anchor boxes. With no GPU those exact
// same boxes display the offline planet and robot renders.
function box(element, base) {
  const r = element.getBoundingClientRect();
  return { x: r.x - base.x + r.width / 2, y: r.y - base.y + r.height / 2, r: r.width / 2 };
}
export async function createExpeditionScene(container, { onError, onFlight } = {}) {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  const canvas = renderer.domElement;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(26, 1, 0.05, 30);
  const { planet, air, uniforms } = await makePlanet();
  const { root, pose } = createLuma();
  const rim = new T.DirectionalLight(0x71ddff, 3.8),
    key = new T.DirectionalLight(0xfff0d9, 2.4);
  key.position.set(-4, 6, 5);
  rim.position.set(4, 2, -3);
  const orbits = [orbitPath(1.258, 0.34, 1.36, 0.41), orbitPath(1.414, -0.51, 1.22, 0.25)];
  scene.add(
    planet,
    air,
    root,
    rim,
    key,
    new T.HemisphereLight(0xe4f6ff, 0x799dd8, 1.65),
    ...orbits.map((o) => o.ring),
  );
  container.append(canvas);
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const modest = (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4;
  let quality = modest ? 1 : 1.55,
    slow = 0;
  let view,
    width,
    height,
    current,
    source,
    target,
    flight = 0;
  let component = 0,
    angle = -0.86,
    desiredAngle = -0.86;
  let px = 0,
    py = 0,
    x = 0,
    y = 0,
    clock = 0,
    spin = 0,
    greetAt = -10,
    offset = 0;
  let paused = false,
    restored = false,
    frame = 0,
    last = 0,
    lost = false;
  const active = () => view !== 'station' && !document.hidden && !lost;
  const moving = () => !motion.matches && !paused;
  function fit() {
    if (!active()) return;
    const rect = container.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
    if (!width || !height) return;
    const dpr = Math.min(devicePixelRatio, quality, Math.sqrt((modest ? 1040000 : 2260000) / (width * height)));
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    const anchor = document.querySelector('[data-orbit="' + view + '"]');
    const earth = box(anchor.querySelector('.planet-anchor'), rect);
    const robot = box(anchor.querySelector('.robot-anchor'), rect);
    target = {
      cx: earth.x,
      cy: earth.y,
      r: earth.r,
      rx: robot.x,
      ry: robot.y,
      size: robot.r,
      map: Number(view === 'route'),
      detail: Number(view === 'luma'),
      distance: view === 'route' ? 4.4 : 5.7,
    };
    if (!current || !moving()) current = target;
    if (!source) current = target;
    paint();
  }
  function paint() {
    if (!active() || !current || !width || !height) return;
    const p = current,
      r = p.r,
      d = p.distance;
    const focal = r * Math.sqrt(d * d - 1);
    camera.position.z = d;
    camera.fov = (360 / Math.PI) * Math.atan(height / (2 * focal));
    camera.setViewOffset(width, height, width / 2 - p.cx, height / 2 - p.cy, width, height);
    camera.updateProjectionMatrix();
    air.scale.setScalar(d / Math.sqrt(d * d - 1));
    planet.rotation.order = 'ZXY';
    planet.rotation.set(
      0.41 + 0.13 * p.map - 0.055 * y,
      -1.99 + spin + offset + 0.64 * p.map + 0.055 * x,
      0.17 - 0.23 * p.map,
    );
    uniforms.drift.value = 0.021 + clock * 0.0005;
    uniforms.mapMix.value = p.map;
    for (const [i, o] of orbits.entries()) {
      const a = i ? 3.9 - clock * 0.056 : 1.01 + clock * 0.09;
      o.ring.visible = p.map < 0.99;
      o.line.material.opacity = (1 - p.map) * o.opacity;
      o.spark.position.set(o.radius * Math.cos(a), o.radius * Math.sin(a), 0);
    }
    const z = 1.77,
      unit = (d - z) / focal;
    root.visible = p.size > 1;
    root.position.set((p.rx - p.cx) * unit, (p.cy - p.ry + 4.5 * Math.sin(clock * 1.75)) * unit, z);
    root.scale.setScalar(p.size * unit);
    root.lookAt(camera.position);
    root.rotateY(mix(-0.28, angle, p.detail) + x * mix(0.1, 0.025, p.detail));
    root.rotateZ(0.135 * (1 - p.detail) + 0.025 * Math.cos(clock * 1.4));
    pose(clock, {
      greeting: clamp((clock - greetAt) / 1.62),
      x: x * (1 - 0.83 * p.detail),
      y,
      expanded: p.detail,
      restored,
      component,
    });
    renderer.render(scene, camera);
  }
  function schedule() {
    if (active() && !frame && moving() && (view !== 'route' || source)) frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    frame = 0;
    if (!active() || !moving()) return;
    const elapsed = now - last;
    if (!source && elapsed < (modest ? 39 : 28)) {
      schedule();
      return;
    }
    if (last && elapsed > 88 && ++slow === 6 && quality > 0.81) {
      quality = 0.8;
      fit();
    }
    const dt = last ? Math.min(elapsed / 1000, 0.09) : 0;
    last = now;
    clock += dt;
    x = mix(x, px, 1 - Math.exp(-dt * 5));
    y = mix(y, py, 1 - Math.exp(-dt * 5));
    angle = mix(angle, desiredAngle, 1 - Math.exp(-dt * 6));
    spin += dt * 0.019;
    if (source) {
      const f = clamp((now - flight) / 1150),
        t = ease(f);
      current = Object.fromEntries(Object.keys(target).map((k) => [k, mix(source[k], target[k], t)]));
      current.r *= 1 + 0.28 * Math.sin(f * Math.PI);
      current.cy += Math.sin(f * Math.PI) * height * 0.045;
      if (f >= 1) {
        current = target;
        source = null;
        onFlight?.(false);
      }
    }
    paint();
    schedule();
  }
  function setView(next) {
    const was = view;
    if (next === view) {
      fit();
      return;
    }
    view = next;
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
    source = was && was !== 'station' && moving() ? current : null;
    onFlight?.(Boolean(source) && next !== 'station');
    if (next === 'station') {
      source = null;
      current = null;
      return;
    }
    flight = performance.now();
    if (next === 'finale') greetAt = clock;
    fit();
    schedule();
  }
  function refreshMotion() {
    last = 0;
    if (!moving()) {
      source = null;
      current = target;
      x = 0;
      y = 0;
      onFlight?.(false);
    }
    paint();
    schedule();
  }
  const observer = new ResizeObserver(fit);
  observer.observe(container);
  motion.addEventListener('change', refreshMotion);
  document.addEventListener('visibilitychange', refreshMotion);
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    lost = true;
    cancelAnimationFrame(frame);
    observer.disconnect();
    motion.removeEventListener('change', refreshMotion);
    document.removeEventListener('visibilitychange', refreshMotion);
    canvas.remove();
    onError?.();
  });
  return {
    setView,
    setComponent(value) {
      component = value;
      desiredAngle = [-0.86, -0.65, -0.405][value];
      if (!moving()) angle = desiredAngle;
      paint();
    },
    setPointer(a, b) {
      px = a;
      py = b;
    },
    turn(angle) {
      offset += angle;
      paint();
    },
    setPaused(value) {
      paused = value;
      refreshMotion();
    },
    setStoryState(state) {
      restored = state.signalRestored;
    },
    greet() {
      greetAt = clock;
      paint();
      schedule();
    },
  };
}
