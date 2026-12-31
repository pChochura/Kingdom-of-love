// The canvas with the world on it, what stands in it and the camera that looks at it.
import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { reducedMotion } from './device.js';
import { createFigures } from '../world/figures.js';
import { createGround } from '../world/ground.js';
import { createInfluence } from '../world/influence.js';
import { HANDHELD } from '../world/kit.js';
import { createPeople } from '../world/people.js';
import { createPlans } from '../world/plans.js';
import { createWorld } from '../world/world.js';

/** The scene and all that draws in it. */
export function addScene(page) {
  const canvas = document.getElementById('scene');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: HANDHELD ? 'default' : 'high-performance' });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.5, 260);
  const world = createWorld({ renderer, scene, camera, reducedMotion });
  const crowd = new THREE.Group(); scene.add(crowd); // the people and the plans: on the way to the map they sink into the ground
  const figures3D = createFigures(scene), across = createFigures(scene, { still: true }); // across: the old kingdom
  const influence = createInfluence(scene, figures3D);
  const people = createPeople(crowd, { reducedMotion });
  const ground = createGround(scene, { reducedMotion });
  const plans = createPlans(crowd);
  const controls = new MapControls(camera, canvas);
  Object.assign(controls, { enableDamping: !reducedMotion, dampingFactor: 0.08, minDistance: 7, maxDistance: 36, maxPolarAngle: THREE.MathUtils.degToRad(70), autoRotateSpeed: 0.35 });
  controls.listenToKeyEvents(window);
  const CLOSE = controls.maxDistance, STEEP = [controls.maxPolarAngle, THREE.MathUtils.degToRad(48)]; // how far away the town can be seen, and how flat the view may be there and on the map
  function resize() {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(innerWidth, innerHeight);
    world.resize(innerWidth, innerHeight);
  }

  Object.assign(page, { canvas, renderer, camera, world, crowd, figures3D, across, influence, people, ground, plans, controls, CLOSE, STEEP, resize });
}
