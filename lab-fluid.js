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
} from './lab-rig.js';

function liquid(color, opacity = 0.35) {
  const mat = paint(0xffffff, opacity);
  mat.side = T.FrontSide;
  mat.map = canvasMap(96, 128, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#e1ffff');
    grad.addColorStop(0.04, color);
    grad.addColorStop(0.68, color);
    grad.addColorStop(1, '#183b78');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });
  return mat;
}

const depth = 2.85;
const width = 8.18;
const span = 4.65;
const surfaceBounds = (top) => [
  ...extents(width + 0.7, span + 0.66, -depth),
  ...extents(width, span, 0.26),
  V(-1.75, top),
  V(1.75, top),
];

// Keep the free surface around a floating hull, not inside it.
function tank(world, holeWidth, holeDepth) {
  bench(world, width + 0.7, span + 0.66, -depth);
  const a = width / 2,
    b = span / 2;
  const walls = [];
  for (const sign of [-1, 1]) {
    box(world, metal(steel), width, 0.07, 0.07, 0, 0.24, sign * b);
    box(world, metal(steel), 0.07, 0.07, span, sign * a, 0.24);
    box(world, paint(mint), width, 0.026, 0.027, 0, 0, sign * b);
    box(world, paint(mint), 0.026, 0.027, span, sign * a, 0);
    for (const z of [-b, b]) {
      box(world, metal(navy), 0.119, depth + 0.26, 0.12, sign * a, (-depth + 0.26) / 2, z);
      box(world, paint(ice), 0.024, depth, 0.024, sign * a, -depth / 2, z + Math.sign(z) * 0.062);
      for (const y of [0.23, -depth + 0.12]) box(world, metal(steel), 0.27, 0.23, 0.27, sign * a, y, z, 0.04);
    }
    for (let i = 0; i < 15; i++) {
      const x = sign * (a - 0.13);
      walls.push(V(x, -i * 0.18, b + 0.02), V(x - sign * (i % 5 === 0 ? 0.34 : 0.17), -i * 0.18, b + 0.02));
    }
  }
  lines(world, 0xd0ffff, walls);
  const water = box(world, liquid('#21bfee', 0.41), width, depth, span, 0, -depth / 2);
  // Only draw the four vertical faces of the liquid volume.
  const index = water.geometry.index.array;
  water.geometry.setIndex([...index.slice(0, 12), ...index.slice(24)]);
  water.renderOrder = 4;
  const top = new T.Shape([
    new T.Vector2(-a, -b),
    new T.Vector2(a, -b),
    new T.Vector2(a, b),
    new T.Vector2(-a, b),
  ]);
  const x = holeWidth / 2,
    z = holeDepth / 2;
  const gap = new T.Path([new T.Vector2(-x, -z), new T.Vector2(x, -z), new T.Vector2(x, z), new T.Vector2(-x, z)]);
  top.holes.push(gap);
  const waterline = paint(0x33e1fa, 0.21);
  const plane = mesh(world, new T.ShapeGeometry(top), waterline);
  plane.rotation.x = -PI / 2;
  plane.renderOrder = 2;
  const patch = mesh(world, new T.PlaneGeometry(holeWidth, holeDepth), waterline);
  patch.rotation.x = -PI / 2;
  patch.renderOrder = 2;
  const highlight = lines(world, 0xc0fff8, [
    V(-x, 0, -z),
    V(x, 0, -z),
    V(x, 0, -z),
    V(x, 0, z),
    V(x, 0, z),
    V(-x, 0, z),
    V(-x, 0, z),
    V(-x, 0, -z),
  ]);
  const waves = [0, 0.28, 0.56].map((delay) => {
    const ripple = ring(world, paint(0x97fffa, 0.6), 1, 0.009, 0, 0.022);
    return (p) => {
      const u = clamp((p - delay) / 0.66);
      ripple.visible = u > 0 && u < 1;
      ripple.scale.set(x + 0.16 + u * 1.6, z + 0.12 + u * (b - z - 0.18), 1);
      ripple.material.opacity = 0.68 * (1 - u);
    };
  });
  return (touching, p) => {
    patch.visible = !touching;
    highlight.visible = touching;
    waves.forEach((animate) => animate(p));
  };
}

