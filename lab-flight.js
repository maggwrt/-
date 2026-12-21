import * as T from './assets/vendor/three.module.min.js';
import {
  V,
  PI,
  lerp,
  clamp,
  ease,
  fmt,
  measured,
  mint,
  ice,
  amber,
  steel,
  navy,
  dark,
  metal,
  paint,
  group,
  mesh,
  box,
  ball,
  disc,
  ring,
  bar,
  lines,
  copies,
  canvasMap,
  glow,
  engraving,
  bench,
  extents,
  markerBall,
  ruler,
} from './lab-rig.js';

function projectile(world, s, t, preview) {
  bench(world, 11, 5);
  const x = -4.15,
    v = Number(s.speed),
    angle = Number(s.angle);
  const a = (angle * PI) / 180,
    vx = angle === 90 ? 0 : v * Math.cos(a),
    vy = v * Math.sin(a);
  const duration = (2 * vy) / 9.81;
  // Choose labelled divisions just as one would on a plotting board.
  const span = 5 * Math.ceil((v * v) / (5 * 9.81));
  const scale = 8.3 / span;
  const point = (p) => V(x + vx * duration * p * scale, 0.355 + vy * duration * p * (1 - p) * scale);
  ruler(world, x, 8.3, 1.3, span < 20 ? span * 5 : span, span < 20 ? span : span / 5);
  for (let i = 0; i <= 5; i++) {
    engraving(world, (i * span) / 5 + ' м', ice, x + (8.3 * i) / 5, 0.03, 1.92, 0.93, 0.43).rotation.x = -PI / 2;
  }
  disc(world, metal(steel), 0.62, 0.084, x, 0.05);
  disc(world, metal(navy), 0.56, 0.075, x, 0.11);
  ring(world, paint(mint), 0.49, 0.027, x, 0.15);
  ring(world, paint(mint, 0.6), 0.82, 0.012, x, 0.02);
  const dial = group(world, x, 0.355, -0.4);
  const ticks = [];
  for (let i = 0; i <= 18; i++) {
    const theta = (i * PI) / 36;
    const radial = (r) => V(Math.cos(theta) * r, Math.sin(theta) * r);
    ticks.push(radial(i % 3 ? 1.24 : 1.12), radial(1.33));
  }
  lines(dial, ice, ticks, 0.88);
  mesh(dial, new T.RingGeometry(1.35, 1.38, 36, 1, 0, PI / 2), paint(ice, 0.65));
  const direction = group(world, x, 0.355);
  direction.rotation.z = a;
  const reach = 1.5 + v * 0.063;
  bar(direction, paint(mint), V(0.23, 0), V(reach, 0), 0.038);
  bar(direction, paint(mint), V(reach, 0), V(reach + 0.34, 0), 0.115, 0);
  const b = markerBall(world, 0.212, x, 0.355);
  const path = new T.CatmullRomCurve3(Array.from({ length: 41 }, (_, i) => point(i / 40)));
  const trail = mesh(world, new T.TubeGeometry(path, 100, 0.024, 6, false), paint(0xff9b45));
  const traces = Array.from({ length: 9 }, (_, i) =>
    ball(world, paint(0xffedc4), 0.049, ...point((i + 1) / 10).toArray()),
  );
  const landing = group(world, point(1).x, 0.024);
  disc(landing, metal(navy), 0.31, 0.124, 0, 0.062);
  ring(landing, paint(amber), 0.38, 0.034, 0, 0);
  ring(landing, paint(amber, 0.58), 0.54, 0.014, 0, 0);
  glow(landing, amber, 1.6, 0, 0.065);
  return {
    yaw: -0.26,
    pitch: 0.46,
    seconds: Math.max(2.45, duration),
    bounds: [...extents(11, 5), point(0.5).add(V(0, 0.35)), V(x, 3.22)],
    frame(p, show) {
      b.position.copy(point(p));
      b.rotation.z = -p * 12;
      direction.visible = p < 0.025;
      landing.visible = p === 1;
      trail.geometry.setDrawRange(0, Math.floor(p * 100) * 36);
      traces.forEach((b, i) => {
        b.visible = (i + 1) / 10 <= p;
      });
      if (preview) show('Скорость', fmt(v) + ' м/с', 'Угол броска', angle + '°');
      else
        show(
          'Высота',
          fmt((b.position.y - 0.355) / scale) + ' м',
          'По горизонтали',
          fmt((b.position.x - x) / scale) + ' м',
        );
    },
  };
}

