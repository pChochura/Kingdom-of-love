// What the player is only thinking of building: the real models in see-through blue, so that nobody takes them for the real thing.
import * as THREE from 'three';

export function createPlans(scene) {
  const blue = new THREE.MeshLambertMaterial({ color: '#1f7dff', emissive: '#0a4cff', emissiveIntensity: 0.9, transparent: true, opacity: 0.8, depthWrite: false });
  // Drawn first and without colour, so that only the front of a model is blue and not everything inside it.
  const front = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true });
  const models = new Map(), shown = new Map(); // look -> group; 'x,z' -> { look, body }

  function modelFor(look, build) {
    if (models.has(look)) return models.get(look);
    const root = build(), group = new THREE.Group();
    root.userData.tick?.(0, 0); root.updateMatrixWorld(true);
    root.traverse(o => {
      if (!o.isMesh) return;
      for (const [material, order] of [[front, 5], [blue, 6]]) {
        const m = new THREE.Mesh(o.geometry, material);
        m.renderOrder = order; m.matrixAutoUpdate = false; m.matrix.copy(o.matrixWorld);
        group.add(m);
      }
    });
    models.set(look, group);
    return group;
  }
  /** list: [{ x, z, look, build }], everything that is planned now. Equal looks share one model. */
  function show(list = []) {
    const now = new Map(list.map(p => [p.x + ',' + p.z, p]));
    for (const [at, s] of shown) if (now.get(at)?.look !== s.look) { scene.remove(s.body); shown.delete(at); }
    for (const [at, { x, z, look, build }] of now) if (!shown.has(at)) {
      const body = modelFor(look, build).clone();
      body.position.set(x, 0.05, z); scene.add(body);
      shown.set(at, { look, body });
    }
  }
  return { show };
}
