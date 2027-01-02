// The border around islands, drawn on the sea: ground made inside it is like the island, see BORDER in lands.js.
import * as THREE from 'three';
import { borderOf } from '../../rules/land/lands.js';
import { HOME } from '../measures.js';

const WIDE = 256, HALF = WIDE / 2; // one spot for every tile there can be
const COLOURS = { rich: '#a6e05a', rock: '#d8d2c6', coral: '#ff9f92', volcano: '#ff8b45', ruins: '#ecd596', springs: '#cdaaf5', forest: '#4fbf6d', snowy: '#f2fbff', storm: '#a9a4f0', plain: '#c9ec8f', rosmere: '#a6e05a', ironholt: '#d8d2c6' };

/** uBorder: the colour of the island, times how much of a tile is inside (a). uBorderOn: 0 for none, 1 as ever, 2 while land is planned. */
export const BORDER = { uBorder: { value: new THREE.DataTexture(new Uint8Array(WIDE * WIDE * 4), WIDE, WIDE, THREE.RGBAFormat) }, uBorderOn: { value: 0 } };
BORDER.uBorder.value.magFilter = BORDER.uBorder.value.minFilter = THREE.LinearFilter;

export const BORDER_LOOK = /* glsl */`uniform sampler2D uBorder; uniform float uBorderOn;
    /** Shallows inside the border: their colour, and how much of it shows. */
    vec4 borderAt( vec2 p ) { return texture2D( uBorder, ( p + ${(HOME + HALF + 0.5).toFixed(1)} ) / ${WIDE.toFixed(1)} ); }
    /** The border itself, a dashed line where the tiles end: how much of it shows. */
    float borderLine( vec2 p, float inside, float px ) {
      float wide = 0.05 + 0.03 * ( uBorderOn - 1.0 ), dash = abs( fract( ( p.x + p.y ) * 0.75 ) - 0.5 );
      return ( 1.0 - smoothstep( wide, wide + max( px, 0.03 ), abs( inside - 0.5 ) ) ) * smoothstep( 0.12, 0.17, dash );
    }`;

/** Shows the borders of these lands, as in LANDS. */
export function createBorders() {
  let key = '', on = false;
  const light = planning => { BORDER.uBorderOn.value = !on ? 0 : planning ? 2 : 1; };
  return {
    setBorders(lands) {
      const next = lands.map(l => l.name).join('|'); if (next === key) return;
      const { image: { data } } = BORDER.uBorder.value; data.fill(0); key = next; on = lands.length > 0;
      for (const l of lands) { const { r, g, b } = new THREE.Color(COLOURS[l.kind ?? l.rival]), dot = [r, g, b, 1].map(v => Math.round(v * 255)); for (const [x, y] of borderOf(l)) data.set(dot, ((y + HALF) * WIDE + x + HALF) * 4); }
      BORDER.uBorder.value.needsUpdate = true; light(false);
    },
    /** While land is planned they stand out. */
    showBorders: light,
  };
}
