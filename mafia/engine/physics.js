// EL6 Engine — Rapier 3D physics (Apache-2.0, free) with a fixed timestep.
import * as THREE from 'three';
import * as RAPIER from './vendor/rapier.es.js';

export class PhysicsWorld {
  constructor(world, { gravity = -9.81, fixed = 1 / 60 } = {}) {
    this.RAPIER = RAPIER;
    this.world = world;
    this.fixed = fixed;
    this.acc = 0;
    this.bodies = [];
  }

  static async create({ gravity = -9.81, fixed = 1 / 60 } = {}) {
    await RAPIER.init();
    const world = new RAPIER.World({ x: 0, y: gravity, z: 0 });
    return new PhysicsWorld(world, { gravity, fixed });
  }

  // Static box collider from a mesh's world-space bounding box.
  addStaticBox(mesh, { friction = 0.9 } = {}) {
    const bb = new THREE.Box3().setFromObject(mesh);
    const size = bb.getSize(new THREE.Vector3());
    const center = bb.getCenter(new THREE.Vector3());
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(center.x, center.y, center.z)
    );
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(Math.max(size.x, 0.01) / 2, Math.max(size.y, 0.01) / 2, Math.max(size.z, 0.01) / 2).setFriction(friction),
      body
    );
    return body;
  }

  // Dynamic body driven by Rapier, written back to the Object3D every step.
  addDynamic(mesh, { mass = 1, shape = 'box', halfExtents = null, restitution = 0.2 } = {}) {
    const p = mesh.getWorldPosition(new THREE.Vector3());
    const q = mesh.getWorldQuaternion(new THREE.Quaternion());
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x, p.y, p.z).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
    );
    let desc;
    if (shape === 'ball') {
      const bb = new THREE.Box3().setFromObject(mesh);
      const s = bb.getSize(new THREE.Vector3());
      desc = RAPIER.ColliderDesc.ball(Math.max(s.x, s.y, s.z) / 2);
    } else {
      let he = halfExtents;
      if (!he) {
        const bb = new THREE.Box3().setFromObject(mesh);
        const s = bb.getSize(new THREE.Vector3());
        he = [s.x / 2, s.y / 2, s.z / 2];
      }
      desc = RAPIER.ColliderDesc.cuboid(Math.max(he[0], 0.01), Math.max(he[1], 0.01), Math.max(he[2], 0.01));
    }
    this.world.createCollider(desc.setRestitution(restitution).setDensity(mass), body);
    this.bodies.push({ body, mesh });
    return body;
  }

  step(dt) {
    this.acc += Math.min(dt, 0.1);
    let steps = 0;
    while (this.acc >= this.fixed && steps < 5) {
      this.world.step();
      this.acc -= this.fixed;
      steps++;
    }
    for (const b of this.bodies) {
      const t = b.body.translation();
      const r = b.body.rotation();
      b.mesh.position.set(t.x, t.y, t.z);
      b.mesh.quaternion.set(r.x, r.y, r.z, r.w);
    }
    return steps;
  }
}