function planet(parent, moon, draw) {
  const globe = group(parent, 2.52, 1.34, -0.24);
  const map = canvasMap(384, 192, (ctx, w, h) => {
    ctx.fillStyle = moon ? '#bcbacc' : '#2c75c7';
    ctx.fillRect(0, 0, w, h);
    if (moon) {
      for (let i = 1; i <= 180; i++) {
        const x = w * ((i * 0.673) % 1),
          y = h * ((i * i * 0.531) % 1);
        ctx.beginPath();
        ctx.arc(x, y, 1 + (i % 12), 0, 2 * PI);
        ctx.fillStyle = i % 2 ? '#3732483f' : '#fbfcff44';
        ctx.fill();
        ctx.strokeStyle = '#e0edff88';
        ctx.stroke();
      }
    } else {
      // Use the same local atlas as the home globe, downsampled once for this small sphere.
      const image = new Image();
      image.onload = () => {
        ctx.drawImage(image, 0, 0, w, h);
        map.needsUpdate = true;
        draw();
      };
      image.src = new URL('./assets/earth-day.jpg', import.meta.url).href;
    }
  });
  const surface = metal(0xffffff, 0.85, 0.05);
  surface.map = map;
  ball(globe, surface, 0.694, 0, 0).rotation.y = -1.6;
  ring(globe, paint(moon ? 0xb7aeff : mint, 0.8), 0.9, 0.012, 0, 0).rotation.set(1.44, 0.1, 0.38);
  glow(globe, moon ? 0x838aff : ice, 3.08, 0, 0, -0.56, 0.8);
  disc(parent, metal(navy), 0.87, 0.12, 2.52, 0.07, -0.24, 1);
  ring(parent, paint(ice), 0.67, 0.019, 2.52, 0.14, -0.24);
  engraving(parent, moon ? 'ЛУНА' : 'ЗЕМЛЯ', 0xe8f4ff, 2.52, 0.39, 0.56, 1.42, 0.37);
}

