import * as THREE from 'three';
import { Avatar } from '../Avatar.js';
import type { ColliderGrid } from '../ColliderGrid.js';
import { clearLine } from '../crime/lineOfSight.js';

const SCOUT_LOOK = { skin: '#c68e6a', hair: '#5a4632', hairStyle: 'short', facialHair: 'none', shirt: '#e8e2d2', pants: '#2a2f3a', shoes: '#3a2a20', cap: true, capColor: '#7a1f2b' } as const;
const WALK = 1.6;
const REACH = 1.7;
const STARTS = [8, 6, 4, 2.5];
const HEADINGS = 16;
const LEAVE_SECONDS = 6;

/** The scout's figure: walks up to the player from a spot nearby with a clear line, waits for an answer, then walks off. */
export class ScoutNpc {
  readonly group = new THREE.Group();
  private readonly avatar = new Avatar();
  private phase: 'off' | 'coming' | 'waiting' | 'leaving' = 'off';
  private leaving = 0;

  constructor(private readonly grid: ColliderGrid) {
    this.avatar.setAppearance({ ...SCOUT_LOOK });
    this.avatar.root.visible = false;
    this.group.add(this.avatar.root);
  }

  /** Starts the walk from the farthest clear spot round the player; false when none is clear. */
  come(player: THREE.Vector3): boolean {
    for (const reach of STARTS) {
      const turn = Math.random() * Math.PI * 2;
      for (let n = 0; n < HEADINGS; n++) {
        const angle = turn + (n / HEADINGS) * Math.PI * 2;
        const x = player.x + Math.sin(angle) * reach;
        const z = player.z + Math.cos(angle) * reach;
        if (!clearLine(this.grid, x, z, player.x, player.z)) continue;
        this.avatar.root.position.set(x, player.y, z);
        this.avatar.root.visible = true;
        this.phase = 'coming';
        return true;
      }
    }
    return false;
  }

  /** Walks away, then is gone. */
  leave() {
    if (this.phase === 'off') return;
    this.phase = 'leaving';
    this.leaving = LEAVE_SECONDS;
  }

  hide() {
    this.phase = 'off';
    this.avatar.root.visible = false;
  }

  /** Moves the scout a frame; true on the frame they reach the player. */
  update(dt: number, player: THREE.Vector3): boolean {
    if (this.phase === 'off') return false;
    const { root } = this.avatar;
    const dx = player.x - root.position.x;
    const dz = player.z - root.position.z;
    const distance = Math.hypot(dx, dz);
    let speed = 0;
    if (this.phase === 'coming' || this.phase === 'waiting') {
      root.rotation.y = Math.atan2(dx, dz);
      if (this.phase === 'coming' && distance > REACH) {
        const step = Math.min(distance - REACH, WALK * dt);
        root.position.x += (dx / distance) * step;
        root.position.z += (dz / distance) * step;
        root.position.y += (player.y - root.position.y) * Math.min(1, dt * 4);
        speed = WALK;
      } else if (this.phase === 'coming') {
        this.phase = 'waiting';
        this.avatar.update(dt, 0, false, false);
        return true;
      }
    } else {
      root.rotation.y = Math.atan2(-dx, -dz);
      root.position.x -= (dx / Math.max(distance, 0.01)) * WALK * dt;
      root.position.z -= (dz / Math.max(distance, 0.01)) * WALK * dt;
      speed = WALK;
      this.leaving -= dt;
      if (this.leaving <= 0) this.hide();
    }
    this.avatar.update(dt, speed, false, false);
    return false;
  }
}
