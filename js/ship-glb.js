/* Loads assets/avatar/rocket.glb into the game's MeshBuilder (reads files made by tools/make-rocket.js). */
window.loadShip = async function (url) {
  const res = await fetch(url); if (!res.ok) throw new Error('rocket ' + res.status);
  const ab = await res.arrayBuffer(), n = new DataView(ab).getUint32(12, true);
  const j = JSON.parse(new TextDecoder().decode(ab.slice(20, 20 + n))), bin = ab.slice(28 + n);
  const out = {};
  for (const node of j.nodes) {
    const b = out[node.name] = new window.GL3D.MeshBuilder();
    for (const p of j.meshes[node.mesh].primitives) {
      const a = j.accessors[p.attributes.POSITION], v = j.bufferViews[a.bufferView];
      const f = new Float32Array(bin.slice(v.byteOffset, v.byteOffset + v.byteLength));
      const m = j.materials[p.material], col = m.pbrMetallicRoughness.baseColorFactor.slice(0, 3).map(x => Math.pow(x, 1 / 2.2));
      for (let i = 0; i < f.length; i += 9) b.tri(f.subarray(i, i + 3), f.subarray(i + 3, i + 6), f.subarray(i + 6, i + 9), col, m.emissiveFactor ? 0.9 : 0, null, node.name === 'body');
    }
  }
  return out;
};
