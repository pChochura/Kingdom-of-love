// The lamp that is the sun by day and the moon by night, and its soft shadows, which follow the player.
import * as THREE from 'three';
import { HANDHELD } from '../kit.js';
import { clamp, smooth } from '../measures.js';
import { COLORS, SUN, direction } from './daylight.js';

export const SHADOW_SPAN = 27, SHADOW_NEAR = 5, SHADOW_FAR = 75, SUN_FAR = 40, AROUND = 2, WIDE = 4; // AROUND, WIDE: how much more land the shadow map takes in while one town is seen from high up, and on the map

// ---------- soft shadows ----------
// Replaces three's PCF filter: finds how far away the blocker is, then blurs by that much, so shadows are crisp
// at the foot of a wall and soft at the tip of a roof. shadowRadius carries the slope of the light (see aimLight).
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace('#if defined( SHADOWMAP_TYPE_PCF )', `
  #if defined( SHADOWMAP_TYPE_PCF )
    const float RANGE = ${(SHADOW_FAR - SHADOW_NEAR).toFixed(1)}, SPAN = ${SHADOW_SPAN.toFixed(1)}, LOOKS = ${HANDHELD ? '5.0' : '8.0'}, TAPS = ${HANDHELD ? '6.0' : '12.0'};
    float spin = 6.2832 * fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
    float blockers = 0.0, gap = 0.0;
    for ( int i = 0; i < int( LOOKS ); i ++ ) {
      float r = 0.11 * sqrt( ( float( i ) + 0.5 ) / LOOKS ), a = float( i ) * 2.39996 + spin;
      float d = unpackRGBAToDepth( texture2D( shadowMap, shadowCoord.xy + r * vec2( cos( a ), sin( a ) ) / SPAN ) );
      float g = shadowCoord.z - d - r * shadowRadius / RANGE;
      if ( g > 0.0 ) { blockers += 1.0; gap += g; }
    }
    float wide = blockers > 0.0 ? clamp( gap / blockers * RANGE * 0.07, 0.014, 0.11 ) : 0.014, lit = 0.0;
    // Nothing in the way anywhere near: fully lit, which is most of the picture.
    if ( blockers == 0.0 ) lit = TAPS;
    else for ( int i = 0; i < int( TAPS ); i ++ ) {
      float r = wide * sqrt( ( float( i ) + 0.5 ) / TAPS ), a = float( i ) * 2.39996 + spin;
      lit += texture2DCompare( shadowMap, shadowCoord.xy + r * vec2( cos( a ), sin( a ) ) / SPAN, shadowCoord.z - r * shadowRadius / RANGE );
    }
    // The shadow map follows the player: let its border fade out instead of cutting shadows off.
    vec2 rim = abs( shadowCoord.xy * 2.0 - 1.0 );
    shadow = mix( lit / TAPS, 1.0, smoothstep( 0.93, 1.0, max( rim.x, rim.y ) ) );
  #elif defined( SHADOWMAP_TYPE_PCF_STOCK )`);

/** The lamp and what it lights. */
export function addLight(world) {
  const { renderer, scene, small } = world;
  // Light: one lamp is the sun by day and the moon by night. It is dark at the moment they change places.
  const lamp = new THREE.DirectionalLight(); lamp.castShadow = true;
  lamp.shadow.mapSize.setScalar(small || HANDHELD ? 2048 : Math.min(4096, renderer.capabilities.maxTextureSize));
  lamp.shadow.bias = -0.0002;
  /** How much land has shadows, as a multiple of what is around the town: everything grows alike, so that the filter stays right. The light has to stand SUN_FAR * k away. */
  function takeIn(light, k) {
    const { camera: eye } = light.shadow, half = SHADOW_SPAN / 2 * k;
    Object.assign(eye, { left: -half, right: half, top: half, bottom: -half, near: SHADOW_NEAR * k, far: SHADOW_FAR * k }); eye.updateProjectionMatrix();
    light.shadow.normalBias = 0.018 * k;
  }
  takeIn(lamp, 1);
  const fill = new THREE.HemisphereLight();
  scene.add(lamp, lamp.target, fill);

  const now = {}; for (const c of COLORS) now[c] = new THREE.Color();
  const sunAt = new THREE.Vector3(), restSun = direction(SUN[0][1], SUN[0][2]);
  const look = new THREE.Vector3(), focus = new THREE.Vector3(), toSun = new THREE.Vector3(), right = new THREE.Vector3(), above = new THREE.Vector3();
  world.taken = 1; // see takeIn()
  /** Home has the shadow map to itself; near the islands it moves along, in whole texels so that edges do not crawl. */
  function follow(x, z) {
    look.set(x, 0, z);
    const texel = SHADOW_SPAN * world.taken / lamp.shadow.mapSize.x, whole = (v, n) => n.multiplyScalar(Math.round(v / texel) * texel);
    toSun.copy(lamp.position).sub(lamp.target.position).normalize();
    right.set(toSun.z, 0, -toSun.x).normalize(); above.crossVectors(toSun, right);
    focus.copy(look); if (world.taken === 1) focus.multiplyScalar(smooth(7, 16, look.length()));
    const u = focus.dot(right), v = focus.dot(above);
    lamp.target.position.copy(toSun).multiplyScalar(focus.dot(toSun)).add(whole(u, right)).add(whole(v, above));
    lamp.position.copy(toSun).multiplyScalar(SUN_FAR * world.taken).add(lamp.target.position);
  }
  function aimLight(dir) {
    lamp.position.copy(dir).multiplyScalar(SUN_FAR * world.taken).add(lamp.target.position);
    const h = clamp(dir.y, 0.1, 0.99), slope = Math.sqrt(1 - h * h) / h;
    lamp.shadow.radius = Math.max(slope, 1) * 1.25; // how fast depth changes across the blur: the filter's bias
  }
  Object.assign(world, { lamp, takeIn, fill, now, sunAt, restSun, look, follow, aimLight });
}
