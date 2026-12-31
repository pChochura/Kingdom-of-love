// How many pixels the picture has: fewer where the graphics are slow, and as many as possible again when they are not.
import * as THREE from 'three';
import { HANDHELD } from './kit.js';
import { createPicture } from './picture.js';

/** The final picture and how many pixels it has. */
export function addResolution(world) {
  const { renderer, scene, camera, small, dots, stars, flies, air } = world;
  const picture = createPicture(renderer, scene, camera);
  // On slow graphics the picture is drawn at a lower resolution; the interface stays sharp.
  world.saving = false; let quality = 1, wide = 4, high = 4, frames = 0, since = 0;
  function resize(width, height) {
    wide = width; high = height; frames = 0;
    // At most about three million pixels, whatever the screen claims; far fewer where they would warm somebody's hand.
    const ratio = quality * (world.saving ? 0.75 : 1) * Math.min(renderer.getPixelRatio(), HANDHELD ? 1.5 : small ? 1.75 : 2, Math.sqrt((HANDHELD ? 1.6e6 : 3e6) / Math.max(width * height, 1)));
    picture.resize(width * ratio, height * ratio);
    dots.uniforms.uScale.value = ratio * height / 900;
    stars.material.uniforms.uScale.value = Math.max(1, ratio); flies.material.uniforms.uScale.value = air.material.uniforms.uScale.value = ratio * height / 900;
  }
  const view = renderer.getSize(new THREE.Vector2()); resize(view.x, view.y);
  // A lower resolution is a last resort: it has to help, it has a floor, and it is taken back when things run well.
  const LOWEST = 0.7, reached = new Map(); // pace -> the speed it gets at best, where fewer pixels did not help
  world.shadowAt = 0; let pace = 60, drawn = 0, trial = null, slowAt = 0, slowPace = 0, patience = 30000;
  const setQuality = q => { quality = q; resize(wide, high); };
  function watchSpeed(rate) {
    if (world.saving) return; // already drawn with fewer pixels
    const now = performance.now(), hoped = Math.min(60, rate), paused = now - drawn > 250;
    drawn = now;
    if (frames === 0 || hoped !== pace || paused) { frames = 1; since = now; pace = hoped; return; } // just started, another pace, or nothing was drawn for a while
    if (frames++ < 120) return;
    const fps = 120000 / (now - since);
    frames = 0;
    if (trial) {
      if (trial.pace !== pace) return;
      const { fps: before, quality: sharper } = trial; trial = null;
      if (fps < before * 1.08) { reached.set(pace, fps); setQuality(sharper); return; } // something else holds it back, such as a phone's low power mode
    }
    if (fps > (reached.get(pace) ?? pace) * 1.15) reached.delete(pace); // whatever held it back is gone
    if (fps < (reached.get(pace) ?? pace) * 0.87) {
      slowAt = now; slowPace = pace;
      if (quality * 0.85 > LOWEST) { trial = { pace, fps, quality }; setQuality(quality * 0.85); }
    } else if (quality < 1 && pace >= slowPace && now - slowAt > patience) { patience *= 2; slowAt = now; setQuality(Math.min(1, quality / 0.85)); } // each new try waits longer
  }
  /** Battery saver: fewer pixels and slower shadows. The caller also draws fewer pictures. */
  function setSaving(on) { world.saving = on; trial = null; setQuality(1); }
  Object.assign(world, { picture, resize, watchSpeed, setSaving });
}