function pendulum(world, s, t, preview, draw) {
  bench(world, 8.5, 4.35);
  const moon = s.place === 'moon',
    length = Number(s.length) * 1.95,
    mass = Number(s.mass);
  const h = 4.65,
    x = -0.47;
  planet(world, moon, draw);
  const upright = group(world, -2.62);
  disc(upright, metal(navy), 0.52, 0.22, 0, 0.11, 0, 0.68);
  ring(upright, paint(mint), 0.54, 0.026, 0, 0.2);
  disc(upright, metal(steel), 0.117, h, 0, h / 2);
  for (const y of [0.36, 0.77, h - 0.38, h]) {
    disc(upright, metal(navy), 0.21, 0.25, 0, y);
    ring(upright, paint(ice), 0.21, 0.014, 0, y + 0.045);
  }
  box(world, metal(steel), 2.6, 0.24, 0.31, -1.47, h, 0, 0.075);
  box(world, paint(mint), 1.53, 0.036, 0.014, -1.51, h, 0.159);
  bar(world, metal(navy), V(x, h, -0.23), V(x, h, 0.47), 0.235);
  bar(world, metal(steel), V(x, h, 0.47), V(x, h, 0.54), 0.152);
  ring(world, paint(mint), 0.118, 0.015, x, h, 0.54).rotation.x = 0;
  const arm = group(world, x, h, 0.34);
  const radius = Math.min(length * 0.46, 0.22 + mass * 0.0003);
  bar(arm, paint(0xe2edff), V(0, 0), V(0, -length), 0.018);
  disc(arm, metal(steel), radius * 0.4, 0.095, 0, -length + radius);
  ball(arm, metal(0xff8625, 0.22, 0.38), radius, 0, -length);
  ring(arm, paint(0xffdb7a), radius, 0.018, 0, -length);
  const gauge = group(world, x, h, -0.13);
  const arc = Math.max(length + 0.48, 3.54);
  const ticks = [];
  for (let i = -10; i <= 10; i++) {
    const theta = (i * PI) / 180;
    const mark = (r) => V(Math.sin(theta) * r, -Math.cos(theta) * r);
    ticks.push(mark(arc), mark(arc + (i % 5 ? 0.084 : 0.18)));
  }
  lines(gauge, mint, ticks);
  bar(arm, paint(mint, 0.46), V(0, -length), V(0, -arc), 0.009);
  for (const sign of [-1, 1]) {
    const theta = (sign * PI) / 18;
    lines(gauge, ice, [V(0, 0), V(Math.sin(theta) * arc, -Math.cos(theta) * arc)], 0.31);
    engraving(
      gauge,
      '10°',
      ice,
      Math.sin(theta) * (arc + 0.6) + sign * 0.16,
      -Math.cos(theta) * arc + 0.18,
      0,
      0.65,
      0.29,
    );
  }
  ball(arm, paint(mint), 0.059, 0, -arc);
  mesh(gauge, new T.RingGeometry(arc - 0.018, arc, 42, 1, -PI / 2 - PI / 18, PI / 9), paint(mint));
  const guide = 1.31;
  lines(
    gauge,
    ice,
    [
      V(0, 0),
      V(0, -length),
      V(guide - 0.18, 0),
      V(guide + 0.18, 0),
      V(guide, 0),
      V(guide, -length),
      V(guide - 0.18, -length),
      V(guide + 0.18, -length),
    ],
    0.85,
  );
  engraving(gauge, fmt(Number(s.length)) + ' м', 0xeaf9ff, guide + 0.56, -length / 2, 0.08, 0.91, 0.35);
  const period = measured(t, 0);
  return {
    yaw: 0.17,
    pitch: 0.25,
    seconds: period,
    bounds: [...extents(8.5, 4.35), V(-3, h + 0.35), V(0.5, h + 0.35)],
    frame(p, show) {
      arm.rotation.z = (PI / 18) * Math.cos(2 * PI * p);
      if (preview) show('Нить', fmt(Number(s.length)) + ' м', 'Масса груза', mass + ' г');
      else
        show(
          'Колебание',
          p === 1 ? 'Полное' : p === 0.5 ? 'Половина' : fmt(p * 100) + ' %',
          'Секундомер',
          fmt(p * period) + ' с',
        );
    },
  };
}

