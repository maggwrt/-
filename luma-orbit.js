import * as T from './assets/vendor/three.module.min.js';

const PI = Math.PI;
const shell = 0xe7effb,
  edge = 0xc3d2e3,
  alloy = 0x8294aa,
  steel = 0x385271;
const black = 0x111f36,
  rubber = 0x26374e,
  gold = 0xff9f22;
const mint = 0x71fff2,
  amber = 0xffce56;
const clip = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => clip(x) ** 2 * (3 - 2 * clip(x));
const signPow = (x, p) => Math.sign(x) * Math.pow(Math.abs(x), p);

function group(parent, x = 0, y = 0, z = 0) {
  const part = new T.Group();
  parent.add(part);
  part.position.set(x, y, z);
  return part;
}

// Keep each rigid assembly in one draw call. A section is [depth, radius,
// optional vertical radius, optional superellipse exponent]. Local +Z is out.
function assembly(parent, material) {
  const positions = [],
    colors = [],
    indices = [];
  function lathe(color, sections, x = 0, y = 0, z = 0, axis = 'z', n = 28) {
    const tint = new T.Color(color);
    const start = positions.length / 3;
    sections.forEach(([depth, rx, ry = rx, power = 2, shade = 1], row) => {
      for (let i = 0; i < n; i++) {
        const angle = (2 * PI * i) / n;
        const u = rx * signPow(Math.cos(angle), 2 / power);
        const v = ry * signPow(Math.sin(angle), 2 / power);
        if (axis === 'y') positions.push(x + u, y + depth, z - v);
        else if (axis === 'x') positions.push(x + depth, y + v, z - u);
        else if (axis === '-x') positions.push(x - depth, y + v, z + u);
        else positions.push(x + u, y + v, z + depth);
        colors.push(tint.r * shade, tint.g * shade, tint.b * shade);
        if (row === 0) continue;
        const a = start + (row - 1) * n + i,
          b = start + (row - 1) * n + ((i + 1) % n);
        indices.push(a, b, a + n, b, b + n, a + n);
      }
    });
  }
  function orb(color, x, y, z, rx, ry = rx, rz = rx, n = 16) {
    const rows = Math.round(n / 2);
    lathe(
      color,
      Array.from({ length: rows + 1 }, (_, i) => {
        const t = PI * (i / rows - 0.5);
        return [rz * Math.sin(t), rx * Math.cos(t), ry * Math.cos(t)];
      }),
      x,
      y,
      z,
      'z',
      n,
    );
  }
  function disk(color, x, y, z, radius, length, axis = 'z', n = 24) {
    const r = Math.min(length * 0.28, radius * 0.15),
      h = length / 2;
    lathe(
      color,
      [
        [-h, 0],
        [-h, radius - r],
        [-h + r, radius],
        [h - r, radius],
        [h, radius - r],
        [h, 0],
      ],
      x,
      y,
      z,
      axis,
      n,
    );
  }
  function finish() {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    parent.add(new T.Mesh(geometry, material));
  }
  function ring(color, x, y, z, width, height, thickness, tilt) {
    const start = positions.length / 3,
      n = 36,
      tint = new T.Color(color);
    const c = Math.cos(tilt),
      s = Math.sin(tilt);
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * PI) / n;
      for (const k of [1, -1]) {
        const u = (width + k * thickness) * Math.cos(a),
          v = (height + k * thickness) * Math.sin(a);
        positions.push(x + u * c - v * s, y + v * c + u * s, z);
        colors.push(tint.r, tint.g, tint.b);
      }
      const j = start + i * 2,
        k = start + ((i + 1) % n) * 2;
      indices.push(j, k, j + 1, k, k + 1, j + 1);
    }
  }
  return { lathe, orb, disk, ring, finish };
}

// Small camera-facing haloes for the two light sources. Avoid a full-scene
// bloom pass, especially on low-power integrated graphics.
function halo(parent, color, y, width, height) {
  const glow = new T.Mesh(
    new T.PlaneGeometry(width, height),
    new T.ShaderMaterial({
      uniforms: { tint: { value: new T.Color(color) } },
      transparent: true,
      depthWrite: false,
      vertexShader: `
      varying vec2 d;
      void main() {
        d = uv * 2. - 1.;
        vec4 v = modelViewMatrix[3];
        v.xy += position.xy * length(modelViewMatrix[0].xyz);
        gl_Position = projectionMatrix * v;
      }`,
      fragmentShader: `
      uniform vec3 tint;
      varying vec2 d;
      void main() {
        gl_FragColor = vec4(tint, .72 * pow(max(1. - length(d),0.),2.4));
        #include <colorspace_fragment>
      }`,
    }),
  );
  glow.position.y = y;
  parent.add(glow);
  return glow;
}

