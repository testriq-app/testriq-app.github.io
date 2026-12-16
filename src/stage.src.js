/* Testriq 3D stage: the objects of test day floating around one centrepiece.
   This is the source of js/stage.js. To rebuild after editing, see README.md
   (esbuild bundles three.js, MIT licence, into that one file).

   Every colour comes from the CSS tokens in tokens.css, read at run time.
   The scene only runs while the hero is on screen, stops when motion is paused,
   and draws one still frame when the visitor prefers reduced motion. */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, Color, CanvasTexture, SRGBColorSpace,
  MeshPhysicalMaterial, MeshStandardMaterial, SphereGeometry, CylinderGeometry, TorusGeometry,
  ConeGeometry, BoxGeometry, LatheGeometry, ExtrudeGeometry, CircleGeometry, Shape, Vector2, Vector3,
  PMREMGenerator, ACESFilmicToneMapping, DirectionalLight, HemisphereLight, RepeatWrapping,
  TubeGeometry, CatmullRomCurve3, Box3
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const root = document.documentElement;
const style = getComputedStyle(root);
const raw = (name) => style.getPropertyValue(name).trim();

/* oklch tokens become sRGB through a 1 x 1 canvas, so three.js can use them */
const probe = document.createElement('canvas');
probe.width = probe.height = 1;
const pctx = probe.getContext('2d', { willReadFrequently: true });
function rgb(name) {
  pctx.clearRect(0, 0, 1, 1);
  pctx.fillStyle = raw(name);
  pctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = pctx.getImageData(0, 0, 1, 1).data;
  return new Color(`rgb(${r}, ${g}, ${b})`);
}

const C = {
  paper: rgb('--color-paper'), paper2: rgb('--color-paper-2'), ink: rgb('--color-ink'), ink2: rgb('--color-ink-2'),
  accent: rgb('--color-accent'), easy: rgb('--color-easy'), medium: rgb('--color-medium'), hard: rgb('--color-hard'),
  advanced: rgb('--color-advanced'), expert: rgb('--color-expert'), wood: rgb('--color-wood'), steel: rgb('--color-steel'),
};
const CSS = (name) => raw(name);
const DISPLAY = raw('--font-display');
const BODY = raw('--font-body');

/* ---------- materials ---------- */
const plastic = (color, o = {}) => new MeshPhysicalMaterial({ color, roughness: 0.3, metalness: 0, clearcoat: 0.85, clearcoatRoughness: 0.16, ...o });
const matte = (color, o = {}) => new MeshStandardMaterial({ color, roughness: 0.78, metalness: 0, ...o });
const metal = (color, roughness = 0.26, o = {}) => new MeshStandardMaterial({ color, roughness, metalness: 1, ...o });

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}

/* a face with one glyph on it: tiles, keys, the band cube */
function glyphTex(text, bg, fg, { face = DISPLAY, scale = 0.62, weight = 400, sub } = {}) {
  return canvasTex(512, 512, (x, w, h) => {
    x.fillStyle = CSS(bg); x.fillRect(0, 0, w, h);
    x.fillStyle = CSS(fg); x.textAlign = 'center'; x.textBaseline = 'middle';
    let size = h * scale;
    x.font = `${weight} ${size}px ${face}`;
    while (x.measureText(text).width > w * 0.78 && size > 40) { size -= 8; x.font = `${weight} ${size}px ${face}`; }
    x.fillText(text, w / 2, sub ? h * 0.47 : h * 0.53);
    if (sub) { x.font = `600 ${h * 0.09}px ${BODY}`; x.fillText(sub, w / 2, h * 0.8); }
  });
}

/* the microphone grille: a field of perforations, used as a bump map */
const grilleBump = () => canvasTex(256, 256, (x, w, h) => {
  x.fillStyle = CSS('--color-steel'); x.fillRect(0, 0, w, h);
  x.fillStyle = CSS('--color-ink');
  const step = 16;
  for (let r = 0; r < h / step; r++) for (let c = 0; c < w / step; c++) {
    x.beginPath(); x.arc(c * step + (r % 2 ? step / 2 : 0) + 4, r * step + 8, 4.2, 0, Math.PI * 2); x.fill();
  }
}, [10, 5]);