function optics(world, s, t, preview) {
  const figure = Number(s.figure),
    screen = Number(s.screen);
  const unit = 0.066,
    h = 2.85,
    left = (-screen * unit) / 2,
    right = -left,
    x = left + unit * figure;
  const w = right * 2 + 2.6,
    d = 5.85;
  bench(world, w, d);
  ruler(world, left, right * 2, 1.18, screen / 2);
  for (const z of [-0.35, 0.35]) bar(world, metal(steel), V(left, 0.18, z), V(right, 0.18, z), 0.075);
  for (const base of [left, x, right]) {
    box(world, metal(navy), 0.62, 0.3, 1.17, base, 0.17, 0, 0.06);
    bar(world, metal(steel), V(base, 0.32), V(base, base === x ? h - unit * 5 : base === left ? h : 0.36), 0.06);
    box(world, paint(base === x ? mint : ice), 0.44, 0.045, 0.02, base, 0.17, 0.59);
  }
  bar(world, metal(navy), V(left - 0.71, h), V(left - 0.06, h), 0.27, 0.48);
  for (let i = 0; i < 3; i++)
    bar(world, metal(steel), V(left - 0.84 + i * 0.13, h), V(left - 0.78 + i * 0.13, h), 0.316 + i * 0.031);
  const source = ball(world, paint(0xffd484), 0.169, left, h);
  const halo = glow(world, 0xffb03f, 2.17, left + 0.1, h);
  const rocket = new T.Shape(
    [
      [0, 5],
      [1.44, 2.5],
      [1.44, -1],
      [2.43, -2.54],
      [2.43, -5],
      [1, -3.9],
      [-1, -3.9],
      [-2.43, -5],
      [-2.43, -2.54],
      [-1.44, -1],
      [-1.44, 2.5],
    ].map(([x, y]) => new T.Vector2(x * unit, y * unit)),
  );
  const plate = mesh(
    world,
    new T.ExtrudeGeometry(rocket, { bevelEnabled: false, depth: 0.065 }),
    metal(mint),
    x,
    h,
  );
  plate.rotation.y = -PI / 2;
  const beamRatio = screen / figure;
  const wallH = 5.7,
    wallW = 4.23;
  const wall = box(world, metal(0x46618d), 0.105, wallH, wallW, right + 0.056, h, 0, 0.045);
  for (const sign of [-1, 1]) {
    box(world, metal(steel), 0.19, 0.084, wallW, right, h + (sign * wallH) / 2);
    box(world, metal(navy), 0.19, wallH, 0.132, right, h, (sign * wallW) / 2);
    box(world, paint(ice), 0.012, wallH - 0.12, 0.04, right - 0.099, h, (sign * wallW) / 2);
  }
  const shade = mesh(world, new T.ShapeGeometry(rocket), paint(dark), right - 0.008, h);
  shade.rotation.y = -PI / 2;
  shade.scale.setScalar(beamRatio);
  const rays = group(world, left, h);
  const reach = screen * unit;
  const spread = unit * 5 * beamRatio;
  for (const sign of [-1, 1]) bar(rays, paint(amber), V(0, 0), V(reach, spread * sign), 0.017);
  const cone = mesh(rays, new T.ConeGeometry(spread, reach, 36, 1, true), paint(amber, 0.13), reach / 2, 0);
  cone.rotation.z = PI / 2;
  cone.scale.z = 0.72;
  return {
    yaw: -0.68,
    pitch: 0.32,
    seconds: 2,
    bounds: [...extents(w, d), V(left - 1, h + 0.58), V(right, wallH, wallW / 2), V(right, wallH, -wallW / 2)],
    frame(p, show) {
      const beam = ease(p / 0.82);
      rays.visible = p > 0;
      rays.scale.setScalar(beam);
      const light = ease((p - 0.74) / 0.2);
      wall.material.color.setHex(0x46618d).lerp(new T.Color(0xffe6ac), light);
      source.material.color.setHex(p > 0 ? 0xffdc86 : 0x75889e);
      halo.visible = p > 0;
      shade.visible = light > 0.45;
      show('До фигурки', figure + ' см', 'До стены', screen + ' см');
      if (!preview && light > 0.45) show('Фигурка', '10 см', 'Тень', fmt(measured(t, 1)) + ' см');
    },
  };
}

function runner(world, color) {
  const avatar = group(world);
  avatar.scale.setScalar(1.13);
  const suit = metal(color, 0.43, 0.12);
  const trim = metal(0xe4f0ff);
  box(avatar, suit, 0.35, 0.41, 0.38, 0, 0.65, 0, 0.095);
  box(avatar, metal(navy), 0.18, 0.34, 0.29, -0.18, 0.65, 0, 0.05);
  ball(avatar, trim, 0.24, 0, 1.055);
  const visor = ball(avatar, metal(0x102e52, 0.19, 0.3), 0.216, 0.1, 1.06);
  visor.scale.set(0.86, 0.61, 1);
  box(avatar, paint(color), 0.041, 0.042, 0.245, 0.278, 1.06, 0, 0.02);
  const limbs = [-1, 1].map((sign) => {
    const shoulder = group(avatar, 0, 0.764, sign * 0.23);
    bar(shoulder, suit, V(0, 0), V(-0.065, -0.2), 0.069);
    bar(shoulder, trim, V(-0.065, -0.2), V(0.085, -0.33), 0.054);
    const hip = group(avatar, 0, 0.49, sign * 0.108);
    bar(hip, suit, V(0, 0), V(0.028, -0.22), 0.082);
    const knee = group(hip, 0.028, -0.22);
    bar(knee, trim, V(0, 0), V(0, -0.214), 0.068);
    box(knee, suit, 0.229, 0.114, 0.166, 0.049, -0.214, 0, 0.035);
    return { shoulder, hip, knee, sign };
  });
  return function pose(x, y, z, stride) {
    avatar.position.set(x, y + 0.045 * Math.abs(stride), z);
    for (const { shoulder, hip, knee, sign } of limbs) {
      hip.rotation.z = 0.1 + sign * stride * 0.58;
      knee.rotation.z = -0.15 - 0.46 * Math.max(0, -sign * stride);
      shoulder.rotation.z = -stride * sign * 0.7;
    }
  };
}