// The selected component carries its own depth-tested guide. The superellipse
// matches the rounded visor, while the two round modules use an ordinary circle.
function componentGuide() {
  const guide = new T.Mesh(
    new T.PlaneGeometry(3.8, 3.8),
    new T.ShaderMaterial({
      uniforms: { power: { value: 2 }, strength: { value: 0 } },
      transparent: true,
      depthWrite: false,
      vertexShader: `
      varying vec2 local;
      void main() {
        local = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec2 local;
      uniform float power, strength;
      void main() {
        vec2 q = pow(abs(local),vec2(power));
        float edge = pow(q.x+q.y,1./power)-1.;
        float d = abs(edge)/max(fwidth(edge),.0001);
        float stroke = 1.-smoothstep(.66,1.6,d);
        float shadow = 1.-smoothstep(1.,2.9,d);
        float glow = .72*exp(-.32*d)*(1.-smoothstep(.45,.86,abs(edge)));
        vec3 tint = mix(vec3(.025,.98,.78),vec3(.0,.08,.13),.87*shadow);
        gl_FragColor = vec4(mix(tint,vec3(.3,1.,.8),stroke),strength*max(stroke,max(shadow*.92,glow)));
        #include <colorspace_fragment>
      }`,
    }),
  );
  guide.renderOrder = 1;
  return guide;
}