function boat(world, s, t, preview) {
  const compact = s.shape === 'piece',
    cargo = compact ? 0 : Number(s.cargo);
  const unit = 0.345,
    length = 12 * unit,
    width = Number(s.width) * unit,
    h = 3 * unit;
  const fill = tank(world, compact ? 1 : length, compact ? 1 : width);
  const clay = group(world);
  const load = group(clay);
  const skin = metal(0xff7945, 0.64, 0.04);
  if (compact) {
    const lump = mesh(clay, new T.IcosahedronGeometry(0.99, 2), skin, 0, 0.68);
    lump.scale.set(1.1, 0.69, 0.66);
    const grain = lump.geometry.attributes.position;
    for (let i = 0; i < grain.count; i++) {
      const x = grain.getX(i),
        y = grain.getY(i),
        z = grain.getZ(i);
      grain.setXYZ(i, x + 0.061 * Math.cos(y * 7), y + 0.036 * Math.sin(z * 12), z + 0.066 * Math.sin(x * 6));
    }
    lump.geometry.computeVertexNormals();
  } else {
    box(clay, skin, length, 0.11, width, 0, 0.055, 0, 0.045);
    for (const side of [-1, 1]) {
      const z = side * (width / 2 - 0.055),
        x = side * (length / 2 - 0.055);
      const outer = side === 1 && cargo > 0 ? paint(0xff9f58, 0.25) : skin;
      box(clay, outer, length, h, 0.11, 0, h / 2, z, 0.05);
      box(clay, skin, 0.11, h, width, x, h / 2, 0, 0.05);
      box(clay, metal(0xffbc68), length, 0.078, 0.115, 0, h - 0.039, z, 0.032);
      box(clay, metal(0xffbc68), 0.115, 0.078, width, x, h - 0.039, 0, 0.032);
      for (const offset of [-0.035, 0.035])
        box(clay, paint(0xffd294), length - 0.06, 0.017, 0.008, 0, h * 0.72 + offset, side * (width / 2 + 0.001));
    }
    // One visible weight stands for 10 g. Distribute stacks about the centre.
    const weights = [],
      labels = [];
    const count = cargo / 10;
    const columns = Math.min(5, count);
    for (let i = 0; i < count; i++) {
      const col = i % columns,
        row = Math.floor(i / columns);
      const x = (col - (columns - 1) / 2) * 0.73;
      weights.push(V(x, 0.174 + row * 0.126));
      labels.push(V(x, 0.234 + row * 0.126));
    }
    if (weights.length) {
      copies(load, new T.CylinderGeometry(0.276, 0.292, 0.118, 20), metal(dark), weights);
      copies(load, new T.CylinderGeometry(0.203, 0.203, 0.01, 20), paint(amber), labels);
    }
  }
  const total = measured(t, 0);
  const sinks = t?.measurements?.[3]?.value === 'тонет';
  const rest = sinks ? -depth : (-h * total) / (12 * Number(s.width) * 3);
  return {
    yaw: -0.32,
    pitch: 0.45,
    seconds: 3.66,
    bounds: surfaceBounds(2.86),
    frame(p, show) {
      const placement = cargo ? 0.24 : 0;
      if (placement) load.position.y = 1.09 * (1 - ease(p / placement));
      const y = lerp(0.85, rest, ease((p - placement) / (0.93 - placement)));
      clay.position.y = y;
      fill(!compact && y <= 0 && y >= -h - 1e-8, rest < 0 ? clamp(y / rest) : 0);
      if (compact) show('Форма', 'Кусок', 'Масса', '80 г');
      else show('Ширина', fmt(Number(s.width)) + ' см', 'Груз', cargo + ' г');
      if (!preview && p >= 0.93) show('Общая масса', fmt(total) + ' г', 'Результат', t.measurements[3].value);
    },
  };
}

function cube(world, s, t, preview) {
  const wood = s.material === 'wood',
    aluminium = s.material === 'metal';
  const size = Number(s.edge) * 0.32;
  const fill = tank(world, size, size);
  const mat = wood
    ? metal(0xffffff, 0.68, 0.02)
    : aluminium
      ? metal(0xd0d8e6, 0.25, 0.64)
      : metal(0xff5d3c, 0.29, 0.12);
  if (wood) {
    mat.map = canvasMap(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#e99049';
      ctx.fillRect(0, 0, w, h);
      for (let y = -20; y < h + 20; y += 2) {
        ctx.beginPath();
        for (let x = 0; x <= w; x += 4)
          ctx.lineTo(x, y + 5 * Math.sin(0.046 * x + y * 0.037) + 9 * Math.sin(x * 0.021 - y * 0.012));
        ctx.lineWidth = y % 6 ? 1 : 2;
        ctx.strokeStyle = y % 6 ? '#ffc26688' : '#93421c66';
        ctx.stroke();
      }
    });
  }
  const body = box(world, mat, size, size, size, 0, 0, 0, 0.04);
  const rho = measured(t, 2);
  const rest = rho > 1 ? -depth + size / 2 : (0.5 - rho) * size;
  return {
    yaw: 0.38,
    pitch: 0.27,
    seconds: 3.04,
    bounds: surfaceBounds(0.83 + size),
    frame(p, show) {
      body.position.y = lerp(0.69 + size / 2, rest, ease(p / 0.93));
      const submerged = clamp(0.5 - body.position.y / size);
      fill(
        submerged > 0 && submerged < 1,
        submerged > 0 ? clamp((size / 2 - body.position.y) / (size / 2 - rest)) : 0,
      );
      if (preview)
        show(
          'Материал',
          wood ? 'Сосна' : aluminium ? 'Алюминий' : 'Пластик',
          'Ребро',
          fmt(Number(s.edge)) + ' см',
        );
      else show('Плотность', fmt(rho) + ' г/см³', 'Под водой', fmt(submerged * 100) + ' %');
    },
  };
}

