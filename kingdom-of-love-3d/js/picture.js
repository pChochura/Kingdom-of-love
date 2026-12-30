// The final picture: the scene is drawn once into an antialiased HDR image, its bright spots are blurred in
// small textures, and one last pass adds that glow, a vignette and the tone mapping. Keeping the glow out of
// the antialiased image matters: every pass that touches it would resolve millions of samples again.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { HANDHELD } from './kit.js';

const LEVELS = 5;
const target = options => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...options });
const pass = (uniforms, body, options) => new THREE.ShaderMaterial({
  uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...options,
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
  fragmentShader: `varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uTexel; ${body}`,
});

export function createPicture(renderer, scene, camera) {
  // On a phone memory is the narrow place: half the samples, each of half the size where the graphics chip can draw to that.
  const slim = HANDHELD && renderer.extensions.has('EXT_color_buffer_float') && { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat };
  const image = target({ samples: HANDHELD ? 2 : 4, depthBuffer: true, resolveDepthBuffer: false, ...slim });
  const small = Array.from({ length: LEVELS }, () => target());
  const quad = new FullScreenQuad(), glow = { strength: 0.3, threshold: 1 }, threshold = { value: 1 };
  const uniforms = () => ({ tMap: { value: null }, uTexel: { value: new THREE.Vector2() } });

  // Four bilinear reads average sixteen pixels, so small bright details do not flicker.
  const FOUR = `vec4 four( float r ) { vec4 o = uTexel.xyxy * vec4( -r, -r, r, r );
    return 0.25 * ( texture2D( tMap, vUv + o.xy ) + texture2D( tMap, vUv + o.zy ) + texture2D( tMap, vUv + o.xw ) + texture2D( tMap, vUv + o.zw ) ); }`;
  const bright = pass({ ...uniforms(), uThreshold: threshold }, `uniform float uThreshold; ${FOUR}
    void main() { vec3 c = min( four( 1.0 ).rgb, vec3( 12.0 ) ); float v = dot( c, vec3( 0.299, 0.587, 0.114 ) ); gl_FragColor = vec4( c * smoothstep( uThreshold, uThreshold + 0.01, v ), 1.0 ); }`);
  const shrink = pass(uniforms(), `${FOUR} void main() { gl_FragColor = 0.5 * four( 1.0 ) + 0.5 * four( 0.5 ); }`);
  const widen = pass(uniforms(), `${FOUR} void main() { gl_FragColor = 0.5 * four( 1.0 ) + 0.5 * four( 0.5 ); }`,
    { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, transparent: true });

  const output = new OutputPass(); output.renderToScreen = true;
  output.uniforms.tGlow = output.material.uniforms.tGlow = { value: small[0].texture };
  output.uniforms.uGlow = output.material.uniforms.uGlow = { value: 0 };
  const read = 'gl_FragColor = texture2D( tDiffuse, vUv );';
  if (!output.material.fragmentShader.includes(read)) throw new Error('OutputPass changed: the glow cannot be added');
  output.material.fragmentShader = output.material.fragmentShader.replace('void main() {', 'uniform sampler2D tGlow; uniform float uGlow;\nvoid main() {').replace(read, `${read}
    gl_FragColor.rgb += texture2D( tGlow, vUv ).rgb * uGlow;
    vec2 fromCentre = vUv - 0.5; gl_FragColor.rgb *= 1.0 - 0.42 * smoothstep( 0.12, 0.62, dot( fromCentre, fromCentre ) );`);

  function draw(material, from, to) {
    material.uniforms.tMap.value = from.texture; material.uniforms.uTexel.value.set(1 / from.width, 1 / from.height);
    quad.material = material; renderer.setRenderTarget(to); quad.render(renderer);
  }
  function resize(width, height) {
    image.setSize(Math.round(width), Math.round(height));
    small.forEach((t, i) => t.setSize(Math.max(2, Math.round(width / 4 / 2 ** i)), Math.max(2, Math.round(height / 4 / 2 ** i))));
  }
  function render() {
    renderer.setRenderTarget(image); renderer.render(scene, camera);
    const autoClear = renderer.autoClear; renderer.autoClear = false; // each pass covers its target; widen adds to it
    threshold.value = glow.threshold;
    draw(bright, image, small[0]);
    for (let i = 1; i < LEVELS; i++) draw(shrink, small[i - 1], small[i]);
    for (let i = LEVELS - 1; i > 0; i--) draw(widen, small[i], small[i - 1]);
    output.uniforms.uGlow.value = glow.strength;
    output.render(renderer, null, image);
    renderer.autoClear = autoClear;
  }
  function dispose() { for (const t of [image, ...small, bright, shrink, widen, output, quad]) t.dispose(); }
  return { glow, resize, render, dispose };
}
