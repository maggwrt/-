import * as T from './assets/vendor/three.module.min.js';

export const V = (x, y, z = 0) => new T.Vector3(x, y, z);
export const lerp = T.MathUtils.lerp;
export const clamp = (x) => T.MathUtils.clamp(x, 0, 1);
export const ease = (x) => T.MathUtils.smoothstep(x, 0, 1);
export const PI = Math.PI;
export const mint = 0x66f5da,
  ice = 0x7ec5ff,
  amber = 0xffb156;
export const steel = 0xa2b9d1,
  navy = 0x21395a,
  dark = 0x0b162a;
const formatter = new Intl.NumberFormat('ru', { maximumFractionDigits: 2 });
export const fmt = (n) => formatter.format(n);
export const measured = (trial, i) =>
  Number(
    String(trial?.measurements?.[i]?.value || '0')
      .replace(/\s/g, '')
      .replace(',', '.')
      .match(/-?\d+(?:\.\d+)?/)?.[0] || 0,
  );

export function metal(color, roughness = 0.35, metalness = 0.34) {
  return new T.MeshStandardMaterial({ color, roughness, metalness });
}

export function paint(color, opacity = 1) {
  return new T.MeshBasicMaterial({
    color,
    opacity,
    transparent: opacity < 1,
    depthWrite: opacity === 1,
    side: T.DoubleSide,
    toneMapped: false,
  });
}

export function group(parent, x = 0, y = 0, z = 0) {
  const part = new T.Group();
  parent.add(part);
  part.position.set(x, y, z);
  return part;
}

export function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const part = new T.Mesh(geometry, material);
  parent.add(part);
  part.position.set(x, y, z);
  return part;
}

// Keep long faces flat and bevel only the narrow strips around the edges.
export function box(parent, material, w, h, d, x, y, z = 0, radius = 0) {
  if (!radius) return mesh(parent, new T.BoxGeometry(w, h, d), material, x, y, z);
  const r = Math.min(radius, w / 2, h / 2, d / 2);
  const inner = V(w / 2 - r, h / 2 - r, d / 2 - r);
  const shape = new T.BoxGeometry(1, 1, 1, 5, 5, 5);
  const { position, normal } = shape.attributes;
  const n = V(0, 0),
    p = V(0, 0);
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    n.copy(p);
    for (const axis of ['x', 'y', 'z']) {
      n[axis] = Math.sign(p[axis]) * Math.max(0, Math.abs(p[axis]) - 0.101);
      p[axis] = Math.sign(p[axis]) * inner[axis];
    }
    n.normalize();
    p.addScaledVector(n, r);
    position.setXYZ(i, p.x, p.y, p.z);
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  return mesh(parent, shape, material, x, y, z);
}

export const ball = (parent, material, r, x, y, z = 0) =>
  mesh(parent, new T.SphereGeometry(r, 36, 24), material, x, y, z);

export const disc = (parent, material, r, h, x, y, z = 0, bottom = r) =>
  mesh(parent, new T.CylinderGeometry(r, bottom, h, 48), material, x, y, z);

export function ring(parent, material, r, t, x, y, z = 0) {
  const part = mesh(parent, new T.TorusGeometry(r, t, 8, 64), material, x, y, z);
  part.rotation.x = PI / 2;
  return part;
}

export function bar(parent, material, from, to, r = 0.04, endRadius = r) {
  const part = mesh(parent, new T.CylinderGeometry(endRadius, r, from.distanceTo(to), 14), material);
  part.position.copy(from).lerp(to, 0.5);
  part.quaternion.setFromUnitVectors(V(0, 1), to.clone().sub(from).normalize());
  return part;
}

export function lines(parent, color, points, opacity = 1) {
  const mat = new T.LineBasicMaterial({
    color,
    opacity,
    transparent: opacity < 1,
    depthWrite: opacity === 1,
    toneMapped: false,
  });
  const obj = new T.LineSegments(new T.BufferGeometry().setFromPoints(points), mat);
  parent.add(obj);
  return obj;
}

// Repeated parts share one GPU draw call, including the moving stair treads.
export function copies(parent, geometry, material, points) {
  const instances = new T.InstancedMesh(geometry, material, points.length);
  const transform = new T.Matrix4();
  points.forEach((v, i) => instances.setMatrixAt(i, transform.makeTranslation(v.x, v.y, v.z)));
  parent.add(instances);
  return instances;
}

export function canvasMap(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

export function glow(parent, color, size, x, y, z = 0, opacity = 0.6) {
  const map = canvasMap(64, 64, (ctx) => {
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, '#fff');
    grad.addColorStop(0.4, '#ffffff4d');
    grad.addColorStop(1, '#ffffff00');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  });
  const lamp = new T.Sprite(
    new T.SpriteMaterial({
      map,
      color,
      opacity,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    }),
  );
  lamp.scale.set(size, size, 1);
  lamp.position.set(x, y, z);
  parent.add(lamp);
  return lamp;
}

