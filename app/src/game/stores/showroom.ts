import { CAR_MODELS, type CarLook, DEFAULT_CAR_LOOK } from '@owbs/shared';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BuildingPlan } from '../buildings/BuildingPlan.js';
import { ceilingLights, plant } from '../buildings/decor.js';
import { SHELL_WALL } from '../buildings/planning.js';
import { frameGroup, localBox } from '../buildings/frame.js';
import { hashString } from '../buildings/hash.js';
import type { InteriorBuilder } from '../buildings/InteriorBuilder.js';
import { interiorGlow, interiorPaint } from '../buildings/interiorMaterials.js';
import { type Layer, layerMeshes, staticGeometry } from '../vehicles/model.js';
import type { VehicleSpec } from '../vehicles/VehicleSpec.js';
import { CAR_COLORS, dealerSpec } from './carSpecs.js';
import { TIER_THEMES } from './themes.js';

/** The paint a showroom car in this slot wears, the same for the same stock. */
export function showroomPaint(storeId: string, slot: number, generation: number): string {
  return CAR_COLORS[hashString(`${storeId}:${slot}:${generation}:paint`) % CAR_COLORS.length] ?? '#c8423a';
}

/** The dealership's floor, lane markings, plinths under every bay, banners and a counter by the door. */
export function dressShowroom(builder: InteriorBuilder, plan: BuildingPlan, tier: number) {
  const store = plan.showroom;
  if (!store) return;
  const theme = TIER_THEMES[tier] ?? TIER_THEMES[0];
  if (!theme) return;
  const { width, depth, base, height } = plan.frame;
  const half = width / 2 - SHELL_WALL;
  const y = base;
  const top = base + height - 0.3;
  builder.floor(interiorPaint(tier >= 2 ? '#f1eee8' : '#d8d4ca', 0.2, 0.1, 0.22), -half, half, SHELL_WALL, depth - SHELL_WALL, y + 0.01);
  builder.floor(interiorPaint('#f1eee8', 0.9, 0, 0.3), -half, half, SHELL_WALL, depth - SHELL_WALL, Math.min(top, y + 6), true);
  builder.solid(-half, half, Math.min(top, y + 6), Math.min(top, y + 6) + 0.1, SHELL_WALL, depth - SHELL_WALL);
  const lane = interiorPaint('#5b5f63', 0.6, 0, 0.2);
  builder.block(lane, -1.7, 1.7, y + 0.012, y + 0.02, SHELL_WALL, depth - SHELL_WALL, false);
  const plinth = interiorPaint(theme.trim, 0.3, 0.6, theme.glow);
  for (const slot of store.slots) {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.6, 0.06, 24), plinth);
    builder.place(disc, slot.s, y + 0.04, slot.v);
  }
  const banner = interiorGlow('#c8423a');
  for (const side of [-1, 1]) {
    for (let v = 3; v < depth - 2; v += 6) builder.block(banner, side * half - (side > 0 ? 0.05 : -0.01), side * half - (side > 0 ? 0.01 : -0.05), y + 3.2, y + 4.6, v - 0.6, v + 0.6, false);
  }
  const { s, v } = store.counter;
  builder.block(interiorPaint(theme.counter, 0.4, 0.3, theme.glow), s - 0.7, s + 0.7, y, y + 1.0, v - 0.35, v + 0.35);
  builder.block(interiorPaint('#2a2b2e', 0.5, 0.3), s - 0.25, s + 0.2, y + 1.0, y + 1.3, v - 0.12, v + 0.12, false);
  plant(builder, half - 0.6, SHELL_WALL + 0.6, y, 1.2);
  ceilingLights(builder, 0, SHELL_WALL + 1, depth - SHELL_WALL - 1, Math.min(top, y + 6), 5);
  for (const side of [-1, 1]) ceilingLights(builder, side * (half / 2 + 1), SHELL_WALL + 1, depth - SHELL_WALL - 1, Math.min(top, y + 6), 5);
}

/** The cars on show, one per filled bay, merged into one mesh per vehicle layer; colliders keep the player from walking through. */
export function showroomCars(plan: BuildingPlan, models: readonly (number | null)[], generation: (slot: number) => number): { group: THREE.Group; colliders: THREE.Box3[] } {
  const group = frameGroup(plan.frame);
  const colliders: THREE.Box3[] = [];
  const store = plan.showroom;
  if (!store) return { group, colliders };
  const parts = new Map<Layer, THREE.BufferGeometry[]>();
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  store.slots.forEach((slot, index) => {
    const model = CAR_MODELS[models[index] ?? -1];
    if (!model) return;
    const spec = dealerSpec(model);
    const layers = staticGeometry(spec, showroomPaint(store.id, index, generation(index)), DEFAULT_CAR_LOOK, 'full');
    matrix.compose(new THREE.Vector3(slot.s, plan.frame.base + 0.07, slot.v), turn.setFromAxisAngle(up, slot.heading), new THREE.Vector3(1, 1, 1));
    colliders.push(localBox(plan.frame, slot.s - spec.width / 2, slot.s + spec.width / 2, plan.frame.base, plan.frame.base + 1.4, slot.v - spec.length / 2, slot.v + spec.length / 2));
    for (const [layer, geometry] of Object.entries(layers) as [Layer, THREE.BufferGeometry][]) {
      geometry.applyMatrix4(matrix);
      parts.set(layer, [...(parts.get(layer) ?? []), geometry]);
    }
  });
  const merged: Partial<Record<Layer, THREE.BufferGeometry>> = {};
  for (const [layer, list] of parts) {
    const geometry = mergeGeometries(list);
    for (const part of list) part.dispose();
    if (geometry) merged[layer] = geometry;
  }
  for (const mesh of layerMeshes(merged)) {
    mesh.castShadow = false;
    group.add(mesh);
  }
  return { group, colliders };
}

const BEAM = new THREE.MeshBasicMaterial({ color: '#fff4d6', transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });

/** The main display: a glowing plinth, a turntable that spin turns, the car merged per layer on it and a fake spotlight beam. */
export function showroomDisplay(plan: BuildingPlan, spec: VehicleSpec, tier: number, look: CarLook): { group: THREE.Group; spin: THREE.Group; colliders: THREE.Box3[] } | null {
  const display = plan.display;
  const theme = TIER_THEMES[tier] ?? TIER_THEMES[0];
  if (!display || !theme) return null;
  const { s, v, radius } = display;
  const y = plan.frame.base;
  const group = frameGroup(plan.frame);
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius + 0.1, 0.22, 40), interiorPaint(theme.trim, 0.25, 0.7, theme.glow + 0.4));
  plinth.position.set(s, y + 0.11, v);
  const spin = new THREE.Group();
  spin.position.set(s, y + 0.22, v);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(radius - 0.15, radius - 0.15, 0.04, 40), interiorPaint('#1d1f23', 0.15, 0.6));
  top.position.y = 0.02;
  spin.add(top);
  for (const mesh of layerMeshes(staticGeometry(spec, spec.colors[0] ?? '#9fe01f', look, 'full'), look.finish)) {
    mesh.position.y = 0.04;
    mesh.castShadow = false;
    spin.add(mesh);
  }
  const height = Math.min(plan.frame.height - 0.3, 6);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, radius * 0.95, height - 0.3, 32, 1, true), BEAM);
  beam.position.set(s, y + 0.3 + (height - 0.3) / 2, v);
  group.add(plinth, spin, beam);
  const colliders = [localBox(plan.frame, s - radius, s + radius, y, y + 1.4, v - radius, v + radius)];
  return { group, spin, colliders };
}