function sugar(world, s, t, preview) {
  bench(world, 9.3, 4.6);
  const seconds = [measured(t, 0), measured(t, 1)];
  const stir = s.mixing === 'yes';
  const glasses = [20, Number(s.temperature)].map((temp, i) => {
    const cup = group(world, i ? 2.16 : -2.16);
    const color = new T.Color(ice).lerp(new T.Color(amber), (temp - 20) / 60);
    disc(cup, metal(navy), 1.5, 0.18, 0, 0.09, 0, 1.63);
    ring(cup, paint(color), 1.44, 0.027, 0, 0.18);
    const vessel = mesh(
      cup,
      new T.CylinderGeometry(1.3, 1.3, 3.17, 64, 1, true),
      paint(0xccf5ff, 0.117),
      0,
      1.765,
    );
    vessel.material.side = T.FrontSide;
    vessel.renderOrder = 4;
    for (const [x, z, r] of [
      [-0.94, 0.91, 0.032],
      [-0.83, 1.01, 0.012],
      [1.18, 0.56, 0.022],
    ])
      bar(cup, paint(0xebfcff, 0.37), V(x, 0.39, z), V(x, 3.21, z), r);
    ring(cup, metal(steel), 1.3, 0.03, 0, 3.35);
    ring(cup, paint(0xdaefff, 0.64), 1.3, 0.045, 0, 0.26);
    const water = disc(cup, liquid('#' + color.getHexString(), 0.44), 1.25, 2.1, 0, 1.33);
    water.renderOrder = 3;
    ring(cup, paint(color), 1.25, 0.023, 0, 2.38);
    const ticks = [];
    for (let j = 0; j <= 10; j++) {
      const y = 0.4 + j * 0.25;
      ticks.push(V(0.69, y, 1.1), V(j % 2 ? 0.82 : 0.94, y, j % 2 ? 1.01 : 0.91));
    }
    lines(cup, 0xedfaff, ticks, 0.94);
    const sugar = box(cup, metal(0xfffce9, 0.84, 0.024), 0.916, 0.916, 0.916, 0, 0.74, 0, 0.052);
    const mixing = i === 1 && stir;
    const spoon = group(cup);
    if (mixing) {
      bar(spoon, metal(steel), V(0.83, 0.74), V(1.22, 4.14), 0.064);
      const bowl = ball(spoon, metal(steel), 0.32, 0.83, 0.68);
      bowl.scale.set(0.32, 1.1, 0.83);
    }
    // Flecks disperse throughout the water. Disappearing solid sugar does not vanish from the solution.
    const pts = new T.BufferGeometry();
    const coords = new T.BufferAttribute(new Float32Array(3 * 104), 3);
    pts.setAttribute('position', coords);
    const cloud = new T.Points(
      pts,
      new T.PointsMaterial({ color: 0xffffff, size: 0.048, transparent: true, opacity: 0.8 }),
    );
    cloud.frustumCulled = false;
    cup.add(cloud);
    return (time) => {
      const progress = time ? clamp(time / seconds[i]) : 0;
      const left = 1 - progress;
      sugar.visible = left > 0;
      sugar.scale.setScalar(left);
      sugar.position.y = 0.284 + 0.458 * left;
      spoon.rotation.y = -time * 0.245;
      for (let j = 0; j < coords.count; j++) {
        const radius = (0.14 + 0.96 * ((j * 0.618) % 1)) * ease(progress * 3);
        const angle = j * 7.31 + progress * (mixing ? 12 : 2);
        coords.setXYZ(
          j,
          radius * Math.cos(angle),
          0.33 + 1.92 * ((j * 0.821) % 1) * ease(progress * 1.3),
          radius * Math.sin(angle),
        );
      }
      coords.needsUpdate = true;
      pts.setDrawRange(0, Math.round(progress * coords.count));
      return fmt(Math.min(time, seconds[i])) + ' усл. с';
    };
  });
  return {
    yaw: 0.053,
    pitch: 0.28,
    seconds: 5.2,
    bounds: [...extents(9.3, 4.6), V(-3.5, 3.55, -1), V(3.43, 4.46, -1)],
    frame(p, show) {
      const [reference, sample] = glasses.map((animate) => animate(p * seconds[0]));
      if (preview) show('Без ложки', '20 °C', stir ? 'Размешиваем' : 'Без ложки', s.temperature + ' °C');
      else show('20 °C', reference, s.temperature + ' °C' + (stir ? ' · с ложкой' : ''), sample);
    },
  };
}

export const fluidScenes = { 2: boat, 5: sugar, 9: cube };