/* page edges of a closed book */
const pageEdges = () => canvasTex(64, 256, (x, w, h) => {
  x.fillStyle = CSS('--color-paper'); x.fillRect(0, 0, w, h);
  x.strokeStyle = CSS('--color-paper-3'); x.lineWidth = 1;
  for (let i = 3; i < w; i += 3) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); }
});

/* a ruled notebook page with a few corrections in the margin */
const ruledPage = (marks) => canvasTex(512, 640, (x, w, h) => {
  x.fillStyle = CSS('--color-paper'); x.fillRect(0, 0, w, h);
  x.strokeStyle = CSS('--color-accent-hi'); x.lineWidth = 3;
  for (let y = 90; y < h - 30; y += 44) { x.beginPath(); x.moveTo(30, y); x.lineTo(w - 30, y); x.stroke(); }
  x.strokeStyle = CSS('--color-expert'); x.lineWidth = 3;
  x.beginPath(); x.moveTo(84, 40); x.lineTo(84, h - 30); x.stroke();
  x.fillStyle = CSS('--color-ink'); x.textBaseline = 'alphabetic';
  marks.forEach(([text, row, colour]) => {
    x.fillStyle = CSS(colour || '--color-ink');
    x.font = `400 34px ${DISPLAY}`;
    x.fillText(text, 104, 82 + row * 44);
  });
});

/* a stopwatch dial: sixty ticks and four figures */
const dial = () => canvasTex(512, 512, (x, w, h) => {
  const cx = w / 2, cy = h / 2;
  x.fillStyle = CSS('--color-paper'); x.fillRect(0, 0, w, h);
  x.strokeStyle = CSS('--color-ink');
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2, long = i % 5 === 0;
    x.lineWidth = long ? 7 : 3;
    const r1 = 232, r2 = long ? 196 : 212;
    x.beginPath(); x.moveTo(cx + Math.sin(a) * r1, cy - Math.cos(a) * r1); x.lineTo(cx + Math.sin(a) * r2, cy - Math.cos(a) * r2); x.stroke();
  }
  x.fillStyle = CSS('--color-ink'); x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = `400 64px ${DISPLAY}`;
  [['60', 0], ['15', 1], ['30', 2], ['45', 3]].forEach(([t, q]) => {
    const a = q * Math.PI / 2; x.fillText(t, cx + Math.sin(a) * 150, cy - Math.cos(a) * 150 + 4);
  });
});

/* ---------- the objects ---------- */
function microphone() {
  const g = new Group();
  const bump = grilleBump();
  const head = new Mesh(new SphereGeometry(0.8, 72, 48), metal(C.steel, 0.32, { bumpMap: bump, bumpScale: 3 }));
  head.position.y = 1.1;
  const ring = new Mesh(new TorusGeometry(0.81, 0.075, 24, 96), plastic(C.accent));
  ring.rotation.x = Math.PI / 2; ring.position.y = 1.1;
  const collar = new Mesh(new CylinderGeometry(0.52, 0.47, 0.3, 64), metal(C.steel, 0.18));
  collar.position.y = 0.33;
  const body = new Mesh(new CylinderGeometry(0.46, 0.33, 2.1, 64), plastic(C.ink));
  body.position.y = -0.77;
  const sw = new Mesh(new RoundedBoxGeometry(0.17, 0.46, 0.14, 3, 0.06), plastic(C.expert));
  sw.position.set(0, -0.35, 0.42); sw.rotation.x = -0.06;
  const foot = new Mesh(new CylinderGeometry(0.34, 0.3, 0.16, 48), metal(C.steel, 0.2));
  foot.position.y = -1.88;
  g.add(head, ring, collar, body, sw, foot);
  return g;
}

