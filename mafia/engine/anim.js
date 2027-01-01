// EL6 Engine — animation state machine: states, crossfade blending, one-shot events.
import * as THREE from 'three';

export class AnimationFSM {
  constructor(mixer, { fade = 0.25 } = {}) {
    this.mixer = mixer;
    this.fade = fade;
    this.states = new Map();
    this.current = null;
    this.currentName = null;
    this.listeners = new Map();
  }

  // state: { clip, loop, speed, fade, onEnter, onExit }
  add(name, clip, opts = {}) {
    const action = this.mixer.clipAction(clip);
    action.setLoop(opts.loop === undefined ? THREE.LoopRepeat : opts.loop, opts.repetitions || Infinity);
    action.clampWhenFinished = !!opts.clamp;
    action.enabled = true;
    action.setEffectiveWeight(0);
    this.states.set(name, { name, action, opts, weight: 0 });
    return this;
  }

  on(event, fn) { this.listeners.set(event, fn); return this; }

  play(name, { fade = this.fade, restart = false } = {}) {
    const next = this.states.get(name);
    if (!next) return null;
    if (this.currentName === name && !restart) return next.action;
    const prev = this.current;
    next.action.enabled = true;
    next.action.setEffectiveTimeScale(next.opts.speed || 1);
    next.action.setEffectiveWeight(1);
    if (prev && prev !== next && fade > 0) {
      next.action.reset().play();
      prev.action.crossFadeTo(next.action, fade, false);
    } else {
      if (restart) next.action.reset();
      next.action.play();
      if (prev && prev !== next) prev.action.stop();
    }
    if (prev && prev.opts.onExit) prev.opts.onExit(prev);
    if (next.opts.onEnter) next.opts.onEnter(next);
    this.current = next;
    this.currentName = name;
    return next.action;
  }

  // weighted blend of several states (additive layers, e.g. aim + walk)
  blend(list) {
    for (const { name, weight } of list) {
      const s = this.states.get(name);
      if (!s) continue;
      s.action.enabled = true;
      if (!s.action.isRunning()) s.action.play();
      s.action.setEffectiveWeight(weight);
    }
  }

  get(name) { return this.states.get(name); }
  update(dt) { this.mixer.update(dt); }
  dispose() { this.mixer.stopAllAction(); }
}
