// Materials painted by the graphics chip itself, spot by spot: the ground and the sea are made of them.
import * as THREE from 'three';
import { LOOK, MIST, NOISE } from './figures.js';
import { SUNK, SUNK_AT } from './land/land-works.js';

/** A standard material whose colour (and normal) come from GLSL that sees the world position as vWorld. */
export function painted(options, uniforms, { head = '', color, normal = '', shine = '', sheen = '' }) {
  const m = new THREE.MeshStandardMaterial(options);
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, LOOK, SUNK, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorld, vUp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorld = ( modelMatrix * vec4( position, 1.0 ) ).xyz; vUp = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWorld, vUp;\n${NOISE}\n${MIST}\n${SUNK_AT}\n${head}`)
      .replace('#include <fog_fragment>', '#include <fog_fragment>\ngl_FragColor.rgb = inMist( gl_FragColor.rgb, vWorld );')
      .replace('#include <color_fragment>', color).replace('#include <normal_fragment_maps>', normal).replace('#include <emissivemap_fragment>', shine)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${sheen}`);
  };
  m.customProgramCacheKey = () => color; // or three would give land and sea the same program
  return m;
}