function headphones(colour, boom = false) {
  const g = new Group();
  const shell = plastic(colour);
  const soft = matte(C.ink, { roughness: 0.92 });
  const band = new Mesh(new TorusGeometry(1.05, 0.1, 24, 96, Math.PI), shell);
  const pad = new Mesh(new TorusGeometry(0.98, 0.075, 20, 64, Math.PI * 0.5), soft);
  pad.rotation.z = Math.PI * 0.25;
  g.add(band, pad);
  for (const side of [-1, 1]) {
    const yoke = new Mesh(new CylinderGeometry(0.05, 0.05, 0.36, 16), metal(C.steel));
    yoke.position.set(side * 1.05, -0.12, 0);
    const cup = new Mesh(new CylinderGeometry(0.4, 0.4, 0.3, 48), shell);
    cup.rotation.z = Math.PI / 2; cup.position.set(side * 1.08, -0.42, 0);
    const cushion = new Mesh(new TorusGeometry(0.29, 0.11, 20, 48), soft);
    cushion.rotation.y = Math.PI / 2; cushion.position.set(side * 0.9, -0.42, 0);
    g.add(yoke, cup, cushion);
  }
  if (boom) {
    const path = new CatmullRomCurve3([new Vector3(-1.2, -0.42, 0.05), new Vector3(-1.15, -0.85, 0.35), new Vector3(-0.7, -1.12, 0.75), new Vector3(-0.25, -1.1, 0.9)]);
    const arm = new Mesh(new TubeGeometry(path, 48, 0.045, 12, false), plastic(C.ink));
    const tip = new Mesh(new SphereGeometry(0.13, 32, 24), matte(C.ink, { roughness: 0.95 }));
    tip.position.set(-0.22, -1.1, 0.9);
    g.add(arm, tip);
  }
  return g;
}

function pencil() {
  const g = new Group();
  const body = new Mesh(new CylinderGeometry(0.14, 0.14, 2.5, 6), plastic(C.hard));
  const wood = new Mesh(new ConeGeometry(0.14, 0.4, 6), matte(C.wood));
  wood.position.y = 1.45;
  const lead = new Mesh(new ConeGeometry(0.05, 0.13, 16), matte(C.ink));
  lead.position.y = 1.6;
  const ferrule = new Mesh(new CylinderGeometry(0.15, 0.15, 0.24, 32), metal(C.steel, 0.2));
  ferrule.position.y = -1.37;
  const eraser = new Mesh(new CylinderGeometry(0.14, 0.14, 0.22, 32), matte(C.expert, { roughness: 0.6 }));
  eraser.position.y = -1.6;
  g.add(body, wood, lead, ferrule, eraser);
  return g;
}

function book(colour) {
  const g = new Group();
  const cover = plastic(colour, { roughness: 0.55, clearcoat: 0.3 });
  const edges = pageEdges();
  const paper = matte(C.paper);
  const pagesMat = [matte(C.paper, { map: edges }), paper, paper, paper, paper, paper];
  const pages = new Mesh(new BoxGeometry(1.42, 1.92, 0.3), pagesMat);
  pages.position.x = 0.04;
  const front = new Mesh(new RoundedBoxGeometry(1.56, 2.04, 0.07, 3, 0.03), cover);
  front.position.z = 0.185;
  const back = front.clone(); back.position.z = -0.185;
  const spine = new Mesh(new RoundedBoxGeometry(0.12, 2.04, 0.44, 3, 0.05), cover);
  spine.position.x = -0.74;
  g.add(pages, front, back, spine);
  return g;
}

function notebook() {
  const g = new Group();
  const cover = plastic(C.medium, { roughness: 0.5, clearcoat: 0.3 });
  const halves = [
    [-1, ruledPage([['an', 1, '--color-expert'], ['a  better word', 3], ['since 2019', 5, '--color-easy']])],
    [1, ruledPage([['affect', 2, '--color-expert'], ['effect', 2.9, '--color-easy'], ['review in 4 days', 6]])],
  ];
  for (const [side, tex] of halves) {
    const half = new Group();
    const board = new Mesh(new RoundedBoxGeometry(1.7, 2.24, 0.07, 3, 0.03), cover);
    board.position.set(side * 0.85, 0, -0.06);
    const sheetMats = [matte(C.paper), matte(C.paper), matte(C.paper), matte(C.paper), matte(C.paper, { map: tex }), matte(C.paper)];
    const sheet = new Mesh(new BoxGeometry(1.6, 2.12, 0.1), sheetMats);
    sheet.position.set(side * 0.82, 0, 0.03);
    half.add(board, sheet);
    half.rotation.y = side * -0.22;
    g.add(half);
  }
  const ribbon = new Mesh(new BoxGeometry(0.1, 1.2, 0.02), matte(C.expert));
  ribbon.position.set(0.05, -1.4, 0.08);
  g.add(ribbon);
  return g;
}