function escalators(world, s, t, preview) {
  const w = 10.9,
    d = 6.9;
  bench(world, w, d);
  const belt = Number(s.belt),
    speed = [Number(s.runnerA) + belt, Number(s.runnerB) - belt];
  const width = 7.24,
    rise = 3.16,
    n = 18,
    start = -width / 2;
  const length = Math.hypot(width, rise);
  const first = 24 / Math.max(...speed);
  const lanes = [0x409aff, 0xff7926].map((color, j) => {
    const z = j ? 1.65 : -1.65;
    const steps = copies(
      world,
      new T.BoxGeometry(width / n + 0.015, rise / n + 0.022, 1.62),
      metal(steel),
      Array.from({ length: n }, (_, i) => V(start + (width * i) / n, 0.25 + (rise * i) / n, z)),
    );
    const matrix = new T.Matrix4();
    const pose = runner(world, color);
    for (const side of [-1, 1]) {
      const railZ = z + side * 0.865;
      const beam = box(world, metal(navy), length, 0.39, 0.166, 0, rise / 2 + 0.102, railZ);
      beam.rotation.z = Math.atan2(rise, width);
      const strip = box(world, paint(color), length, 0.078, 0.175, 0, rise / 2 + 0.17, railZ);
      strip.rotation.z = beam.rotation.z;
      bar(world, metal(steel), V(start, 0.64, railZ), V(-start, rise + 0.64, railZ), 0.043);
      for (let i = 0; i <= 3; i++) {
        const x = start + (i * width) / 3;
        bar(world, metal(navy), V(x, 0, railZ), V(x, (rise * i) / 3 + 0.64, railZ), 0.068);
      }
    }
    for (const sign of [-1, 1]) {
      const x = sign * (width / 2 + 0.54),
        y = sign < 0 ? 0.216 : rise + 0.216;
      box(world, metal(navy), 1.44, 0.28, 2.1, x, y, z, 0.082);
      box(world, paint(color), 1.18, 0.029, 1.84, x, y + 0.14, z);
      box(world, metal(dark), 1.04, 0.032, 1.71, x, y + 0.15, z);
      engraving(world, j ? 'Б' : 'А', color, x, y + 0.19, z, 0.69, 0.97).rotation.x = -PI / 2;
    }
    const arrows = [];
    if (belt)
      for (let i = 0; i < 5; i++) {
        const x = -2.72 + i * 1.36;
        const direction = j ? -1 : 1;
        for (const k of [-1, 1]) {
          arrows.push(V(x - direction * 0.22, 0.027, z + k * 0.16), V(x, 0.027, z));
        }
      }
    if (arrows.length) lines(world, color, arrows);
    return function place(p) {
      const seconds = first * p;
      const position = clamp((seconds * speed[j]) / 24);
      const phase = (seconds * belt * (j ? -1 : 1)) / 24;
      for (let i = 0; i < n; i++) {
        const q = (((i / n + phase) % 1) + 1) % 1;
        matrix.makeTranslation(start + width * q, 0.25 + rise * q, z);
        steps.setMatrixAt(i, matrix);
      }
      steps.instanceMatrix.needsUpdate = true;
      const stride = p === 1 ? 0 : Math.sin((2 * PI * seconds * Number(j ? s.runnerB : s.runnerA)) / 2);
      pose(start + width * position, 0.36 + rise * position, z, stride);
      return fmt(position * 24) + ' м';
    };
  });
  return {
    yaw: 0.17,
    pitch: 0.52,
    seconds: 4.9,
    bounds: [...extents(w, d), V(4.81, rise + 0.44, 2.75), V(4.81, rise + 0.44, -2.75), V(4.04, rise + 1.79, -2)],
    frame(p, show) {
      const [a, b] = lanes.map((place) => place(p));
      if (preview) show('Лента А', belt ? 'Вверх' : 'Стоит', 'Лента Б', belt ? 'Вниз' : 'Стоит');
      else show('Пройдено А', a, 'Пройдено Б', b);
    },
  };
}

