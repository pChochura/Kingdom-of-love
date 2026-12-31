// What the sea looks like: swell, foam along the shores, ice, and land that comes tomorrow just under the water.
import * as THREE from 'three';
import { YEAR_AT, rgb } from '../figures.js';
import { painted } from '../painted.js';
import { BORDER, BORDER_LOOK } from './borders.js';

/** The skin of the sea, and land that comes tomorrow just under it. */
export const WATER_LOOK = /* glsl */`uniform vec4 uSea;
    // Rolling swell plus small ripples, as a slope.
    vec2 slope( vec2 p, float t ) {
      vec2 g = vec2( 0.0 ), d; float a, k;
      d = vec2( 0.8, 0.6 );   k = 1.3; a = dot( p, d ) * k + t * 0.9; g += d * k * 0.030 * cos( a );
      d = vec2( -0.5, 0.86 ); k = 2.3; a = dot( p, d ) * k + t * 1.3; g += d * k * 0.016 * cos( a );
      d = vec2( 0.95, -0.3 ); k = 4.1; a = dot( p, d ) * k + t * 1.7; g += d * k * 0.008 * cos( a );
      vec2 q = p * 1.7 + vec2( t * 0.25, -t * 0.18 ); float e = 0.08, n = fbm( q );
      return g + vec2( fbm( q + vec2( e, 0 ) ) - n, fbm( q + vec2( 0, e ) ) - n ) / e * 0.16;
    }
    // One sandbank with a slope around it, seen through the ripples: its colour, and how much of it shows.
    vec4 sunken( vec2 p, float t ) {
      if ( uSunkOn == 0.0 || sunkAt( p ) < -0.99 ) return vec4( 0.0 );
      vec3 eye = normalize( cameraPosition - vWorld ); vec2 q = p - eye.xz / max( eye.y, 0.3 ) * 0.1 + slope( p, t ) * 0.45;
      float s = sunkAt( q ) + ( fbm( q * 1.6 ) - 0.5 ) * 0.22, bank = smoothstep( -0.62, -0.36, s ), top = smoothstep( -0.3, -0.14, s );
      vec3 bed = mix( ${rgb('#a5ead2')}, mix( ${rgb('#dcd99a')}, ${rgb('#a3c978')}, smoothstep( 0.35, 0.65, fbm( q * 0.9 + 5.0 ) ) ), top ) * ( 0.9 + 0.2 * noise( q * 6.0 ) );
      bed = mix( bed, mix( ${rgb('#52c3bd')}, uSea.rgb, uSea.a ), 0.3 + 0.12 * fbm( p * 1.3 + t * 0.06 ) ); // the water over it
      return vec4( bed, bank * uSunkOn );
    }`;
export const SEASON_SEA = { value: new THREE.Vector4() }; // the colour a season gives the sea, and how much of it