export function engraving(parent, text, color, x, y, z, width = 1, height = 0.36) {
  const map = canvasMap(Math.round((128 * width) / height), 128, (ctx, w, h) => {
    ctx.fillStyle = '#' + new T.Color(color).getHexString();
    ctx.font = 'bold 90px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2, w * 0.98);
  });
  return mesh(
    parent,
    new T.PlaneGeometry(width, height),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }),
    x,
    y,
    z,
  );
}

// All stations use the same suspended optical bench with a chamfered perimeter.
export function bench(parent, w, d, y = 0) {
  const base = group(parent, 0, y, 0);
  const frame = (a, b, cut) =>
    [
      [-a + cut, -b],
      [a - cut, -b],
      [a, -b + cut],
      [a, b - cut],
      [a - cut, b],
      [-a + cut, b],
      [-a, b - cut],
      [-a, -b + cut],
    ].map(([x, z]) => new T.Vector2(x, z));
  function tier(above, depth, inset, color, bevel) {
    const shape = new T.Shape(frame(w / 2 - inset, d / 2 - inset, 0.48));
    const geo = new T.ExtrudeGeometry(shape, {
      depth: depth - 2 * bevel,
      bevelEnabled: bevel > 0,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 2,
    });
    const plate = mesh(base, geo, typeof color === 'number' ? metal(color) : color, 0, above - depth + bevel);
    plate.rotation.x = -PI / 2;
  }
  tier(-0.41, 0.2, 0.3, dark, 0.045);
  tier(-0.2, 0.23, 0, navy, 0.035);
  tier(-0.135, 0.069, 0.075, paint(0x3492c6), 0);
  tier(0, 0.14, 0.012, metal(0x1d3653, 0.83, 0.28), 0.028);

  const grid = [],
    border = frame(w / 2 - 0.2, d / 2 - 0.2, 0.39);
  const points = border.map((p) => V(p.x, 0.012, p.y));
  lines(
    base,
    ice,
    points.flatMap((p, i) => [p, points[(i + 1) % points.length]]),
    0.55,
  );
  const xLimit = w / 2 - 0.44,
    zLimit = d / 2 - 0.44;
  for (let x = 0.5 * Math.ceil(-2 * xLimit); x < xLimit; x += 0.5)
    grid.push(V(x, 0.008, -zLimit), V(x, 0.008, zLimit));
  for (let z = 0.5 * Math.ceil(-2 * zLimit); z < zLimit; z += 0.5)
    grid.push(V(-xLimit, 0.008, z), V(xLimit, 0.008, z));
  lines(base, ice, grid, 0.18);
  const bolts = [],
    pins = [];
  for (const sign of [-1, 1]) {
    const z = (sign * d) / 2;
    for (const side of [-1, 1]) {
      const x = side * (w / 2 - 0.5);
      bolts.push(V(x, 0.012, z - sign * 0.5));
      for (let i = 0; i < 6; i++) pins.push(V(x - side * (0.5 + i * 0.14), -0.32, z));
    }
    box(base, paint(mint), w * 0.22, 0.05, 0.06, 0, -0.17, z - sign * 0.05);
  }
  copies(base, new T.CylinderGeometry(0.065, 0.065, 0.022, 10), metal(steel), bolts);
  copies(base, new T.BoxGeometry(0.061, 0.083, 0.086), paint(ice), pins);
  return base;
}

export function markerBall(parent, radius, x, y, z = 0) {
  const b = group(parent, x, y, z);
  ball(b, metal(0xff7022, 0.24, 0.14), radius, 0, 0);
  for (let i = 0; i < 2; i++) {
    const belt = ring(b, paint(0xffedb5), radius * 0.985, 0.012, 0, 0);
    belt.rotation.set((i * PI) / 2, PI / 7, PI / 9);
  }
  glow(b, 0xff963a, radius * 6, 0, 0, 0, 0.37);
  return b;
}

export function ruler(parent, x, w, z, divisions, major = 5) {
  const markers = [];
  for (let i = 0; i <= divisions; i++) {
    const u = x + (w * i) / divisions;
    markers.push(V(u, 0.043, z), V(u, 0.043, z + (i % major ? 0.13 : 0.28)));
  }
  box(parent, metal(dark, 0.84, 0.16), w + 0.18, 0.034, 0.38, x + w / 2, 0.017, z + 0.14);
  lines(parent, 0xeaf9ff, markers, 0.88);
}

export function extents(w, d, y = 0) {
  return [-1, 1].flatMap((a) =>
    [-1, 1].flatMap((b) => [V((a * w) / 2, y - 0.58, (b * d) / 2), V((a * w) / 2, y, (b * d) / 2)]),
  );
}