function tile(text, colour) {
  const ink = '--color-ink';
  const side = plastic(C[colour]);
  const tex = glyphTex(text, `--color-${colour}`, ink, { scale: 0.66 });
  const face = plastic(new Color(1, 1, 1), { map: tex });
  return new Mesh(new RoundedBoxGeometry(0.96, 0.96, 0.32, 4, 0.14), [side, side, side, side, face, face]);
}

function key(text) {
  const g = new Group();
  const tex = glyphTex(text, '--color-paper', '--color-ink', { face: BODY, weight: 600, scale: 0.42 });
  const capSide = plastic(C.paper);
  const cap = new Mesh(new RoundedBoxGeometry(0.86, 0.86, 0.36, 4, 0.12), [capSide, capSide, capSide, capSide, plastic(new Color(1, 1, 1), { map: tex }), capSide]);
  const base = new Mesh(new RoundedBoxGeometry(0.96, 0.96, 0.2, 4, 0.08), plastic(C.ink2));
  base.position.z = -0.22;
  g.add(cap, base);
  return g;
}

function bandCube(size = 1) {
  const faces = ['9', '4', '7', '5', '8', '6'].map((n) => plastic(new Color(1, 1, 1), { map: glyphTex(n, '--color-paper', '--color-ink', { scale: 0.62, sub: 'band' }) }));
  return new Mesh(new RoundedBoxGeometry(size, size, size, 5, size * 0.16), faces);
}

function stopwatch(colour) {
  const g = new Group();
  const shell = plastic(colour);
  const body = new Mesh(new CylinderGeometry(1, 1, 0.36, 72), shell);
  body.rotation.x = Math.PI / 2;
  const face = new Mesh(new CircleGeometry(0.86, 72), matte(C.paper, { map: dial(), roughness: 0.5 }));
  face.position.z = 0.182;
  const rim = new Mesh(new TorusGeometry(0.9, 0.06, 16, 72), metal(C.steel, 0.2));
  rim.position.z = 0.19;
  const crown = new Mesh(new CylinderGeometry(0.11, 0.11, 0.26, 24), metal(C.steel, 0.2));
  crown.position.y = 1.1;
  const button = new Mesh(new CylinderGeometry(0.21, 0.21, 0.14, 32), shell);
  button.position.y = 1.28;
  const hand = new Group();
  const needle = new Mesh(new BoxGeometry(0.05, 0.72, 0.02), matte(C.expert));
  needle.position.y = 0.28;
  const hub = new Mesh(new CylinderGeometry(0.07, 0.07, 0.05, 24), matte(C.expert));
  hub.rotation.x = Math.PI / 2;
  hand.add(needle, hub); hand.position.z = 0.2;
  g.add(body, face, rim, crown, button, hand);
  g.userData.hand = hand;
  return g;
}

function triangle() {
  /* the isosceles triangle from SAT Math, test 1: 20 degrees between the equal sides */
  const half = Math.tan((10 * Math.PI) / 180) * 2.4;
  const s = new Shape([new Vector2(0, 1.2), new Vector2(-half, -1.2), new Vector2(half, -1.2)]);
  const geo = new ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 4 });
  geo.center();
  return new Mesh(geo, plastic(C.easy));
}

function bell() {
  const g = new Group();
  const profile = [[0, 1.0], [0.18, 0.98], [0.34, 0.88], [0.46, 0.62], [0.54, 0.2], [0.66, -0.25], [0.86, -0.52], [0.9, -0.6], [0.0, -0.6]].map(([x, y]) => new Vector2(x, y));
  const dome = new Mesh(new LatheGeometry(profile, 72), metal(C.hard, 0.24));
  const knob = new Mesh(new SphereGeometry(0.14, 32, 24), metal(C.hard, 0.2));
  knob.position.y = 1.08;
  const clapper = new Mesh(new SphereGeometry(0.16, 32, 24), metal(C.steel, 0.2));
  clapper.position.y = -0.72;
  g.add(dome, knob, clapper);
  return g;
}

const MAKE = {
  mic: () => microphone(),
  headphones: () => headphones(C.medium),
  headset: () => headphones(C.medium, true),
  pencil: () => pencil(),
  book: () => book(C.advanced),
  notebook: () => notebook(),
  die: () => bandCube(1),
  stopwatch: () => stopwatch(C.expert),
  watch: () => stopwatch(C.ink),
  triangle: () => triangle(),
  bell: () => bell(),
};
function make(spec) {
  const [kind, arg, colour] = spec.split(':');
  if (kind === 'tile') return tile(arg, colour || 'easy');
  if (kind === 'key') return key(arg);
  return MAKE[kind]();
}

