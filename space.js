/* The "after world": a night launch site where the girl meets the NPC, they board a spaceship, fly to the Moon and
   sit together looking at Earth. Plain WebGL like the street world; both characters are replaceable .glb files. */
(function () {
  'use strict';
  const { M4, MeshBuilder, rng, program, clamp } = window.GL3D, G = window.WorldGL;
  const TAU = Math.PI * 2, $ = s => document.querySelector(s), lerp = (a, b, k) => a + (b - a) * k, ease = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
  const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
  const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const v3mix = (a, b, k) => a.map((x, i) => lerp(x, b[i], k));
  const CH = '#s-space';

  /* ---------- looks ---------- */
  const LOOK = {
    pad:   { top: [0.012, 0.02, 0.07], hor: [0.09, 0.07, 0.24], fog: [0.045, 0.05, 0.13], fogN: 45, fogF: 230, sun: [-0.4, 0.5, 0.62], sunCol: [0.32, 0.40, 0.68], sky: [0.16, 0.19, 0.36], gnd: [0.08, 0.08, 0.13], shadow: 0.30, all: 0 },
    space: { top: [0, 0, 0.004], hor: [0, 0, 0.004], fog: [0, 0, 0.004], fogN: 900, fogF: 1500, sun: [0.7, 0.28, 0.5], sunCol: [1.0, 0.96, 0.88], sky: [0.14, 0.15, 0.24], gnd: [0.06, 0.06, 0.1], shadow: 0, all: 1 },
    moon:  { top: [0, 0, 0.004], hor: [0.02, 0.02, 0.035], fog: [0.005, 0.005, 0.012], fogN: 700, fogF: 1300, sun: [0.72, 0.30, 0.50], sunCol: [1.05, 1.0, 0.92], sky: [0.14, 0.15, 0.22], gnd: [0.11, 0.11, 0.13], shadow: 0.55, all: 0 }
  };
  const mixLook = (a, b, k) => ({ top: v3mix(a.top, b.top, k), hor: v3mix(a.hor, b.hor, k), fog: v3mix(a.fog, b.fog, k), fogN: lerp(a.fogN, b.fogN, k), fogF: lerp(a.fogF, b.fogF, k), sun: v3mix(a.sun, b.sun, k), sunCol: v3mix(a.sunCol, b.sunCol, k), sky: v3mix(a.sky, b.sky, k), gnd: v3mix(a.gnd, b.gnd, k), shadow: lerp(a.shadow, b.shadow, k), all: k > 0.5 ? b.all : a.all });

  const S = { ready: false, running: false, paused: false, phase: 'walk', t: 0, scene: 'pad', alt: 0, keys: {}, stick: { x: 0, y: 0, id: null }, drag: null, parts: [], shake: 0,
    cam: { yaw: 0, pitch: 0.3, dist: 5.2, x: 0, y: 1.5, z: 0 }, eye: [0, 3, 10], tgt: [0, 1.5, 0], ship: { y: 0, door: false, thrust: 0 }, scale: 1, ftAvg: 16, ftN: 0, fade: 0,
    adapt: !/[?&]wfix\b/.test(location.search) };
  let raf = 0, last = 0, onExit = null, bound = false;

  /* ---------- high-res sprites for the sky (512x512 Earth & Moon) ---------- */
  function earthCanvas() {
    const c = G.mkCanvas(512, 512), g = c.getContext('2d'); g.translate(256, 256);
    // Atmospheric blue halo
    let r = g.createRadialGradient(0, 0, 188, 0, 0, 256); r.addColorStop(0, 'rgba(95,165,255,0)'); r.addColorStop(0.76, 'rgba(95,168,255,.52)'); r.addColorStop(1, 'rgba(95,168,255,0)'); g.fillStyle = r; g.fillRect(-256, -256, 512, 512);
    g.save(); g.beginPath(); g.arc(0, 0, 200, 0, TAU); g.clip();
    const o = g.createRadialGradient(-72, -64, 18, 0, 0, 212); o.addColorStop(0, '#62baff'); o.addColorStop(0.55, '#195fc4'); o.addColorStop(1, '#072264'); g.fillStyle = o; g.fillRect(-200, -200, 400, 400);
    let s = 3; const rn = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    // Continents & desert / forest biomes
    [['#2f8a4c', 22], ['#6ea044', 14], ['#b99b5d', 10], ['#eef4fa', 6]].forEach(([col, n]) => {
      g.fillStyle = col;
      for (let i = 0; i < n; i++) {
        g.beginPath();
        const cx = col === '#eef4fa' ? (rn() - 0.5) * 140 : (rn() - 0.5) * 300;
        const cy = col === '#eef4fa' ? (i % 2 === 0 ? -175 : 175) + (rn() - 0.5) * 24 : (rn() - 0.5) * 280;
        g.ellipse(cx, cy, 24 + rn() * 52, 14 + rn() * 34, rn() * 3, 0, TAU);
        g.fill();
      }
    });
    // Swirling wispy clouds
    g.strokeStyle = 'rgba(255,255,255,.52)'; g.lineWidth = 8; g.lineCap = 'round';
    for (let i = 0; i < 42; i++) { g.beginPath(); const a = rn() * TAU, rr = 30 + rn() * 155; g.arc(0, 0, rr, a, a + 0.35 + rn() * 0.7); g.stroke(); }
    // Limb Fresnel glow inside globe
    const limb = g.createRadialGradient(0, 0, 140, 0, 0, 200); limb.addColorStop(0, 'rgba(130,200,255,0)'); limb.addColorStop(1, 'rgba(140,210,255,.55)'); g.fillStyle = limb; g.fillRect(-200, -200, 400, 400);
    // Night terminator shadow
    const t = g.createLinearGradient(-200, -35, 195, 35); t.addColorStop(0, 'rgba(0,0,14,.86)'); t.addColorStop(0.54, 'rgba(0,0,14,0)'); g.fillStyle = t; g.fillRect(-200, -200, 400, 400);
    g.restore(); return c;
  }
  function moonCanvas() {
    const c = G.mkCanvas(512, 512), g = c.getContext('2d'); g.translate(256, 256);
    let r = g.createRadialGradient(0, 0, 184, 0, 0, 256); r.addColorStop(0, 'rgba(210,220,255,.0)'); r.addColorStop(0.8, 'rgba(210,220,255,.28)'); r.addColorStop(1, 'rgba(210,220,255,0)'); g.fillStyle = r; g.fillRect(-256, -256, 512, 512);
    g.save(); g.beginPath(); g.arc(0, 0, 200, 0, TAU); g.clip();
    const o = g.createRadialGradient(-60, -56, 24, 0, 0, 208); o.addColorStop(0, '#f4f3ef'); o.addColorStop(1, '#9b9ea8'); g.fillStyle = o; g.fillRect(-200, -200, 400, 400);
    let s = 11; const rn = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    g.fillStyle = 'rgba(84,86,98,.40)'; for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse((rn() - 0.5) * 200, (rn() - 0.5) * 200, 44 + rn() * 52, 32 + rn() * 40, rn() * 3, 0, TAU); g.fill(); }
    for (let i = 0; i < 54; i++) { const x = (rn() - 0.5) * 370, y = (rn() - 0.5) * 370, rr = 5 + rn() * 22, gr = g.createRadialGradient(x - rr * 0.3, y - rr * 0.3, 0, x, y, rr); gr.addColorStop(0, 'rgba(72,74,84,.54)'); gr.addColorStop(0.85, 'rgba(130,132,142,.24)'); gr.addColorStop(1, 'rgba(255,255,255,.22)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, rr, 0, TAU); g.fill(); }
    g.restore(); return c;
  }

  /* ---------- meshes ---------- */
  function buildShip() {
    const b = new MeshBuilder(), white = [0.93, 0.94, 0.98], rose = [0.90, 0.26, 0.45], navy = [0.14, 0.18, 0.34], steel = [0.62, 0.65, 0.73], dark = [0.10, 0.10, 0.13];
    for (let i = 0; i < 3; i++) {
      b.push(); b.RY(Math.PI / 2 + i * TAU / 3);
      b.tube([1.2, 1.2, 0], [2.9, 0, 0], 0.11, 0.15, 5, steel, { cast: true });
      b.push(); b.T(2.35, 1.55, 0); b.RZ(-0.6); b.box(0, 0, 0, 0.12, 2.7, 1.5, rose, { cast: true }); b.pop();
      b.base(3.0, 0, 0, 0.55, 0.08, 0.55, steel); b.pop();
    }
    b.cyl(0, 0.15, 0, 1.0, 0.62, 0.8, 12, dark, { cast: true });
    b.cyl(0, 0.9, 0, 1.55, 1.55, 6.0, 20, white, { cast: true });
    b.cyl(0, 2.2, 0, 1.585, 1.585, 0.55, 20, rose); b.cyl(0, 4.7, 0, 1.585, 1.585, 0.3, 20, navy);
    b.cyl(0, 6.9, 0, 1.55, 0.22, 3.6, 20, rose, { cast: true }); b.blob(0, 10.55, 0, 0.2, 0.2, 0.2, white, { seg: 6, rings: 3, jit: 0 });
    [-0.78, 0, 0.78].forEach(x => { const zz = Math.sqrt(Math.max(0.2, 1.55 * 1.55 - x * x)); b.box(x, 5.5, zz, 0.6, 0.6, 0.16, navy); b.box(x, 5.5, zz + 0.05, 0.44, 0.44, 0.1, [0.68, 0.86, 1.0], { em: 1 }); });
    b.box(0, 2.0, 1.53, 1.5, 2.35, 0.14, steel); b.box(0, 2.0, 1.46, 1.12, 2.0, 0.2, [1.0, 0.82, 0.5], { em: 0.85 });
    b.push(); b.T(0, 0.5, 3.15); b.RX(0.327); b.box(0, 0, 0, 1.6, 0.1, 3.2, steel, { cast: true }); b.box(-0.8, 0.28, 0, 0.05, 0.5, 3.2, steel); b.box(0.8, 0.28, 0, 0.05, 0.5, 3.2, steel); b.pop();
    const door = new MeshBuilder(); door.box(0, 2.0, 1.58, 1.14, 2.04, 0.1, white); door.box(0.35, 2.0, 1.65, 0.1, 0.5, 0.06, steel);
    return { body: b, door };
  }
  function buildPad() {
    const R = rng(77), b = new MeshBuilder(), circles = [], boxes = [], lamps = [];
    b.pos.grow(1 << 18);
    b.quad([-300, 0, -300], [300, 0, -300], [300, 0, 300], [-300, 0, 300], [0.10, 0.17, 0.12], 0, [0, -1, 0], false);
    for (let i = 0; i < 140; i++) { const x = R.range(-80, 80), z = R.range(-70, 80), s = R.range(3, 12); b.push(); b.T(x, 0.01, z); b.RY(R() * 6); b.quad([-s / 2, 0, -s / 2], [s / 2, 0, -s / 2], [s / 2, 0, s / 2], [-s / 2, 0, s / 2], R.pick([[0.12, 0.2, 0.13], [0.09, 0.15, 0.1], [0.14, 0.2, 0.12]]), 0, [0, -1, 0], false); b.pop(); }
    b.base(0, 0, 40, 7, 0.04, 100, [0.17, 0.17, 0.2]);                                                   // access road
    for (let z = 85; z > 8; z -= 5) b.base(0, 0.05, z, 0.18, 0.02, 2.4, [0.8, 0.8, 0.75]);
    b.cyl(0, 0, 0, 11, 11, 0.06, 36, [0.30, 0.30, 0.34]); b.cyl(0, 0.06, 0, 9.5, 9.5, 0.02, 36, [0.34, 0.34, 0.38]); b.cyl(0, 0.07, 0, 6.2, 6.2, 0.02, 36, [0.9, 0.3, 0.5], { em: 0.35 }); b.cyl(0, 0.08, 0, 5.8, 5.8, 0.02, 36, [0.34, 0.34, 0.38]);
    // lamp poles around the pad and along the road
    const lamp = (x, z, h) => { b.tube([x, 0, z], [x, h, z], 0.1, 0.07, 6, [0.25, 0.27, 0.3], { cast: true }); b.box(x, h + 0.1, z, 0.7, 0.16, 0.7, [0.2, 0.2, 0.24]); b.box(x, h - 0.02, z, 0.5, 0.06, 0.5, [1, 0.92, 0.75], { em: 1 }); lamps.push({ x, y: h - 0.1, z }); circles.push({ x, z, r: 0.3 }); };
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + 0.2; lamp(Math.cos(a) * 13, Math.sin(a) * 13 - 1, 6.5); }
    for (let z = 30; z <= 78; z += 16) { lamp(-4.6, z, 5.5); lamp(4.6, z + 8, 5.5); }
    // gantry tower
    const gx = -7.5, gz = -2;
    [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]].forEach(([dx, dz]) => b.tube([gx + dx, 0, gz + dz], [gx + dx, 13, gz + dz], 0.1, 0.1, 4, [0.8, 0.28, 0.3], { cast: true }));
    for (let y = 1.5; y <= 13; y += 1.9) { b.tube([gx - 0.9, y, gz - 0.9], [gx + 0.9, y, gz - 0.9], 0.05, 0.05, 4, [0.8, 0.28, 0.3], { cast: true }); b.tube([gx - 0.9, y, gz + 0.9], [gx + 0.9, y, gz + 0.9], 0.05, 0.05, 4, [0.8, 0.28, 0.3], { cast: true }); b.tube([gx - 0.9, y, gz - 0.9], [gx - 0.9, y, gz + 0.9], 0.05, 0.05, 4, [0.8, 0.28, 0.3]); b.tube([gx + 0.9, y, gz - 0.9], [gx + 0.9, y, gz + 0.9], 0.05, 0.05, 4, [0.8, 0.28, 0.3]); b.tube([gx - 0.9, y - 1.9, gz + 0.9], [gx + 0.9, y, gz + 0.9], 0.04, 0.04, 4, [0.8, 0.28, 0.3]); }
    b.tube([gx + 0.9, 9.5, gz], [-1.9, 9.5, 0], 0.09, 0.09, 4, steel3(), { cast: true });
    b.box(gx + 0.0, 13.2, gz, 0.2, 0.2, 0.2, [1, 0.2, 0.25], { em: 1 }); lamps.push({ x: gx, y: 13.2, z: gz, red: true });
    circles.push({ x: gx, z: gz, r: 1.5 });
    // control hut
    b.base(15, 0, 8, 5.5, 3, 4, [0.78, 0.8, 0.84], { cast: true }); b.base(15, 3, 8, 6.2, 0.25, 4.7, [0.3, 0.3, 0.35], { cast: true });
    [-1.7, 0, 1.7].forEach(x => b.box(15 + x, 1.6, 6, 1.0, 0.9, 0.08, [1, 0.85, 0.55], { em: 0.95 })); boxes.push({ x0: 12.2, z0: 5.8, x1: 17.8, z1: 10.2 });
    // trees and hills
    for (let i = 0; i < 46; i++) { const x = R.range(-90, 90), z = R.range(-80, 40); if (Math.abs(x) < 16 && z > -12) continue; const h = R.range(5, 12); b.cyl(x, 0, z, 0.25, 0.18, h * 0.35, 5, [0.25, 0.18, 0.14]); b.cone(x, h * 0.25, z, h * 0.28, h * 0.8, 6, [0.06, 0.15, 0.10], { cast: true }); circles.push({ x, z, r: 0.5 }); }
    for (let i = 0; i < 14; i++) { const x = -150 + i * 24 + R.range(-6, 6), z = -150 - R.range(0, 40); b.blob(x, -2, z, R.range(40, 70), R.range(18, 34), R.range(30, 50), [0.04, 0.07, 0.10], { rnd: R, seg: 8, rings: 3, jit: 0.2 }); }
    circles.push({ x: 0, z: 0, r: 3.5 });
    return { b, circles, boxes, lamps, bounds: { x0: -40, x1: 40, z0: -30, z1: 85 } };
    function steel3() { return [0.62, 0.65, 0.73]; }
  }
  function buildMoon() {
    const R = rng(404), b = new MeshBuilder(); b.pos.grow(1 << 19);
    const craters = []; for (let i = 0; i < 46; i++) { const a = R() * TAU, d = R.range(34, 190); craters.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, r: R.range(8, 44), dep: R.range(0.25, 0.5) }); }
    const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
    const vnoise = (x, z) => { const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf); return lerp(lerp(hash(xi, zi), hash(xi + 1, zi), u), lerp(hash(xi, zi + 1), hash(xi + 1, zi + 1), u), v); };
    const height = (x, z) => {
      const d = Math.hypot(x, z), flat = ease((d - 26) / 40);
      let h = (vnoise(x * 0.03, z * 0.03) - 0.5) * 9 + (vnoise(x * 0.11, z * 0.11) - 0.5) * 1.6 + (vnoise(x * 0.35, z * 0.35) - 0.5) * 0.25;
      craters.forEach(c => { const q = Math.hypot(x - c.x, z - c.z) / c.r; if (q < 1.3) h += q < 1 ? -c.dep * c.r * 0.5 * (1 - q * q) + 0.0 : 0.18 * c.r * 0.1 * (1.3 - q) / 0.3; h += (Math.abs(q - 1) < 0.18 ? 0.08 * c.r * (1 - Math.abs(q - 1) / 0.18) : 0); });
      const far = ease((d - 150) / 120) * 38 * (0.5 + vnoise(x * 0.02, z * 0.02));
      return h * flat + far;
    };
    const N = 110, cell = 3.6, half = N * cell / 2, hh = [], col = (x, z, y) => { const s = 0.50 + 0.22 * vnoise(x * 0.07, z * 0.07) + 0.08 * (hash(Math.floor(x / 3.6), Math.floor(z / 3.6)) - 0.5) - 0.03 * clamp(-y, 0, 6); return [s, s * 0.99, s * 0.97]; };
    for (let i = 0; i <= N; i++) { hh[i] = []; for (let j = 0; j <= N; j++) hh[i][j] = height(-half + i * cell, -half + j * cell); }
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const x0 = -half + i * cell, z0 = -half + j * cell, p = [[x0, hh[i][j], z0], [x0 + cell, hh[i + 1][j], z0], [x0 + cell, hh[i + 1][j + 1], z0 + cell], [x0, hh[i][j + 1], z0 + cell]];
      const c = col(x0, z0, p[0][1]); b.tri(p[0], p[3], p[1], c, 0, [x0, -50, z0], false); b.tri(p[1], p[3], p[2], c.map(v => v * 0.96), 0, [x0, -50, z0], false);
    }
    // boulders and the bench slab (Earth-gazing seat)
    for (let i = 0; i < 60; i++) { const a = R() * TAU, d = R.range(10, 150), x = Math.cos(a) * d, z = Math.sin(a) * d, s = R.range(0.3, 1.8) * (d > 30 ? 1.4 : 0.7); if (Math.hypot(x - 6, z + 4.7) < 6) continue; b.blob(x, height(x, z) + s * 0.25, z, s, s * 0.6, s * 0.9, [0.40, 0.40, 0.42], { rnd: R, seg: 6, rings: 3, jit: 0.25, cast: d < 30 }); }
    b.box(6, 0.23, -4.7, 2.7, 0.46, 0.85, [0.55, 0.55, 0.58], { cast: true }); b.blob(6, 0.3, -4.7, 1.5, 0.3, 0.55, [0.5, 0.5, 0.53], { rnd: R, seg: 8, rings: 3, jit: 0.08 });
    return { b };
  }

  /* ---------- gl setup ---------- */
  const tick = () => new Promise(r => setTimeout(r, 16));
  async function setup(setText) {
    const canvas = $('#space-canvas'), gl = canvas.getContext('webgl', { antialias: true, stencil: true, alpha: false }) || canvas.getContext('experimental-webgl', { antialias: true, stencil: true, alpha: false });
    if (!gl) throw new Error('no webgl'); S.gl = gl; S.canvas = canvas;
    S.P = { lit: program(gl, G.VS.LIT_VS, G.FS.LIT_FS), sh: program(gl, G.VS.SH_VS, G.FS.SH_FS), spr: program(gl, G.VS.SPR_VS, G.FS.SPR_FS), sky: program(gl, G.VS.SKY_VS, G.FS.SKY_FS) };
    const sv = [], R = 12, SG = 20; for (let i = 0; i < R; i++) for (let j = 0; j < SG; j++) { const p = (a, bb) => { const ph = a / R * Math.PI, th = bb / SG * TAU; return [Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)]; }; const a = p(i, j), b = p(i + 1, j), c = p(i + 1, j + 1), d = p(i, j + 1);[a, b, c, a, c, d].forEach(v => sv.push(v[0], v[1], v[2])); }
    S.skyBuf = G.bufOf(gl, new Float32Array(sv)); S.skyN = sv.length / 3;
    S.quadBuf = G.bufOf(gl, new Float32Array([-1, -1, 0, 1, 1, -1, 1, 1, -1, 1, 0, 0, 1, 1, 1, 0]));
    S.tx = { glow: G.canvasTex(gl, G.glowCanvas()), heart: G.canvasTex(gl, G.heartCanvas()), earth: G.canvasTex(gl, earthCanvas()), moon: G.canvasTex(gl, moonCanvas()) };
    for (const k of ['earth', 'moon']) { const im = new Image(); im.onload = () => { S.tx[k] = G.canvasTex(gl, im); }; im.src = 'assets/space/' + k + '.png'; }
    setText('Building the launch site…'); await tick();
    const pad = buildPad(); S.pad = pad; S.padChunks = G.uploadChunks(gl, pad.b.chunks()); S.padCas = casChunks(gl, pad.b);
    setText('Building the Moon…'); await tick();
    const moon = buildMoon(); S.moonChunks = G.uploadChunks(gl, moon.b.chunks()); S.moonCas = casChunks(gl, moon.b);
    const ship = await window.loadShip('assets/avatar/rocket.glb').catch(e => { console.warn(e); return buildShip(); }); S.shipChunks = G.uploadChunks(gl, ship.body.chunks()); S.shipCas = casChunks(gl, ship.body); S.doorChunks = G.uploadChunks(gl, ship.door.chunks());
    setText('Meeting the crew…'); await tick();
    const wc = S.C.world || {}, sc = S.C.space || {}, ga = wc.avatar || {}, na = sc.npc || {};
    const girl = await window.Avatar.load(ga.file || 'assets/avatar/girl.glb', gl, { tints: ga.tints, height: ga.height });
    let npc; try { npc = await window.Avatar.load(na.file || 'assets/avatar/npc.glb', gl, { tints: na.tints, height: na.height || 1.79 }); } catch (e) { console.warn('[space] npc file not loaded, using a second copy of the girl', e); npc = await window.Avatar.load(ga.file || 'assets/avatar/girl.glb', gl, { tints: { hair: [0.1, 0.07, 0.05], top: [0.16, 0.2, 0.36] }, height: 1.75 }); }
    const mk = a => ({ a, x: 0, y: 0, z: 0, th: 0, speed: 0, vx: 0, vz: 0, hide: false });
    S.girl = mk(girl); S.npc = mk(npc);
    S.sunV = [0, 1, 0];
  }
  function casChunks(gl, b) { const cas = b.cas.view(), per = 300000, out = []; for (let s = 0; s < cas.length; s += per) { const sl = cas.subarray(s, Math.min(cas.length, s + per)); out.push({ pos: G.bufOf(gl, sl), count: sl.length / 3 }); } return out; }

  /* ---------- helpers for scripted motion ---------- */
  const rampY = z => clamp((4.6 - z) / 2.95, 0, 1);
  function walkTo(o, tx, tz, spd, dt, rampy) {
    const dx = tx - o.x, dz = tz - o.z, d = Math.hypot(dx, dz);
    if (d < 0.12) { o.speed += (0 - o.speed) * (1 - Math.exp(-dt * 8)); o.vx = o.vz = 0; return true; }
    const nx = dx / d, nz = dz / d; o.th += angDiff(o.th, Math.atan2(nx, -nz)) * (1 - Math.exp(-dt * 9)); o.speed += (spd - o.speed) * (1 - Math.exp(-dt * 6));
    const st = Math.min(d, o.speed * dt); o.x += nx * st; o.z += nz * st; o.vx = nx * o.speed; o.vz = nz * o.speed; if (rampy) o.y = rampY(o.z); return false;
  }
  function faceTo(o, tx, tz, dt) { o.th += angDiff(o.th, Math.atan2(tx - o.x, -(tz - o.z))) * (1 - Math.exp(-dt * 8)); }
  function idleOf(o, dt) { o.speed += (0 - o.speed) * (1 - Math.exp(-dt * 8)); o.vx = o.vz = 0; }
  function caption(t, ms) { const el = $('#sp-caption'); if (!t) { el.classList.remove('show'); return; } el.textContent = t; el.classList.add('show'); clearTimeout(caption.t); if (ms) caption.t = setTimeout(() => el.classList.remove('show'), ms); }
  const fade = on => { $('#sp-fade').classList.toggle('on', !!on); };
  function emit(type, x, y, z, vx, vy, vz, life, size, grow) { if (S.parts.length < 700) S.parts.push({ type, x, y, z, vx, vy, vz, life, max: life, size, grow: grow || 0 }); }

  /* ---------- the story ---------- */
  function resetStory() {
    const g = S.girl, n = S.npc;
    S.phase = 'walk'; S.t = 0; S.scene = 'pad'; S.alt = 0; S.ship = { y: 0, door: false, thrust: 0 }; S.parts = []; S.shake = 0; S.paused = false; S.hold = {};
    g.x = -1.2; g.z = 46; g.y = 0; g.th = 0; g.speed = 0; g.hide = false; g.a.setPose(null);
    n.x = 3.1; n.z = 6.4; n.y = 0; n.th = Math.PI; n.speed = 0; n.hide = false; n.a.setPose(null);
    S.cam.yaw = 0; S.cam.pitch = 0.3; S.cam.dist = 5.4; S.cam.x = g.x; S.cam.y = 1.5; S.cam.z = g.z;
    S.eye = [g.x, 3, g.z + 6]; S.tgt = [g.x, 1.5, g.z];
    $('#sp-btns').classList.remove('show'); $('#sp-love').classList.remove('show'); $('#sp-count').textContent = ''; caption(null); fade(false);
    $('#sp-hint').textContent = (S.C.space && S.C.space.hintWalk) || 'Walk to the spaceship'; $('#sp-stick').hidden = false; $('#sp-skip').hidden = false;
  }
  const go = ph => { S.phase = ph; S.t = 0; };

  function updateStory(dt) {
    const g = S.girl, n = S.npc, sh = S.ship; S.t += dt;
    switch (S.phase) {
      case 'walk': {
        const a = g, k = S.keys, cam = S.cam;
        let jx = S.stick.x + ((k.d || k.arrowright) ? 1 : 0) - ((k.a || k.arrowleft) ? 1 : 0), jy = S.stick.y + ((k.w || k.arrowup) ? 1 : 0) - ((k.s || k.arrowdown) ? 1 : 0);
        const mag = Math.hypot(jx, jy); if (mag > 1) { jx /= mag; jy /= mag; } let m = Math.min(1, mag); if (m > 0.06 && !S.stick.x && !S.stick.y) m = k.shift ? 1 : 0.5;
        if (m > 0.06) {
          const fx = Math.sin(cam.yaw), fz = -Math.cos(cam.yaw), rx = Math.cos(cam.yaw), rz = Math.sin(cam.yaw); let dx = fx * jy + rx * jx, dz = fz * jy + rz * jx; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
          const target = m < 0.55 ? lerp(0.2, 1.7, m / 0.55) : lerp(1.7, 3.9, (m - 0.55) / 0.45);
          a.th += angDiff(a.th, Math.atan2(dx, -dz)) * (1 - Math.exp(-dt * 9)); a.speed += (target - a.speed) * (1 - Math.exp(-dt * 7));
          const np = { x: a.x + dx * a.speed * dt, z: a.z + dz * a.speed * dt }; resolve(np); a.x = np.x; a.z = np.z; a.vx = dx * a.speed; a.vz = dz * a.speed;
        } else idleOf(a, dt);
        const d = Math.hypot(g.x - n.x, g.z - n.z);
        n.a.setPose(d < 22 ? 'wave' : null); if (d < 22) faceTo(n, g.x, g.z, dt);
        if (d < 3.6) { go('meet'); S.meet = { gx: n.x + (g.x - n.x) / d * 1.7, gz: n.z + (g.z - n.z) / d * 1.7 }; $('#sp-hint').textContent = ''; $('#sp-stick').hidden = true; S.stick.x = S.stick.y = 0; S.emit = true; }
        S.cam.x += (g.x - S.cam.x) * (1 - Math.exp(-dt * 9)); S.cam.y += (1.5 - S.cam.y) * (1 - Math.exp(-dt * 9)); S.cam.z += (g.z - S.cam.z) * (1 - Math.exp(-dt * 9));
        break;
      }
      case 'meet': {
        walkTo(g, S.meet.gx, S.meet.gz, 1.5, dt); if (S.t > 0.3) { n.a.setPose(S.t > 2.2 ? null : 'wave'); }
        faceTo(n, g.x, g.z, dt); if (Math.hypot(g.x - S.meet.gx, g.z - S.meet.gz) < 0.2) { faceTo(g, n.x, n.z, dt); idleOf(g, dt); }
        idleOf(n, dt);
        if (S.t > 0.9 && !S.hold.said) { S.hold.said = 1; caption((S.C.space && S.C.space.meetLine) || 'You made it! Ready for the Moon?', 3600); for (let i = 0; i < 14; i++) emit('heart', (g.x + n.x) / 2 + (Math.random() - 0.5) * 0.6, 1.9, (g.z + n.z) / 2, (Math.random() - 0.5) * 0.8, 0.8 + Math.random(), (Math.random() - 0.5) * 0.8, 2.2, 0.28); }
        S.eye = [(g.x + n.x) / 2 + 3.6, 1.7, (g.z + n.z) / 2 + 1.6]; S.tgt = [(g.x + n.x) / 2, 1.35, (g.z + n.z) / 2];
        if (S.t > 4.4) { go('board'); S.hold = {}; caption(null); }
        break;
      }
      case 'board': {
        const h = S.hold; h.st = h.st || 0;
        const ax = h.st === 0 ? -0.45 : -0.3, bx = h.st === 0 ? 0.45 : 0.3, z = h.st === 0 ? 5.6 : 1.4;
        const d1 = walkTo(g, ax, z, 1.7, dt, h.st > 0 || g.z < 4.6), d2 = walkTo(n, bx, z, 1.7, dt, h.st > 0 || n.z < 4.6);
        if (h.st === 0 && d1 && d2) h.st = 1; else if (h.st === 1 && g.z < 1.75 && n.z < 1.75) { g.hide = n.hide = true; go('door'); }
        S.eye = [lerp(7, 5, ease(S.t / 6)), 2.2, 11]; S.tgt = [0, 1.6, 2.5];
        break;
      }
      case 'door': sh.door = true; idleOf(g, dt); idleOf(n, dt); S.eye = [6, 3, 12]; S.tgt = [0, 3.5, 0]; if (S.t > 1.0) { go('countdown'); } break;
      case 'countdown': {
        const k = Math.floor(S.t); sh.thrust = clamp(S.t / 5, 0, 0.5); S.shake = 0.004 + S.t * 0.01;
        const txt = k < 3 ? String(3 - k) : (S.t < 4 ? '0' : ''); if ($('#sp-count').textContent !== txt) { $('#sp-count').textContent = txt; const c = $('#sp-count'); c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); }
        if (S.t > 1.5) { emit('smoke', (Math.random() - 0.5) * 3, 0.4, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, 0.4, (Math.random() - 0.5) * 3, 2.2, 1.2, 2.2); }
        S.eye = [10, 3, 16]; S.tgt = [0, 3.5, 0];
        if (S.t > 4.0) { go('liftoff'); $('#sp-count').textContent = ''; }
        break;
      }
      case 'liftoff': {
        const t = S.t; sh.thrust = 1; sh.y = 0.5 * 3.4 * t * t; S.shake = Math.max(0.01, 0.045 - t * 0.004); S.alt = clamp(sh.y / 120, 0, 1);
        for (let i = 0; i < 2; i++) emit('smoke', (Math.random() - 0.5) * 1.2, sh.y - 0.5, (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 2.4, -1.2 - Math.random() * 2, (Math.random() - 0.5) * 2.4, 3.0, 0.9, 2.6);
        if (sh.y < 30) for (let i = 0; i < 3; i++) { const a = Math.random() * TAU; emit('dust', Math.cos(a) * 1.5, 0.3, Math.sin(a) * 1.5, Math.cos(a) * (6 + Math.random() * 6), 0.4, Math.sin(a) * (6 + Math.random() * 6), 2.0, 1.4, 2.6); }
        const ey = clamp(4 + sh.y * 0.28, 4, 60);
        S.eye = [16 + t * 0.7, ey, 26 + t * 0.9]; S.tgt = [0, sh.y + 2, 0];
        if (S.t > 8.2) { go('cut1'); }
        break;
      }
      case 'cut1': fade(true); sh.thrust = 1; sh.y += 60 * dt * 3; S.shake = 0.01; if (S.t > 1.0) { S.scene = 'space'; S.alt = 1; sh.y = 0; go('space'); fade(false); caption((S.C.space && S.C.space.spaceLine) || 'Hold on to me…', 3200); } break;
      case 'space': {
        const t = S.t; sh.thrust = 0.8; S.shake = 0.004;
        const ang = 0.5 + t * 0.2; S.eye = [Math.sin(ang) * 26, 5 + Math.sin(t * 0.5) * 2, Math.cos(ang) * 26]; S.tgt = [0, 4.2, 0];
        S.earthSize = lerp(0.62, 0.2, ease(t / 9)); S.moonSize = lerp(0.03, 0.34, ease(t / 9));
        if (Math.random() < 0.5) emit('fire', (Math.random() - 0.5) * 0.4, 0.2, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 1, -9, (Math.random() - 0.5) * 1, 0.5, 0.9, 0);
        if (S.t > 9) go('cut2');
        break;
      }
      case 'cut2': fade(true); S.earthSize = 0.2; S.moonSize = 0.34; if (S.t > 0.9) { S.scene = 'moon'; sh.y = 90; go('landing'); fade(false); } break;
      case 'landing': {
        const t = S.t, T = 9.5, k = clamp(t / T, 0, 1); sh.y = 90 * Math.pow(1 - ease(k), 1.0) + (k >= 1 ? 0 : 0); sh.thrust = k < 1 ? 0.9 : 0; S.shake = k < 1 ? 0.004 + (sh.y < 14 ? 0.01 : 0) : 0;
        if (sh.y < 16 && k < 1) for (let i = 0; i < 3; i++) { const a = Math.random() * TAU, sp = 4 + Math.random() * 7; emit('dust', Math.cos(a) * 1.6, 0.25, Math.sin(a) * 1.6, Math.cos(a) * sp, 0.25, Math.sin(a) * sp, 2.4, 1.2, 3.2); }
        if (k < 1) emit('fire', (Math.random() - 0.5) * 0.4, sh.y + 0.2, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 1, -8, (Math.random() - 0.5) * 1, 0.45, 0.9, 0);
        S.eye = [lerp(24, 16, ease(k)), lerp(26, 4.5, ease(k)), lerp(34, 24, ease(k))]; S.tgt = [0, sh.y * 0.5 + 4, 0];
        if (t > T + 1.2) { sh.door = false; go('exit'); S.hold = {}; g.hide = n.hide = false; g.x = -0.4; g.z = 1.8; n.x = 0.4; n.z = 1.8; g.y = n.y = rampY(1.8); g.th = n.th = Math.PI; caption((S.C.space && S.C.space.landLine) || 'We made it.', 3000); }
        break;
      }
      case 'exit': {
        const h = S.hold; h.i = h.i || 0; h.j = h.j || 0;
        const GP = [[-0.45, 5.0], [6.4, 3.2], [8.7, -3.0], [8.7, -6.3], [5.3, -6.3]], NP = [[0.45, 5.0], [7.3, 3.2], [9.7, -3.0], [9.7, -7.0], [6.7, -6.3]];
        if (h.i < GP.length) { if (walkTo(g, GP[h.i][0], GP[h.i][1], 2.1, dt, h.i === 0)) h.i++; if (h.i > 0) g.y = lerp(g.y, 0, 0.2); }
        if (h.j < NP.length) { if (walkTo(n, NP[h.j][0], NP[h.j][1], 2.1, dt, h.j === 0)) h.j++; if (h.j > 0) n.y = lerp(n.y, 0, 0.2); }
        S.eye = [lerp(8, 13, ease(S.t / 10)), 2.6, lerp(12, 3, ease(S.t / 10))]; S.tgt = [(g.x + n.x) / 2, 1.3, (g.z + n.z) / 2];
        if (h.i >= GP.length && h.j >= NP.length) go('sit');
        break;
      }
      case 'sit': {
        const t = S.t; faceTo(g, g.x, g.z - 10, dt * 1.2); faceTo(n, n.x, n.z - 10, dt * 1.2); idleOf(g, dt); idleOf(n, dt);
        if (t > 0.9) { g.a.setPose('sit'); n.a.setPose('sit'); const k = ease((t - 0.9) / 1.6); g.z = lerp(-6.3, -4.7, k); n.z = lerp(-6.3, -4.7, k); g.x = lerp(5.3, 5.5, k); n.x = lerp(6.7, 6.5, k); }
        S.eye = [lerp(13, 9.4, ease(t / 4)), 2.4, lerp(3, -9.0, ease(t / 4))]; S.tgt = [6, 1.1, -5.4];
        if (t > 3.4) go('end');
        break;
      }
      case 'end': {
        const t = S.t, k = ease(t / 9);
        g.x = 5.5; n.x = 6.5; g.z = n.z = -4.7; g.th = n.th = 0; idleOf(g, dt); idleOf(n, dt);
        S.eye = [lerp(9.4, 6.0, k), lerp(2.4, 2.1, k), lerp(-9.0, -0.6, k)]; S.tgt = [6, lerp(1.1, 3.0, k), lerp(-5.4, -14, k)];
        if (t > 2.2 && !S.hold.love) { S.hold.love = 1; $('#sp-love').classList.add('show'); }
        if (t > 8 && !S.hold.btn) { S.hold.btn = 1; $('#sp-btns').classList.add('show'); }
        if (S.hold.love && Math.random() < 0.12) emit('heart', 6 + (Math.random() - 0.5) * 2.4, 1.2, -4.7, (Math.random() - 0.5) * 0.4, 0.9 + Math.random() * 0.6, 0, 3.6, 0.3);
        break;
      }
    }
    // actors and the ship's particles
    [g, n].forEach(o => o.a.update(dt, o.speed, o.vx, o.vz, o.th));
    if (sh.thrust > 0.05 && S.phase !== 'cut1' && S.phase !== 'liftoff' && S.phase !== 'landing' && S.phase !== 'space') { /* countdown rumble handled above */ }
    if (sh.thrust > 0.3 && (S.phase === 'countdown')) emit('fire', (Math.random() - 0.5) * 0.4, 0.3, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.6, -4, (Math.random() - 0.5) * 0.6, 0.3, 0.7 * sh.thrust, 0);
    if (S.phase === 'liftoff') emit('fire', (Math.random() - 0.5) * 0.4, sh.y + 0.3, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 1, -10, (Math.random() - 0.5) * 1, 0.5, 1.1, 0);
    for (let i = S.parts.length - 1; i >= 0; i--) { const p = S.parts[i]; p.life -= dt; if (p.life <= 0) { S.parts.splice(i, 1); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.type === 'dust') { p.vx *= 0.985; p.vz *= 0.985; } p.size += p.grow * dt; }
  }

  /* ---------- collisions in the walking phase ---------- */
  function resolve(p) {
    const r = 0.36, P = S.pad;
    for (let it = 0; it < 2; it++) {
      P.circles.forEach(c => { const dx = p.x - c.x, dz = p.z - c.z, m = r + c.r; if (dx * dx + dz * dz < m * m) { const d = Math.hypot(dx, dz) || 1e-4; p.x = c.x + dx / d * m; p.z = c.z + dz / d * m; } });
      P.boxes.forEach(b => { const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1), dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz); if (d < r && d > 1e-4) { p.x = cx + dx / d * r; p.z = cz + dz / d * r; } });
    }
    p.x = clamp(p.x, P.bounds.x0, P.bounds.x1); p.z = clamp(p.z, P.bounds.z0, P.bounds.z1);
  }

  /* ---------- render ---------- */
  function drawLit(gl, p, chunks, model) { gl.uniformMatrix4fv(p.u.u_model, false, model); chunks.forEach(c => G.drawChunk(gl, p, c)); }
  function render(now) {
    const gl = S.gl, P = S.P, canvas = S.canvas;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75) * S.scale, w = Math.max(2, Math.round(canvas.clientWidth * dpr)), h = Math.max(2, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } gl.viewport(0, 0, w, h);
    let L = S.scene === 'pad' ? mixLook(LOOK.pad, LOOK.space, ease(S.alt)) : LOOK[S.scene];
    S.sunV = norm(L.sun);
    // camera
    let eye, tgt;
    if (S.phase === 'walk') { const c = S.cam, cp = Math.cos(c.pitch); eye = [c.x - Math.sin(c.yaw) * c.dist * cp, Math.max(0.5, c.y + Math.sin(c.pitch) * c.dist), c.z + Math.cos(c.yaw) * c.dist * cp]; tgt = [c.x, c.y, c.z]; S.eye = eye.slice(); S.tgt = tgt.slice(); }
    else { eye = S.eyeS = S.eyeS ? S.eyeS.map((v, i) => v + (S.eye[i] - v) * Math.min(1, S.dt * 4)) : S.eye.slice(); tgt = S.tgtS = S.tgtS ? S.tgtS.map((v, i) => v + (S.tgt[i] - v) * Math.min(1, S.dt * 4)) : S.tgt.slice(); }
    if (S.phase === 'walk') { S.eyeS = null; S.tgtS = null; }
    if (S.shake > 0) { eye = eye.map(v => v + (Math.random() - 0.5) * S.shake * 4); }
    const aspect = w / h, proj = M4.persp(aspect < 1 ? 1.12 : 0.92, aspect, 0.15, 900), view = M4.look(eye, tgt, [0, 1, 0]), vp = M4.mul(proj, view);
    const right = [view[0], view[4], view[8]], up = [view[1], view[5], view[9]], I = M4.ident();
    gl.clearColor(L.fog[0], L.fog[1], L.fog[2], 1); gl.clearStencil(0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(false);
    let p = P.sky; G.useProg(gl, p, ['a_pos']);
    gl.uniformMatrix4fv(p.u.u_vp, false, vp); gl.uniform3fv(p.u.u_cam, eye); gl.uniform3fv(p.u.u_top, L.top); gl.uniform3fv(p.u.u_hor, L.hor); gl.uniform3fv(p.u.u_fog, L.fog); gl.uniform3fv(p.u.u_sun, S.sunV);
    gl.uniform3fv(p.u.u_sunCol, L.sunCol.map(v => v * 0.5)); gl.uniform1f(p.u.u_night, 1); gl.uniform1f(p.u.u_time, now / 1000); gl.uniform1f(p.u.u_all, L.all);
    gl.bindBuffer(gl.ARRAY_BUFFER, S.skyBuf); gl.vertexAttribPointer(p.a.a_pos, 3, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, S.skyN);
    // celestial sprites
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    p = P.spr; G.useProg(gl, p, ['a_off', 'a_uv']);
    gl.uniformMatrix4fv(p.u.u_vp, false, vp); gl.uniform3fv(p.u.u_right, right); gl.uniform3fv(p.u.u_up, up); gl.uniform1i(p.u.u_tex, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, S.quadBuf); gl.vertexAttribPointer(p.a.a_off, 2, gl.FLOAT, false, 16, 0); gl.vertexAttribPointer(p.a.a_uv, 2, gl.FLOAT, false, 16, 8);
    const at = (d, dist) => [eye[0] + d[0] * dist, eye[1] + d[1] * dist, eye[2] + d[2] * dist], DIST = 600;
    const dEarthSpace = norm([-0.6, -0.42, -0.68]), dMoonSpace = norm([0.28, 0.16, -0.95]), dEarthMoon = norm([-0.22, 0.40, -0.89]), dMoonPad = norm([0.35, 0.42, -0.84]);
    if (S.scene === 'pad') { const a = 0.062 * (1 - S.alt * 0.5); G.sprite(gl, p, S.tx.moon, at(dMoonPad, DIST), [DIST * a, DIST * a], [1, 1, 1, 1 - S.alt * 0.7], false); if (S.alt > 0.3) G.sprite(gl, p, S.tx.earth, at([-0.3, -0.7, -0.6].map((v, i, a2) => v / Math.hypot(...a2)), DIST), [DIST * 0.9 * S.alt, DIST * 0.9 * S.alt], [1, 1, 1, S.alt], false); }
    if (S.scene === 'space') { const es = S.earthSize || 0.5, ms = S.moonSize || 0.05; G.sprite(gl, p, S.tx.earth, at(dEarthSpace, DIST), [DIST * es, DIST * es], [1, 1, 1, 1], false); G.sprite(gl, p, S.tx.moon, at(dMoonSpace, DIST), [DIST * ms, DIST * ms], [1, 1, 1, 1], false); }
    if (S.scene === 'moon') { const es = 0.2; G.sprite(gl, p, S.tx.earth, at(dEarthMoon, DIST), [DIST * es, DIST * es], [1, 1, 1, 1], false); }
    // world
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
    p = P.lit; G.useProg(gl, p, ['a_pos', 'a_nrm', 'a_col']);
    gl.uniformMatrix4fv(p.u.u_vp, false, vp); gl.uniform3fv(p.u.u_sun, S.sunV); gl.uniform3fv(p.u.u_sunCol, L.sunCol); gl.uniform3fv(p.u.u_sky, L.sky); gl.uniform3fv(p.u.u_gnd, L.gnd); gl.uniform3fv(p.u.u_fogCol, L.fog); gl.uniform3fv(p.u.u_cam, eye); gl.uniform2f(p.u.u_fog, L.fogN, L.fogF);
    const showGround = S.scene !== 'space' && !(S.scene === 'pad' && S.ship.y > 135);
    if (showGround) drawLit(gl, p, S.scene === 'pad' ? S.padChunks : S.moonChunks, I);
    const sh = S.ship, shipModel = M4.trans(0, sh.y, 0);
    drawLit(gl, p, S.shipChunks, shipModel); if (sh.door) drawLit(gl, p, S.doorChunks, M4.trans(0, sh.y + (S.phase === 'door' ? 2.1 * (1 - ease(S.t / 0.9)) : 0), 0));
    // actors
    const sharedU = { vp, sun: S.sunV, sunCol: L.sunCol, sky: L.sky, gnd: L.gnd, fogCol: L.fog, cam: eye, fog: [L.fogN, L.fogF] }, mods = [];
    [S.girl, S.npc].forEach(o => { if (o.hide || S.scene === 'space') return; const m = M4.mul(M4.trans(o.x, o.y + o.a.groundY, o.z), M4.mul(M4.rotY(Math.PI - o.th), M4.scale(o.a.scale, o.a.scale, o.a.scale))); o.a.draw(gl, m, sharedU); mods.push([o, m]); });
    // soft grounded contact AO shadows under characters on the pad / Moon
    if (showGround && mods.length) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      p = P.spr; G.useProg(gl, p, ['a_off', 'a_uv']);
      gl.uniformMatrix4fv(p.u.u_vp, false, vp); gl.uniform3fv(p.u.u_right, right); gl.uniform3fv(p.u.u_up, up); gl.uniform1i(p.u.u_tex, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, S.quadBuf); gl.vertexAttribPointer(p.a.a_off, 2, gl.FLOAT, false, 16, 0); gl.vertexAttribPointer(p.a.a_uv, 2, gl.FLOAT, false, 16, 8);
      mods.forEach(([o]) => { if (o.y < 0.15) G.sprite(gl, p, S.tx.glow, [o.x, 0.055, o.z], [0.58, 0.58], [0.02, 0.02, 0.06, 0.48], true); });
    }
    // shadows
    if (L.shadow > 0.02 && S.scene !== 'space') {
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      p = P.sh; G.useProg(gl, p, ['a_pos']);
      gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
      gl.uniformMatrix4fv(p.u.u_vp, false, vp); gl.uniform3fv(p.u.u_sun, S.sunV); gl.uniform4f(p.u.u_col, 0.02, 0.02, 0.06, L.shadow); gl.uniform3fv(p.u.u_cam, eye); gl.uniform2f(p.u.u_fog, L.fogN, L.fogF);
      gl.uniformMatrix4fv(p.u.u_model, false, I);
      if (showGround && S.scene === 'pad') S.padCas.forEach(c => { gl.bindBuffer(gl.ARRAY_BUFFER, c.pos); gl.vertexAttribPointer(p.a.a_pos, 3, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, c.count); });
      if (showGround && S.scene === 'moon') S.moonCas.forEach(c => { gl.bindBuffer(gl.ARRAY_BUFFER, c.pos); gl.vertexAttribPointer(p.a.a_pos, 3, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, c.count); });
      if (sh.y < 40) { gl.uniformMatrix4fv(p.u.u_model, false, shipModel); S.shipCas.forEach(c => { gl.bindBuffer(gl.ARRAY_BUFFER, c.pos); gl.vertexAttribPointer(p.a.a_pos, 3, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, c.count); }); }
      mods.forEach(([o, m]) => o.a.drawShadow(gl, p, m));
      gl.disable(gl.STENCIL_TEST);
    }
    // glows and particles
    gl.enable(gl.BLEND); gl.depthMask(false);
    p = P.spr; G.useProg(gl, p, ['a_off', 'a_uv']);
    gl.uniformMatrix4fv(p.u.u_vp, false, vp); gl.uniform3fv(p.u.u_right, right); gl.uniform3fv(p.u.u_up, up); gl.uniform1i(p.u.u_tex, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, S.quadBuf); gl.vertexAttribPointer(p.a.a_off, 2, gl.FLOAT, false, 16, 0); gl.vertexAttribPointer(p.a.a_uv, 2, gl.FLOAT, false, 16, 8);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    S.parts.forEach(q => { if (q.type === 'smoke' || q.type === 'dust') { const a = clamp(q.life / q.max, 0, 1); G.sprite(gl, p, S.tx.glow, [q.x, q.y, q.z], [q.size, q.size], q.type === 'dust' ? [0.62, 0.62, 0.66, a * 0.35] : [0.7, 0.7, 0.75, a * 0.4], false); } });
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    if (S.scene === 'pad' && showGround) S.pad.lamps.forEach(l => { if (Math.hypot(l.x - eye[0], l.z - eye[2]) < 120) { G.sprite(gl, p, S.tx.glow, [l.x, l.y, l.z], [3.4, 3.4], l.red ? [1, 0.2, 0.25, 0.6 * (0.5 + 0.5 * Math.sin(now / 350))] : [1, 0.85, 0.58, 0.5], false); if (!l.red) G.sprite(gl, p, S.tx.glow, [l.x, 0.08, l.z], [6, 6], [1, 0.82, 0.55, 0.26], true); } });
    if (S.scene === 'pad' && S.ship.y < 20) G.sprite(gl, p, S.tx.glow, [0, 5.5, 1.9], [5, 3], [0.6, 0.8, 1, 0.12], false);
    S.parts.forEach(q => { const a = clamp(q.life / q.max, 0, 1); if (q.type === 'fire') G.sprite(gl, p, S.tx.glow, [q.x, q.y, q.z], [q.size, q.size * 1.8], [1, 0.62 + a * 0.3, 0.25, a], false); else if (q.type === 'heart') G.sprite(gl, p, S.tx.heart, [q.x, q.y, q.z], [q.size, q.size], [1, 0.4, 0.62, a], false); });
    if (sh.thrust > 0.05 && S.scene !== 'none') { const f = sh.thrust * (0.85 + 0.15 * Math.sin(now / 40)); G.sprite(gl, p, S.tx.glow, [0, sh.y + 0.1, 0], [2.2 * f, 3.6 * f], [1, 0.7, 0.3, 0.9], false); G.sprite(gl, p, S.tx.glow, [0, sh.y - 0.6, 0], [1.2 * f, 2.2 * f], [1, 0.95, 0.8, 0.9], false); G.sprite(gl, p, S.tx.glow, [0, sh.y + 0.3, 0], [7 * f, 7 * f], [1, 0.55, 0.25, 0.25], false); }
    gl.depthMask(true); gl.disable(gl.BLEND);
  }

  /* ---------- loop, input, public ---------- */
  function frame(now) {
    if (!S.running) return; raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; S.dt = dt; S.shake *= Math.pow(0.5, dt * 2);
    updateStory(dt); render(now);
    if (S.adapt) { S.ftAvg = S.ftAvg * 0.95 + dt * 1000 * 0.05; S.ftN++; if (S.ftN > 90 && S.ftAvg > 36 && S.scale > 0.55) { S.scale = Math.max(0.55, S.scale - 0.15); S.ftN = 0; S.ftAvg = 16; } }
  }
  function bindInput() {
    if (bound) return; bound = true;
    const stick = $('#sp-stick'), knob = $('#sp-knob'), cv = S.canvas, MAXR = 44;
    const setStick = e => { const r = stick.getBoundingClientRect(); let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2); const l = Math.hypot(dx, dy); if (l > MAXR) { dx = dx / l * MAXR; dy = dy / l * MAXR; } knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; S.stick.x = dx / MAXR; S.stick.y = -dy / MAXR; };
    stick.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); S.stick.id = e.pointerId; stick.setPointerCapture(e.pointerId); setStick(e); });
    stick.addEventListener('pointermove', e => { if (e.pointerId === S.stick.id) setStick(e); });
    const endStick = e => { if (e.pointerId !== S.stick.id) return; S.stick.id = null; S.stick.x = S.stick.y = 0; knob.style.transform = ''; };
    stick.addEventListener('pointerup', endStick); stick.addEventListener('pointercancel', endStick);
    cv.addEventListener('pointerdown', e => { if (S.drag) return; S.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => { if (!S.drag || e.pointerId !== S.drag.id || S.phase !== 'walk') return; S.cam.yaw += (e.clientX - S.drag.x) * 0.0058; S.cam.pitch = clamp(S.cam.pitch + (e.clientY - S.drag.y) * 0.0042, 0.04, 1.25); S.drag.x = e.clientX; S.drag.y = e.clientY; });
    const endDrag = e => { if (S.drag && e.pointerId === S.drag.id) S.drag = null; }; cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', endDrag);
    cv.addEventListener('wheel', e => { e.preventDefault(); S.cam.dist = clamp(S.cam.dist + e.deltaY * 0.004, 2.4, 11); }, { passive: false });
    window.addEventListener('keydown', e => { if (!S.running) return; const k = e.key.toLowerCase(); S.keys[k] = true; if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault(); if (k === 'q') S.cam.yaw -= 0.15; if (k === 'e') S.cam.yaw += 0.15; });
    window.addEventListener('keyup', e => { S.keys[e.key.toLowerCase()] = false; }); window.addEventListener('blur', () => { S.keys = {}; });
    $('#sp-back').addEventListener('click', () => { Space.leave(); if (onExit) onExit(); });
    $('#sp-back2').addEventListener('click', () => { Space.leave(); if (onExit) onExit(); });
    $('#sp-again').addEventListener('click', () => { resetStory(); });
    $('#sp-skip').addEventListener('click', () => Space.skipToEnd());
  }
  const Space = {
    supported() { return !!window.World && window.World.supported(); },
    async enter(opts) {
      S.C = opts.C; onExit = opts.onExit; const load = $('#sp-load'), txt = $('#sp-load-text'), ui = $('#sp-ui');
      load.hidden = false; load.classList.remove('gone'); ui.hidden = true; const setText = t => { txt.textContent = t; };
      try { if (!S.ready) { setText('Warming up…'); await tick(); if (!S.gl) await setup(setText); S.ready = true; } }
      catch (err) { console.error('[space]', err); txt.textContent = 'This device cannot show the next world.'; return false; }
      S.scale = 1; S.ftN = 0; resetStory(); bindInput(); ui.hidden = false; load.classList.add('gone'); setTimeout(() => { load.hidden = true; }, 900);
      S.running = true; last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); return true;
    },
    leave() { S.running = false; cancelAnimationFrame(raf); S.keys = {}; S.stick.x = S.stick.y = 0; caption(null); },
    skipToEnd() {
      const g = S.girl, n = S.npc; S.scene = 'moon'; S.alt = 1; S.ship = { y: 0, door: false, thrust: 0 }; S.parts = []; g.hide = n.hide = false; S.hold = {}; fade(false); caption(null); $('#sp-count').textContent = ''; $('#sp-stick').hidden = true; $('#sp-hint').textContent = '';
      g.x = 5.5; n.x = 6.5; g.z = n.z = -4.7; g.y = n.y = 0; g.th = n.th = 0; g.a.setPose('sit'); n.a.setPose('sit'); S.eyeS = null; S.tgtS = null; go('end'); S.t = 0;
    },
    step(dt) { updateStory(dt); },
    _S: S
  };
  window.Space = Space; window.__space = S;
})();