// The OLED and its reflections live on the same curved surface. No per-frame
// canvas uploads or postprocessing. All expressions use the local lens UVs.
function displayMaterial() {
  return new T.ShaderMaterial({
    uniforms: {
      gaze: { value: new T.Vector2() },
      blink: { value: 1 },
      smile: { value: 0 },
    },
    vertexShader: `
      varying vec2 uvFace;
      varying vec3 viewDir, faceNormal;
      void main() {
        vec4 v = modelViewMatrix * vec4(position,1.);
        faceNormal = normalMatrix * normal;
        viewDir = -v.xyz;
        uvFace = position.xy;
        gl_Position = projectionMatrix * v;
      }
    `,
    fragmentShader: `
      uniform vec2 gaze;
      uniform float blink, smile;
      varying vec2 uvFace;
      varying vec3 viewDir, faceNormal;
      float dotMask(vec2 p, vec2 r) { return length(p / r); }
      void main() {
        vec3 n = normalize(faceNormal);
        vec3 v = normalize(viewDir);
        vec3 reflection = reflect(-v,n);
        float rim = pow(1.-clamp(dot(n,v),0.,1.),2.);
        vec3 col = vec3(.002,.006,.02) + vec3(.01,.024,.044) * smoothstep(.08,.38,uvFace.y);
        col += rim * vec3(.12,.29,.45);
        // Long, diffused softbox on the glass, with an independent edge glint.
        vec2 a = reflection.xy;
        a.y += .22 * a.x;
        float sheen = dotMask(a-vec2(-.18,.79), vec2(.65,.22));
        col += vec3(.18,.26,.38) * (1.-smoothstep(.72,1.08,sheen)) * smoothstep(-.2,.35,reflection.z);
        col += vec3(.06,.18,.28) * pow(max(0.,dot(reflection,normalize(vec3(.8,-.52,.1)))),20.);
        col += vec3(.8,.96,1.) * pow(max(0., dot(reflection, normalize(vec3(-.72,.59,.35)))),220.);

        vec2 p = uvFace - gaze;
        p.x = abs(p.x);
        vec2 q = p - vec2(.200,.020);
        float width = mix(.051,.035,smile);
        vec2 eye = vec2(q.x,q.y-clamp(q.y,-.053,.053));
        float d = length(eye) - width;
        float arch = clamp(q.x,-.075,.075);
        float curved = length(q - vec2(arch,.029-7.*arch*arch)) - .022;
        d = mix(d, curved, smile);
        d = mix(length(vec2(q.x-clamp(q.x,-.046,.046),q.y))-.011,d,blink);
        float lip = clamp(p.x,0.,.079+.014*smile);
        d = min(d, length(p-vec2(lip,-.137-.018*smile+5.9*lip*lip))-.016);
        float aa = max(.001, .6 * fwidth(d));
        vec3 glow = vec3(.01,.91,.77);
        col += glow * (.32 * exp(-42.*max(0.,d)) + .074 * exp(-11.*max(0.,d)));
        col = mix(col, vec3(.27,1.,.88), 1.-smoothstep(-aa,aa,d));
        col += vec3(.34,.1,.07) * (1.-smoothstep(0.,.032,d+.044));
        vec2 cheek = p-vec2(.302,-.090);
        cheek.x -= clamp(floor(cheek.x/.037+.5),-1.,1.)*.037;
        float c = length(cheek);
        col += vec3(.99,.48,.087) * (1.-smoothstep(.006-aa,.013+aa,c)+.17*exp(-48.*c));
        gl_FragColor = vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

export function createLuma() {
  const bodyPaint = new T.MeshPhongMaterial({ vertexColors: true, specular: 0x62748b, shininess: 64 });
  const lamp = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const display = displayMaterial();
  const root = new T.Group();
  const body = group(root),
    head = group(body, 0, 0.222, 0.008);
  const visor = group(head),
    back = group(head),
    aerial = group(head, 0.277, 0.392, -0.085);
  const chassis = assembly(head, bodyPaint),
    lens = assembly(visor, display);
  const seal = assembly(visor, bodyPaint),
    helmet = assembly(back, bodyPaint);

  // The lens, pressure seal and helmet slide apart along the optical axis.
  const contour = (part, color, rows) =>
    part.lathe(
      color,
      rows.map(([z, w, h]) => [z, w, h, 2.65]),
      0,
      0,
      0,
      'z',
      48,
    );
  contour(lens, shell, [
    [0.292, 0.561, 0.36],
    [0.36, 0.544, 0.348],
    [0.42, 0.502, 0.316],
    [0.464, 0.439, 0.271],
    [0.502, 0.352, 0.217],
    [0.532, 0.249, 0.154],
    [0.549, 0.125, 0.078],
    [0.553, 0, 0],
  ]);
  contour(seal, black, [
    [0.202, 0, 0],
    [0.202, 0.539, 0.347],
    [0.221, 0.567, 0.368],
    [0.27, 0.576, 0.375],
    [0.304, 0.57, 0.368],
    [0.313, 0.559, 0.359],
    [0.31, 0.547, 0.347],
  ]);
  contour(seal, alloy, [
    [0.247, 0.565, 0.368],
    [0.255, 0.58, 0.379],
    [0.272, 0.58, 0.379],
    [0.277, 0.575, 0.375],
  ]);
  contour(chassis, shell, [
    [-0.155, 0.554, 0.408],
    [-0.12, 0.607, 0.449],
    [-0.045, 0.634, 0.47],
    [0.071, 0.635, 0.471],
    [0.152, 0.622, 0.452],
    [0.211, 0.604, 0.426],
    [0.253, 0.592, 0.402],
    [0.273, 0.578, 0.378],
    [0.259, 0.564, 0.363],
    [0.165, 0.54, 0.339],
  ]);
  contour(chassis, rubber, [
    [-0.16, 0, 0],
    [-0.16, 0.551, 0.403],
    [-0.14, 0.582, 0.427],
    [0.166, 0.558, 0.373],
    [0.185, 0.527, 0.338],
    [0.185, 0, 0],
  ]);
  contour(helmet, edge, [
    [-0.5, 0, 0],
    [-0.482, 0.218, 0.153],
    [-0.426, 0.392, 0.29],
    [-0.34, 0.514, 0.38],
    [-0.231, 0.582, 0.429],
    [-0.164, 0.602, 0.442],
    [-0.135, 0.594, 0.435],
    [-0.13, 0, 0],
  ]);
  contour(helmet, gold, [
    [-0.223, 0.578, 0.424],
    [-0.218, 0.592, 0.437],
    [-0.176, 0.602, 0.442],
    [-0.17, 0.59, 0.432],
  ]);
  // The sensor and connectors become visible as the shell opens.
  chassis.disk(steel, 0, 0, 0.179, 0.229, 0.042);
  chassis.disk(gold, 0, 0, 0.205, 0.168, 0.026);
  chassis.disk(black, 0, 0, 0.217, 0.132, 0.026);
  const indicators = assembly(head, lamp);
  indicators.disk(mint, 0, 0, 0.231, 0.083, 0.012);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) chassis.disk(gold, s * 0.349, (i - 1) * 0.059, 0.194, 0.013, 0.028, 'z', 8);
  }
  for (const p of [lens, seal, chassis, helmet, indicators]) p.finish();

  const mast = assembly(aerial, bodyPaint),
    tip = assembly(aerial, lamp);
  mast.disk(black, 0, 0.114, 0, 0.018, 0.221, 'y', 12);
  mast.disk(steel, 0, 0.034, 0, 0.056, 0.091, 'y', 16);
  mast.disk(gold, 0, 0.076, 0, 0.048, 0.036, 'y', 16);
  mast.disk(gold, 0, 0.213, 0, 0.056, 0.042, 'y', 16);
  tip.orb(amber, 0, 0.26, 0, 0.068, 0.068, 0.068, 20);
  tip.orb(0xffefb4, -0.014, 0.281, 0.026, 0.046);
  const ping = halo(aerial, 0xffbb39, 0.26, 0.48, 0.48);
  mast.finish();
  tip.finish();

  const pods = [],
    arms = [];
  const torso = assembly(body, bodyPaint),
    core = group(body, 0, -0.518, 0.291);
  const jets = group(body, 0, -0.833, 0),
    nozzle = assembly(jets, bodyPaint);
  const crest = assembly(core, bodyPaint),
    light = assembly(core, lamp);
  torso.disk(black, 0, -0.249, 0, 0.241, 0.15, 'y');
  torso.disk(steel, 0, -0.28, 0, 0.245, 0.023, 'y');
  torso.lathe(
    shell,
    [
      [-0.838, 0.17],
      [-0.793, 0.262],
      [-0.737, 0.313],
      [-0.651, 0.363],
      [-0.548, 0.384],
      [-0.46, 0.375, 0.375, 2, 0.87],
      [-0.415, 0.362, 0.362, 2, 0.66],
      [-0.369, 0.338, 0.338, 2, 0.5],
      [-0.337, 0.307, 0.307, 2, 0.32],
      [-0.3, 0.204, 0.204, 2, 0.23],
      [-0.298, 0],
    ],
    0,
    0,
    0,
    'y',
    36,
  );
  // A removable flight recorder with a concentric illuminated status ring.
  crest.disk(steel, 0, 0, 0.024, 0.156, 0.085);
  crest.disk(gold, 0, 0, 0.071, 0.151, 0.044);
  crest.disk(black, 0, 0, 0.095, 0.124, 0.047);
  light.disk(mint, 0, 0, 0.12, 0.052, 0.009);
  light.ring(mint, 0, 0, 0.124, 0.095, 0.037, 0.007, 0.56);
  light.disk(amber, 0.06, 0.062, 0.125, 0.014, 0.006, 'z', 10);
  nozzle.disk(rubber, 0, 0.036, 0, 0.229, 0.112, 'y');
  nozzle.disk(gold, 0, 0.019, 0, 0.25, 0.044, 'y');
  nozzle.disk(steel, 0, -0.04, 0, 0.188, 0.064, 'y');
  const thrust = assembly(jets, lamp);
  thrust.disk(mint, 0, -0.014, 0, 0.22, 0.022, 'y');
  thrust.disk(mint, 0, -0.073, 0, 0.151, 0.016, 'y');
  const plume = group(jets, 0, -0.076, 0);
  const exhaust = assembly(
    plume,
    new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.28, depthWrite: false }),
  );
  exhaust.lathe(
    mint,
    [
      [-0.103, 0],
      [-0.061, 0.071],
      [0, 0.137],
    ],
    0,
    0,
    0,
    'y',
  );
  const aura = halo(plume, mint, -0.024, 0.65, 0.46);
  for (const p of [crest, light, nozzle, thrust, exhaust]) p.finish();

  for (const s of [-1, 1]) {
    const axis = s === 1 ? 'x' : '-x';
    const ear = group(head, 0.619 * s, 0.004, -0.055);
    const radio = assembly(ear, bodyPaint),
      beacon = assembly(ear, lamp);
    radio.disk(black, 0, 0, 0, 0.229, 0.09, axis);
    radio.disk(gold, s * 0.051, 0, 0, 0.212, 0.088, axis);
    radio.disk(shell, s * 0.1, 0, 0, 0.183, 0.072, axis);
    radio.disk(steel, s * 0.134, 0, 0, 0.102, 0.018, axis);
    beacon.disk(mint, s * 0.145, 0, 0, 0.067, 0.012, axis);
    for (const a of [-1, 0, 1]) {
      radio.disk(
        steel,
        s * 0.136,
        0.137 * Math.cos((a * PI) / 6),
        0.137 * Math.sin((a * PI) / 6),
        0.015,
        0.009,
        axis,
        10,
      );
    }
    radio.finish();
    beacon.finish();
    pods.push({ s, ear });

    const arm = group(body, s * 0.366, -0.427, 0);
    const glove = group(arm, 0, -0.234, 0.015);
    const sleeve = assembly(arm, bodyPaint),
      hand = assembly(glove, bodyPaint);
    torso.orb(steel, s * 0.358, -0.426, 0, 0.114);
    sleeve.disk(black, 0, -0.078, 0, 0.078, 0.164, 'y', 16);
    sleeve.lathe(
      edge,
      [
        [-0.224, 0.058],
        [-0.202, 0.092],
        [-0.147, 0.1],
        [-0.083, 0.079],
        [-0.082, 0],
      ],
      0,
      0,
      0,
      'y',
      18,
    );
    sleeve.orb(black, 0, -0.228, 0, 0.078);
    hand.lathe(
      shell,
      [
        [-0.274, 0],
        [-0.258, 0.063],
        [-0.222, 0.105],
        [-0.146, 0.121],
        [-0.076, 0.103],
        [-0.056, 0.086],
        [-0.055, 0],
      ],
      0,
      0,
      0,
      'y',
      20,
    );
    hand.disk(gold, 0, -0.08, 0, 0.111, 0.048, 'y', 20);
    hand.orb(edge, -s * 0.071, -0.154, 0.063, 0.055, 0.077, 0.055, 12);
    hand.orb(black, 0, -0.145, 0.112, 0.053, 0.063, 0.012, 12);
    sleeve.finish();
    hand.finish();
    arms.push({ s, arm, glove });
  }
  torso.finish();

  const guide = componentGuide();
  const modules = [
    { target: head, z: 0.242, width: 0.298, height: 0.298 },
    { target: core, z: 0.077, width: 0.211, height: 0.211 },
    { target: visor, z: 0.314, width: 0.644, height: 0.428 },
  ];
  function pose(t, { greeting = 0, x = 0, y = 0, expanded = 0, restored = false, component = 0 } = {}) {
    const lift = smooth(greeting / 0.24) * smooth((1 - greeting) / 0.25);
    const spread = smooth(expanded),
      drift = Math.sin(t * 1.72);
    const blink = Math.min(1, Math.abs(((t + 1.68) % 4.53) - 2.27) * 11);
    const lookX = T.MathUtils.clamp(x, -1, 1),
      lookY = T.MathUtils.clamp(y, -1, 1);
    display.uniforms.blink.value = Math.max(blink, lift);
    display.uniforms.smile.value = Math.max(lift, restored ? 0.27 : 0);
    display.uniforms.gaze.value.set(0.063 * lookX, 0.047 * lookY);
    body.rotation.z = 0.022 * drift - 0.08 * lift;
    head.rotation.set(
      -0.084 * lookY + 0.025 * Math.sin(t * 1.85),
      0.13 * lookX,
      0.047 * drift + 0.063 * lookX + 0.077 * lift,
    );
    head.position.y = 0.222 + 0.146 * spread;
    visor.position.z = 0.79 * spread;
    back.position.z = -0.57 * spread;
    aerial.position.y = 0.392 + 0.302 * spread;
    ping.scale.setScalar(1 + 0.12 * Math.sin(3 * t) + 0.34 * lift);
    aerial.rotation.z = -0.319 + 0.044 * Math.sin(t * 2.7) + 0.073 * lift * Math.sin(t * 7);
    core.position.z = 0.291 + 0.53 * spread;
    core.position.y = -0.518 - 0.08 * spread;
    core.rotation.y = 0.31 * spread;
    core.rotation.z = 2 * PI * spread;
    const part = modules[component] || modules[0];
    if (guide.parent !== part.target) {
      part.target.add(guide);
      guide.position.z = part.z;
      guide.scale.set(part.width, part.height, 1);
      guide.material.uniforms.power.value = part.target === visor ? 2.65 : 2;
    }
    guide.visible = spread > 0.73;
    if (guide.visible) guide.material.uniforms.strength.value = smooth((spread - 0.73) / 0.27);
    jets.position.y = -0.833 - 0.279 * spread;
    plume.scale.y = 0.83 + 0.11 * Math.cos(8 * t) + 0.06 * Math.sin(13 * t);
    aura.scale.setScalar(1 + 0.1 * drift + 0.31 * lift);
    for (const { s, ear } of pods) ear.position.x = s * (0.619 + 0.49 * spread);
    for (const { s, arm, glove } of arms) {
      const wave = s > 0 ? lift : 0;
      arm.position.x = s * (0.366 + 0.369 * spread + 0.056 * wave);
      arm.rotation.set(
        -0.18 - 0.38 * wave,
        0,
        s * (0.63 + 0.061 * Math.cos(t * 2.2 + s) + 1.2 * wave + 0.34 * spread),
      );
      glove.rotation.x = -0.216 + 0.141 * drift;
      glove.rotation.z = s * (-0.11 + 0.95 * wave + 0.4 * wave * Math.sin(greeting * PI * 6));
    }
  }
  pose(0);
  return { root, pose };
}
