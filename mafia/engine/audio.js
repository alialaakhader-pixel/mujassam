// EL6 Engine — spatial audio: listener on the camera, positional sources with distance model.
import * as THREE from 'three';

export class SpatialAudio {
  constructor(camera, { refDistance = 1.2, rolloff = 1.4, maxDistance = 30 } = {}) {
    this.listener = new THREE.AudioListener();
    camera.add(this.listener);
    this.camera = camera;
    this.refDistance = refDistance;
    this.rolloff = rolloff;
    this.maxDistance = maxDistance;
    this.loader = new THREE.AudioLoader();
    this.sources = [];
  }

  // Attach a positional sound to an Object3D (a player, a candle, a gun).
  attach(parent, url, { loop = false, volume = 1, autoplay = true } = {}) {
    const sound = new THREE.PositionalAudio(this.listener);
    sound.setRefDistance(this.refDistance);
    sound.setRolloffFactor(this.rolloff);
    sound.setDistanceModel('exponential');
    sound.setMaxDistance(this.maxDistance);
    sound.setLoop(loop);
    sound.setVolume(volume);
    parent.add(sound);
    this.sources.push({ sound, url });
    if (url) {
      this.loader.load(url, buf => {
        sound.setBuffer(buf);
        if (autoplay) sound.play();
      }, undefined, () => {});
    }
    return sound;
  }

  // One-shot at a world position, freed when it ends.
  playAt(scene, buffer, position, { volume = 1 } = {}) {
    const holder = new THREE.Object3D();
    holder.position.copy(position);
    scene.add(holder);
    const sound = new THREE.PositionalAudio(this.listener);
    sound.setRefDistance(this.refDistance);
    sound.setRolloffFactor(this.rolloff);
    sound.setBuffer(buffer);
    sound.setVolume(volume);
    holder.add(sound);
    sound.onEnded = () => { try { holder.remove(sound); scene.remove(holder); } catch (e) {} };
    sound.play();
    return sound;
  }

  // Muffle a source behind walls: simple low-pass by distance to a blocker.
  occlude(sound, occluded) {
    if (!sound || !sound.filters) return;
    if (occluded && !sound.userData_occluded) {
      const f = sound.context.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = 700;
      sound.setFilter(f); sound.userData_occluded = true;
    } else if (!occluded && sound.userData_occluded) {
      sound.setFilter(null); sound.userData_occluded = false;
    }
  }
}
