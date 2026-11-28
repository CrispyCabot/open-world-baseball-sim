import * as THREE from 'three';
import type { Player } from './Player.js';
import type { Rect } from './vehicles/Rect.js';
import { distanceToRect } from './vehicles/rectMath.js';
import type { Vehicle } from './vehicles/Vehicle.js';

/** A crash that changes the vehicle's speed by more than this (m/s) throws its rider off. */
const THROW_JOLT = 3;
const THROW_HOP = 3.5;
/** Further than this in one frame is a teleport, not a ride. */
const MAX_CARRY = 4;

function wrapAngle(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

function partUnder(vehicle: Vehicle, x: number, z: number): Rect {
  const trailer = vehicle.trailerRect;
  return trailer && distanceToRect(trailer, x, z) < distanceToRect(vehicle.cabRect, x, z) ? trailer : vehicle.cabRect;
}

/** Carries the player with the vehicle they stand on, and hands them its speed when they leave it. */
export class Ride {
  private vehicle: Vehicle | null = null;
  private part: Rect | null = null;
  private readonly from = { x: 0, y: 0, z: 0, heading: 0 };
  private readonly speed = new THREE.Vector3();
  private readonly point = new THREE.Vector2();

  get riding(): boolean {
    return this.vehicle !== null;
  }

  clear() {
    this.vehicle = null;
    this.part = null;
    this.speed.set(0, 0, 0);
  }

  /** Notes where the ridden part is before the vehicles move. */
  hold() {
    const { vehicle, part, from } = this;
    if (!vehicle || !part) return;
    from.x = part.x;
    from.z = part.z;
    from.y = vehicle.y;
    from.heading = part.heading;
    if (!vehicle.cruising) vehicle.jolt = 0;
  }

  /** Moves the player as far as the ridden part went since `hold`, or throws them off if it was hit hard. */
  carry(dt: number, player: Player, colliders: readonly THREE.Box3[]) {
    const { vehicle, part, from } = this;
    if (!vehicle || !part || dt <= 0) return;
    if (!player.onGround || !player.ground || !vehicle.colliders.includes(player.ground)) return;
    if (vehicle.jolt > THROW_JOLT) {
      player.drift.add(this.speed);
      player.velocity.y = Math.max(player.velocity.y, THROW_HOP);
      player.onGround = false;
      this.clear();
      return;
    }
    const turn = wrapAngle(part.heading - from.heading);
    const rx = player.position.x - from.x;
    const rz = player.position.z - from.z;
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    const dx = part.x + rx * c + rz * s - player.position.x;
    const dz = part.z - rx * s + rz * c - player.position.z;
    if (Math.hypot(dx, dz) > MAX_CARRY) {
      this.clear();
      return;
    }
    this.speed.set(dx / dt, 0, dz / dt);
    player.ride(dx, vehicle.y - from.y, dz, turn, colliders);
  }

  /** After the player has moved: finds what is underfoot now and swaps momentum between the old ride and the new. */
  land(player: Player, vehicles: readonly Vehicle[]) {
    const { x, z } = player.position;
    const ground = player.onGround ? player.ground : null;
    const next = ground ? (vehicles.find((vehicle) => this.owns(vehicle, ground, x, z)) ?? null) : null;
    if (next === this.vehicle) {
      if (next) this.part = partUnder(next, x, z);
      return;
    }
    if (this.vehicle) player.drift.add(this.speed);
    this.vehicle = next;
    this.part = next ? partUnder(next, x, z) : null;
    if (!next) return;
    const velocity = next.velocityAt(x - next.x, z - next.z, this.point);
    this.speed.set(velocity.x, 0, velocity.y);
    player.drift.sub(this.speed);
  }

  private owns(vehicle: Vehicle, box: THREE.Box3, x: number, z: number): boolean {
    const reach = vehicle.reach + 1;
    return Math.abs(vehicle.x - x) < reach && Math.abs(vehicle.z - z) < reach && vehicle.colliders.includes(box);
  }
}