export const seaMaterial = uniforms => painted({ roughness: 0.2, metalness: 0 }, { ...BORDER, ...uniforms }, {
  head: /* glsl */`${YEAR_AT} ${WATER_LOOK} ${BORDER_LOOK} uniform sampler2D uShore; uniform float uTime; uniform vec4 uChart; // where the chart begins, and how large it is`,
  color: /* glsl */`
    vec2 p = vWorld.xz; float away = length( vWorld - cameraPosition );
    // Beyond the chart it only gets deeper.
    vec2 chart = ( p - uChart.xy ) / uChart.zw;
    float off = -texture2D( uShore, chart ).r + length( ( chart - clamp( chart, 0.0, 1.0 ) ) * uChart.zw );
    float wob = fbm( p * 0.9 + uTime * 0.05 ), deep = smoothstep( 0.0, 5.5, off + ( wob - 0.5 ) * 1.6 );
    vec3 tint = mix( ${rgb('#8fe0cf')}, ${rgb('#35b0b8')}, smoothstep( 0.0, 1.3, off + ( wob - 0.5 ) * 0.5 ) );
    tint = mix( tint, ${rgb('#1c7ea0')}, deep );
    tint = mix( tint, ${rgb('#17688f')}, smoothstep( 6.0, 26.0, off + wob * 8.0 ) );
    tint *= 0.93 + 0.14 * fbm( p * 0.35 - uTime * 0.03 );
    tint = mix( tint, uSea.rgb * ( 0.7 + 0.45 * smoothstep( 6.0, 0.0, off ) ), uSea.a );
    float ice = 0.0, frost = ownYear( p ).z; // where winter never ends the sea is cold, and floes lie off the shore
    if ( frost > 0.0 ) {
      tint = mix( tint, ${rgb('#9cc3d2')} * 1.1, 0.5 * frost * ( 1.0 - uSea.a ) );
      ice = smoothstep( 0.60, 0.63, noise( p * 2.9 + 0.12 * sin( uTime * 0.2 ) ) ) * smoothstep( 0.03, 0.07, abs( noise( p * 1.9 + 9.0 ) - 0.5 ) ) * smoothstep( 0.25, 0.8, frost ) * smoothstep( 0.1, 0.3, off );
      tint = mix( tint, ${rgb('#eaf3f9')}, 0.9 * ice );
    }
    // Bright shallows with a touch of an island's own colour as far as its border, and the border.
    vec4 edge = uBorderOn > 0.0 ? borderAt( p ) : vec4( 0.0 ); vec3 own = edge.rgb / max( edge.a, 0.01 );
    tint = mix( tint, mix( ${rgb('#9df3df')}, own, 0.25 ), smoothstep( 0.45, 0.62, edge.a ) * ( 0.1 + 0.14 * uBorderOn ) * ( 0.75 + 0.5 * fbm( p * 1.4 + uTime * 0.03 ) ) );
    float line = borderLine( p, edge.a, fwidth( p.x ) + fwidth( p.y ) ) * min( uBorderOn, 1.0 );
    vec4 sunk = sunken( p, uTime ); // land that comes tomorrow
    tint = mix( tint, sunk.rgb, sunk.a );
    // Waves roll in, break into lace and fade; a constant thin line hugs the land.
    float lace = noise( p * 5.0 + uTime * 0.12 ), roll = fract( off * 0.62 + uTime * 0.11 + wob * 0.9 );
    float crest = smoothstep( 0.80, 0.97, roll ) * ( 1.0 - smoothstep( 0.97, 1.0, roll ) );
    float foam = crest * ( 1.0 - smoothstep( 0.5, 2.3, off ) ) * smoothstep( 0.25, 0.6, lace );
    foam = max( foam, 1.0 - smoothstep( 0.10, 0.24, off + ( lace - 0.5 ) * 0.22 + 0.05 * sin( uTime * 0.9 + wob * 9.0 ) ) );
    foam *= 1.0 - sunk.a; // no beach there any more
    diffuseColor.rgb = mix( tint, vec3( 0.93, 0.97, 0.95 ), foam * 0.88 );
    diffuseColor.rgb = mix( diffuseColor.rgb, mix( own, vec3( 1.0 ), 0.55 ), line * ( 0.45 + 0.25 * uBorderOn ) ) * cloudShade( p, uTime );`,
  normal: /* glsl */`
    vec2 tilt = slope( vWorld.xz, uTime ) * ( 1.0 - foam * 0.7 ) / ( 1.0 + away * away * 0.0009 );
    tilt *= 1.0 - 0.9 * ice; normal = normalize( ( viewMatrix * vec4( -tilt.x, 1.0, -tilt.y, 0.0 ) ).xyz );
    roughnessFactor = mix( 0.2, 0.75, max( foam, ice ) ) + clamp( away * 0.003, 0.0, 0.25 );`,
  // A low sun straight ahead would turn the whole sea white: keep its path a glitter.
  sheen: 'reflectedLight.directSpecular = 0.9 * ( 1.0 - exp( -reflectedLight.directSpecular * 0.3 ) );',
});
