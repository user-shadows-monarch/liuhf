/* Idle, walk, wave and sit for humanoid GLBs that ship without animations (Ready Player Me / Mixamo bone names). */
(function () {
  const mul = (a, b) => [a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1], a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0], a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3], a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
  const inv = q => [-q[0], -q[1], -q[2], q[3]];
  const axis = (x, y, z, a) => { const s = Math.sin(a/2); return [x*s, y*s, z*s, Math.cos(a/2)]; };
  const rot = (q, v) => mul(mul(q, [v[0], v[1], v[2], 0]), inv(q)).slice(0, 3);
  const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
  const between = (a, b) => { a = unit(a); b = unit(b); const q = [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0], 1 + a[0]*b[0]+a[1]*b[1]+a[2]*b[2]]; const l = Math.hypot(...q) || 1; return q.map(x => x / l); };
  window.poseRig = function (A, dt, speed) {
    const id = n => A.nodeOf[n] != null ? A.nodeOf[n] : A.nodeOf['mixamorig' + n];
    const world = i => i < 0 ? [0, 0, 0, 1] : mul(world(A.parent[i]), A.bindR[i]);   // bind rotation in model space
    const turn = (n, q) => { const i = id(n); if (i == null) return; const p = world(A.parent[i]); A.curR[i] = mul(mul(mul(inv(p), q), p), A.bindR[i]); };
    A.time = A.time || 0; A.phase = (A.phase + dt * speed / 1.3) % 1;
    A.sitW = (A.sitW || 0) + ((A.pose === 'sit' ? 1 : 0) - (A.sitW || 0)) * Math.min(1, dt * 4);
    A.waveW = (A.waveW || 0) + ((A.pose === 'wave' ? 1 : 0) - (A.waveW || 0)) * Math.min(1, dt * 5);
    const sit = A.sitW, wave = A.waveW, w = Math.min(1, speed / 0.6) * (1 - sit), s = Math.sin(A.phase * Math.PI * 2);
    for (const [side, k] of [['Left', 1], ['Right', -1]]) {
      turn(side + 'UpLeg', axis(1, 0, 0, -0.5 * s * k * w - 1.45 * sit));
      turn(side + 'Leg', axis(1, 0, 0, (0.05 + 0.7 * Math.max(0, Math.cos(A.phase * Math.PI * 2) * k)) * w + 1.45 * sit));
      const a = id(side + 'Arm'), f = id(side + 'ForeArm'); if (a == null || f == null) continue;
      const dir = rot(world(A.parent[a]), rot(A.bindR[a], A.bindT[f]));               // where the upper arm points at rest
      const up = side === 'Right' ? wave : 0;
      const target = [k * (0.16 + 0.8 * up), -1 + 1.5 * up, 0.35 * s * k * w + 0.35 * sit];
      turn(side + 'Arm', between(dir, target));
      // forearm: small bend, or raised and swinging for a wave (expressed before the upper-arm turn)
      const q = between(dir, target);
      turn(side + 'ForeArm', mul(mul(inv(q), mul(axis(0, 0, 1, up * (-1.2 + 0.4 * Math.sin(A.time * 7))), axis(1, 0, 0, -0.25 - 0.5 * sit))), q));
    }
    turn('Spine', axis(1, 0, 0, 0.012 * Math.sin(A.time * 1.8) + 0.05 * w));
    const h = id('Hips'); if (h != null) A.curT[h][1] = A.bindT[h][1] * (1 - 0.37 * sit + 0.012 * Math.abs(s) * w);
  };
})();
