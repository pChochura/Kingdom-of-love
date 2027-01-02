// Numbers that everything in the world goes by.
import * as THREE from 'three';
import { SIZE } from '../rules/kingdom.js';

export const HOME = (SIZE - 1) / 2, SEA = -0.55, TAU = Math.PI * 2;
export const LAST = { ground: 1, sea: 2, sky: 3 }; // renderOrder: these are dear to paint and lie behind everything else, so they come after it and only where they show

export const clamp = THREE.MathUtils.clamp, smooth = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);
