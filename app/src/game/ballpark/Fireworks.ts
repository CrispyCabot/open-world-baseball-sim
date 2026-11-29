import * as THREE from 'three';

const PER_BURST = 140;
const LIFE = 2.2;
const COLORS = ['#f2c14e', '#e8553e', '#6fb39d', '#7aa7ff', '#ffffff', '#ff7ad9'];

interface Burst {
  points: THREE.Points;
  velocities: Float32Array;
  age: number;
  delay: number;
}

/** Bursts of coloured sparks that fall and fade, for a home run. */
export class Fireworks {
  readonly group = new THREE.Group();
  private readonly bursts: Burst[] = [];

  launch(centers: THREE.Vector3[]) {
    centers.forEach((center, index) => {
      const positions = new Float32Array(PER_BURST * 3);
      const velocities = new Float32Array(PER_BURST * 3);
      const colors = new Float32Array(PER_BURST * 3);
      const base = new THREE.Color(COLORS[Math.floor(Math.random() * COLORS.length)]);
      const accent = new THREE.Color(COLORS[Math.floor(Math.random() * COLORS.length)]);
      const direction = new THREE.Vector3();
      for (let n = 0; n < PER_BURST; n++) {
        center.toArray(positions, n * 3);
        direction.randomDirection().multiplyScalar(7 + Math.random() * 7);
        direction.toArray(velocities, n * 3);
        (n % 3 === 0 ? accent : base).toArray(colors, n * 3);
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      const material = new THREE.PointsMaterial({
        size: 0.9,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      });
      const points = new THREE.Points(geometry, material);
      points.visible = false;
      points.frustumCulled = false;
      this.group.add(points);
      this.bursts.push({ points, velocities, age: 0, delay: index * 0.3 });
    });
  }

  update(dt: number) {
    for (let b = this.bursts.length - 1; b >= 0; b--) {
      const burst = this.bursts[b];
      if (!burst) continue;
      if (burst.delay > 0) {
        burst.delay -= dt;
        continue;
      }
      burst.points.visible = true;
      burst.age += dt;
      const position = burst.points.geometry.getAttribute('position') as THREE.BufferAttribute;
      const array = position.array as Float32Array;
      const v = burst.velocities;
      for (let n = 0; n < PER_BURST; n++) {
        const i = n * 3;
        v[i + 1] = (v[i + 1] ?? 0) - 5 * dt;
        for (let axis = 0; axis < 3; axis++) {
          v[i + axis] = (v[i + axis] ?? 0) * (1 - 1.2 * dt);
          array[i + axis] = (array[i + axis] ?? 0) + (v[i + axis] ?? 0) * dt;
        }
      }
      position.needsUpdate = true;
      (burst.points.material as THREE.PointsMaterial).opacity = Math.max(0, 1 - burst.age / LIFE);
      if (burst.age > LIFE) {
        burst.points.geometry.dispose();
        (burst.points.material as THREE.Material).dispose();
        burst.points.removeFromParent();
        this.bursts.splice(b, 1);
      }
    }
  }
}
