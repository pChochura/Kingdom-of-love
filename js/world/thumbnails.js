// Thumbnails for the interface: the real models, photographed once.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { TYPES } from '../rules/game.js';
import { JOINED, MODELS } from './models/all.js';

export function photograph() {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(256, 256, false);
  r.toneMapping = THREE.ACESFilmicToneMapping;
  const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 20), pmrem = new THREE.PMREMGenerator(r);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04);
  s.environment = env.texture; s.environmentIntensity = 0.45;
  s.add(new THREE.HemisphereLight('#dcebff', '#c49a62', 1));
  const sun = new THREE.DirectionalLight('#ffe3b5', 2.6); sun.position.set(3, 5, 4); s.add(sun);
  const box = new THREE.Box3(), sphere = new THREE.Sphere(), out = new Map();
  for (const type of Object.keys(TYPES)) {
    const m = JOINED[type] && type !== 'Pond' ? JOINED[type][1]({ level: 1 }, type === 'Watchtower' ? 0 : 5, 3) : MODELS[type](1, 7);
    s.add(m); m.userData.tick?.(0, 0);
    box.setFromObject(m).getBoundingSphere(sphere);
    cam.position.set(0.5, 0.62, 0.9).normalize().multiplyScalar(sphere.radius * 4.6).add(sphere.center);
    cam.lookAt(sphere.center);
    r.render(s, cam);
    out.set(type, r.domElement.toDataURL('image/png'));
    s.remove(m); m.traverse(o => o.geometry?.dispose());
  }
  env.dispose(); pmrem.dispose(); r.dispose(); r.forceContextLoss();
  return out;
}
