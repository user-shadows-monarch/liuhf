// Run once from the repository folder: node tools/apply.js
const fs = require('fs'), files = {};
const read = f => files[f] ?? (files[f] = fs.readFileSync(f, 'utf8'));
function edit(f, find, put) {
  const s = read(f); if (s.includes(put)) return;
  if (!s.includes(find)) throw new Error('Nothing changed. Line not found in ' + f + ': ' + find);
  files[f] = s.replace(find, () => put);
}
edit('js/space.js', 'const ship = buildShip();', "const ship = await window.loadShip('assets/avatar/rocket.glb').catch(e => { console.warn(e); return buildShip(); });");
edit('js/space.js', 'if (sh.door) drawLit(gl, p, S.doorChunks, shipModel);', "if (sh.door) drawLit(gl, p, S.doorChunks, M4.trans(0, sh.y + (S.phase === 'door' ? 2.1 * (1 - ease(S.t / 0.9)) : 0), 0));");
edit('js/space.js', "setText('Building the launch site…'); await tick();", "for (const k of ['earth', 'moon']) { const im = new Image(); im.onload = () => { S.tx[k] = G.canvasTex(gl, im); }; im.src = 'assets/space/' + k + '.png'; }\n    setText('Building the launch site…'); await tick();");
edit('js/avatar.js', 'A.proc) procedural(A, dt, speed);', 'A.proc) window.poseRig(A, dt, speed);');
edit('js/avatar.js', 'else this.pose = null; }', 'else if (!this.proc) this.pose = null; }');
edit('index.html', '<script src="js/avatar.js"></script>', '<script src="js/rig.js"></script>\n<script src="js/avatar.js"></script>');
edit('index.html', '<script src="js/space.js"></script>', '<script src="js/ship-glb.js"></script>\n<script src="js/space.js"></script>');
for (const f in files) fs.writeFileSync(f, files[f]);
console.log('Done.');