function ramp(world, s, t, preview) {
  bench(world, 11.4, 4.87);
  const h = Number(s.height),
    radius = 0.201;
  const from = V(-4.64, 0.286 + h * 0.78),
    to = V(-1.59, 0.286);
  const scale = 0.076,
    distance = measured(t, 0);
  const finish = to.x + distance * scale;
  const drop = from.distanceTo(to);
  const hinge = group(world, from.x);
  disc(hinge, metal(navy), 0.43, 0.16, 0, 0.085, 0, 0.57);
  ring(hinge, paint(ice), 0.45, 0.026, 0, 0.168);
  for (const sign of [-1, 1]) {
    const z = sign * 0.39;
    bar(hinge, metal(steel), V(0, 0.1, z), V(0, 3.54, z), 0.075);
    disc(hinge, metal(navy), 0.144, 0.164, 0, 3.46, z);
    box(hinge, paint(amber), 0.051, from.y - 0.226, 0.055, 0, (from.y - 0.226) / 2, z + 0.062);
    bar(world, metal(steel), V(from.x, from.y - 0.162, z), V(to.x, to.y - 0.162, z), 0.057);
  }
  for (let i = 1; i <= 8; i++)
    box(hinge, paint(ice), i % 2 ? 0.1 : 0.2, 0.025, 0.02, -0.176, 0.286 + i * 0.39, 0.41);
  box(hinge, metal(navy), 0.36, 0.18, 0.98, 0, from.y - 0.207, 0, 0.04);
  const ramp = box(
    world,
    metal(0x4083ba, 0.64, 0.27),
    drop,
    0.1,
    0.76,
    (from.x + to.x) / 2,
    (from.y + to.y) / 2 - 0.25,
  );
  ramp.rotation.z = Math.atan2(to.y - from.y, to.x - from.x);
  box(world, metal(navy, 0.75, 0.19), 6.69, 0.085, 0.86, to.x + 3.26, 0.0425);
  for (const z of [-0.359, 0.359]) box(world, paint(ice), 6.5, 0.018, 0.024, to.x + 3.25, 0.085, z);
  box(world, paint(mint), 0.062, 0.003, 1.72, to.x, 0.092);
  ruler(world, to.x, 80 * scale, 0.918, 80, 10);
  for (let i = 0; i <= 4; i++) {
    engraving(world, i * 20 + ' см', ice, to.x + i * 20 * scale, 0.025, 1.56, 1.13, 0.53).rotation.x = -PI / 2;
  }
  const route = box(world, paint(amber), 1, 0.016, 0.093, to.x, 0.104);
  const signal = group(world, finish, 0.109);
  ring(signal, paint(mint), 0.33, 0.038, 0, 0);
  ring(signal, paint(mint, 0.52), 0.48, 0.012, 0, 0);
  glow(signal, mint, 1.44, 0, 0.022);
  const b = markerBall(world, radius, ...from.toArray());
  // Match tangential speed on the two sides of the join, then decelerate uniformly.
  const exit = drop / (drop + distance * scale);
  return {
    yaw: -0.18,
    pitch: 0.45,
    seconds: 3.85,
    bounds: [...extents(11.4, 4.87), V(from.x, 3.81, -0.44)],
    frame(p, show) {
      const downhill = clamp(p / exit) ** 2;
      const along = preview ? 0 : 1 - (1 - clamp((p - exit) / (1 - exit))) ** 2;
      const path = along * distance * scale;
      b.position.copy(from).lerp(to, downhill);
      b.position.x += path;
      b.rotation.z = -(downhill * drop + path) / radius;
      route.scale.x = path;
      route.position.x = to.x + path / 2;
      route.visible = path > 0;
      signal.visible = p === 1;
      show('Высота', fmt(h) + ' см', 'По столу', fmt(along * distance) + ' см');
    },
  };
}

export const motionScenes = { 1: projectile, 3: pendulum, 4: optics, 6: escalators, 10: ramp };