/* each page names the ring of objects; with no centrepiece, the app on a phone ([data-stage-spot]) is the centre
   and the ring circles it, passing behind it, never across it */
const PRESETS = {
  home: { centre: null, tilt: 0, ring: ['mic', 'tile:A:easy', 'headphones', 'die', 'pencil', 'tile:B:expert', 'watch'] },
  ielts: { centre: null, tilt: 0, ring: ['mic', 'tile:A:easy', 'headphones', 'die', 'book', 'pencil', 'tile:B:advanced'] },
  sat: { centre: null, tilt: 0, ring: ['stopwatch', 'tile:π:medium:paper', 'triangle', 'tile:A:easy', 'pencil', 'tile:√:hard', 'tile:B:advanced'] },
  pte: { centre: null, tilt: 0, ring: ['headset', 'key:Q', 'mic', 'key:W', 'watch', 'key:E', 'pencil'] },
  features: { centre: null, tilt: 0, ring: ['notebook', 'bell', 'tile:A:easy', 'mic', 'die', 'headphones', 'pencil'] },
};

/* a small seeded random, so the layout is the same on every visit */
function seeded(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

async function start(stage) {
  const preset = PRESETS[stage.dataset.stage] || PRESETS.home;
  const spot = stage.closest('[data-hero]')?.querySelector('[data-stage-spot]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  try { await Promise.all([document.fonts.load(`400 64px ${DISPLAY}`), document.fonts.load(`600 64px ${BODY}`)]); } catch (e) { /* fonts are a nicety here */ }

  let renderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: /poster/.test(location.search) });
  } catch (e) { return; }
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.className = 'stage-canvas';
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, matchMedia('(max-width: 40rem)').matches ? 1.5 : 2));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  stage.appendChild(canvas);

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.75;
  const key = new DirectionalLight(new Color(1, 1, 1), 1.7);
  key.position.set(-4, 7, 6);
  const fill = new HemisphereLight(C.paper, C.ink2, 0.55);
  scene.add(key, fill);

  const camera = new PerspectiveCamera(28, 1, 0.1, 100);
  camera.position.set(0, 1.4, 15);
  camera.lookAt(0, 0, 0);

  const world = new Group();
  scene.add(world);
  /* halo: the centre is the phone in the page, not an object in the scene */
  const halo = !preset.centre;
  const centre = new Group();
  let piece = null, centreH = 1;
  if (!halo) {
    /* the centrepiece turns about the middle of its own shape, so a boom or a strap never hangs into the text */
    piece = make(preset.centre);
    piece.position.sub(new Box3().setFromObject(piece).getCenter(new Vector3()));
    centre.add(piece);
    world.add(centre);
    /* its height in the resting tilt, so it can be fitted between the headline and the lede */
    centre.rotation.set(0, -0.35, preset.tilt);
    centre.updateMatrixWorld(true);
    centreH = new Box3().setFromObject(centre).getSize(new Vector3()).y || 1;
  }

  const rnd = seeded(preset.ring.length * 977 + (preset.centre || 'phone').length);
  const ring = preset.ring.map((spec, i, all) => {
    const obj = make(spec);
    const n = all.length;
    const item = {
      obj, spec,
      phase: (i / n) * Math.PI * 2 + (rnd() - 0.5) * 0.35,
      /* heights spread evenly (golden-ratio steps), so the sides fill from beside the headline down to the lede */
      lift: ((((i * 0.618034) + rnd() * 0.15) % 1) - 0.5) * 3.3,
      bob: 0.16 + rnd() * 0.16,
      bobT: 6 + rnd() * 5,
      bobP: rnd() * Math.PI * 2,
      spin: new Vector3((rnd() - 0.5) * 0.5, (rnd() - 0.5) * 0.7, (rnd() - 0.5) * 0.4),
      rot0: new Vector3(rnd() * 6, rnd() * 6, rnd() * 6),
      size: spec.startsWith('tile') || spec.startsWith('key') ? 0.72 : spec === 'die' ? 0.78 : 0.62,
    };
    world.add(obj);
    return item;
  });

  let rx = 4.4, rz = 1.9, scale = 1, w = 1, h = 1, fit = 1, flat = 0.6;
  /* halo: the phone's half width and half height, and the objects' size, in world units */
  let hw = 1, hh = 2, hs = 1;
  function layout() {
    const r = stage.getBoundingClientRect();
    w = Math.max(1, r.width); h = Math.max(1, r.height);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const dist = camera.position.length();
    const visH = 2 * Math.tan((camera.fov * Math.PI) / 360) * dist;
    const visW = visH * camera.aspect;
    if (halo) {
      const u = visH / h;
      let cx = 0, cy = 0;
      if (spot) {
        /* offsets, not the on-screen box, so the phone's rise-in and float never move the ring */
        const same = spot.offsetParent && spot.offsetParent === stage.offsetParent;
        const b = spot.getBoundingClientRect();
        const sx = same ? spot.offsetLeft - stage.offsetLeft + spot.offsetWidth / 2 : b.left + b.width / 2 - r.left;
        const sy = same ? spot.offsetTop - stage.offsetTop + spot.offsetHeight / 2 : b.top + b.height / 2 - r.top;
        cx = (sx - w / 2) * u;
        cy = -(sy - h / 2) * u;
        hw = ((same ? spot.offsetWidth : b.width) / 2) * u;
        hh = ((same ? spot.offsetHeight : b.height) / 2) * u;
      }
      /* the free width beside the phone, on its narrower side; the objects are sized to it and orbit through its middle */
      const room = Math.max(0.5, Math.min(cx + visW / 2, visW / 2 - cx) - hw);
      hs = Math.max(0.4, Math.min(0.9, room / 2.2));
      rx = hw + room * 0.46;
      rz = Math.min(1.6, rx * 0.5);
      world.position.set(cx, cy, 0);
      world.scale.setScalar(1);
      return;
    }
    const narrow = camera.aspect < 0.9;
    scale = narrow ? Math.max(0.62, Math.min(0.85, visW / 7.5)) : Math.min(1.05, Math.max(0.78, visH / 7.6));
    rx = Math.min(5.6, Math.max(2.2, visW * (narrow ? 0.36 : 0.33)));
    rz = narrow ? 1.4 : 1.9;
    /* centre the scene on the empty band between the headline and the lede */
    let cy = 0.5, band = visH * 0.4;
    if (spot) {
      const s = spot.getBoundingClientRect();
      cy = (s.top + s.height / 2 - r.top) / h;
      band = (s.height / h) * visH;
    }
    world.position.y = (0.5 - cy) * visH * 0.92;
    world.scale.setScalar(scale);
    /* the centrepiece fills the band between the headline and the lede, and no more */
    fit = Math.min(1.1, Math.max(0.5, (band * 0.9) / (centreH * scale)));
    centre.scale.setScalar(fit);
    /* the ring keeps clear of the text column where it crosses it: half the band, in world units */
    flat = Math.max(0.2, (band * 0.5) / scale - 0.45);
  }

  /* play: drag across the hero to spin the ring, scrolling swirls it, and the scene leans toward a fine pointer */
  let spinA = 0, spinV = 0, tiltX = 0, tiltY = 0, aimX = 0, aimY = 0;
  function pose(t) {
    world.rotation.set(tiltX, tiltY, 0);
    centre.rotation.set(0.05 * Math.sin((t * Math.PI * 2) / 9), -0.35 + 0.5 * Math.sin((t * Math.PI * 2) / 16) + spinA * 0.5, preset.tilt + 0.05 * Math.sin((t * Math.PI * 2) / 11));
    centre.position.y = 0.1 * Math.sin((t * Math.PI * 2) / 7);
    const sw = (o) => o.userData.hand && (o.userData.hand.rotation.z = -((t % 60) / 60) * Math.PI * 2);
    if (halo) {
      for (const it of ring) {
        const a = it.phase + (t * Math.PI * 2) / 48 + spinA;
        const x = Math.cos(a) * rx;
        const z = Math.sin(a) * rz;
        /* heights spread over the phone's height; crossing the middle, the phone hides them */
        const y = (it.lift / 1.65) * hh * 0.78 + it.bob * hs * Math.sin((t * Math.PI * 2) / it.bobT + it.bobP);
        it.obj.position.set(x, y, z);
        it.obj.rotation.set(it.rot0.x + it.spin.x * t, it.rot0.y + it.spin.y * t, it.rot0.z + it.spin.z * t);
        const depth = 0.84 + 0.16 * ((z / rz) + 1) / 2;
        it.obj.scale.setScalar(it.size * hs * 1.2 * depth);
        sw(it.obj);
      }
      return;
    }
    sw(piece);
    for (const it of ring) {
      const a = it.phase + (t * Math.PI * 2) / 56 + spinA;
      const x = Math.cos(a) * rx / scale;
      const z = Math.sin(a) * rz;
      /* out at the sides the objects rise and fall freely; crossing the middle they stay in the band */
      const side = Math.cos(a) ** 2;
      const free = it.lift * 1.05 + Math.sin(a) * 0.35 + it.bob * Math.sin((t * Math.PI * 2) / it.bobT + it.bobP);
      const y = side * free + (1 - side) * Math.max(-flat, Math.min(flat, free * 0.4));
      it.obj.position.set(x, y, z);
      it.obj.rotation.set(it.rot0.x + it.spin.x * t, it.rot0.y + it.spin.y * t, it.rot0.z + it.spin.z * t);
      const depth = 0.85 + 0.15 * ((z / rz) + 1) / 2;
      it.obj.scale.setScalar(it.size * depth);
      sw(it.obj);
    }
  }

  let t = 0, last = 0, raf = 0, visible = false, live = false;
  const motion = window.testriqMotion || { paused: false, on() {} };
  const running = () => visible && !motion.paused && !reduced && !document.hidden;
  function draw() { pose(t); renderer.render(scene, camera); if (!live) { live = true; stage.classList.add('is-live'); } }
  function frame(now) {
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now; t += dt;
    spinA += spinV * dt;
    spinV *= Math.pow(0.12, dt);
    const k = Math.min(1, dt * 3.5);
    tiltX += (aimX - tiltX) * k; tiltY += (aimY - tiltY) * k;
    draw();
    raf = running() ? requestAnimationFrame(frame) : 0;
  }
  function sync() {
    if (running() && !raf) { last = 0; raf = requestAnimationFrame(frame); }
  }
  const hero = stage.closest('[data-hero]');
  if (hero && !reduced) {
    hero.classList.add('is-spinnable');
    let down = null, lastX = 0, lastT = 0;
    hero.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target.closest('a, button, input, select, textarea')) return;
      /* beside the phone, the drag belongs to the picture; the text keeps its own selection */
      if (halo && !e.target.closest('.hero-visual')) return;
      down = e.pointerId; lastX = e.clientX; lastT = performance.now();
      hero.classList.add('is-grabbing');
    });
    hero.addEventListener('pointermove', (e) => {
      const r = hero.getBoundingClientRect();
      if (e.pointerType === 'mouse') {
        aimY = ((e.clientX - r.left) / r.width - 0.5) * 0.35;
        aimX = ((e.clientY - r.top) / r.height - 0.5) * 0.16;
      }
      if (down !== e.pointerId) return;
      const now = performance.now(), dx = e.clientX - lastX, dts = Math.max(0.008, (now - lastT) / 1000);
      spinA += (dx / r.width) * 3.2;
      spinV = Math.max(-9, Math.min(9, ((dx / r.width) * 3.2) / dts));
      lastX = e.clientX; lastT = now;
      sync();
    });
    const up = (e) => { if (down === e.pointerId) { down = null; hero.classList.remove('is-grabbing'); } };
    hero.addEventListener('pointerup', up);
    hero.addEventListener('pointercancel', up);
    hero.addEventListener('pointerleave', (e) => { up(e); if (e.pointerType === 'mouse') { aimX = 0; aimY = 0; } });
    let sy = scrollY;
    addEventListener('scroll', () => {
      const dy = scrollY - sy; sy = scrollY;
      if (!visible) return;
      spinV = Math.max(-6, Math.min(6, spinV + dy * 0.012));
      sync();
    }, { passive: true });
  }
  layout(); draw();
  new ResizeObserver(() => { layout(); draw(); }).observe(stage);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); }).observe(stage);
  document.addEventListener('visibilitychange', sync);
  motion.on(sync);

  if (/poster/.test(location.search)) window.__stageSnap = () => { draw(); return canvas.toDataURL('image/webp', 0.86); };
}

document.querySelectorAll('[data-stage]').forEach((el) => { start(el); });
