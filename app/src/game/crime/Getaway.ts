import * as THREE from 'three';
import type { Area } from '../Area.js';
import { Avatar } from '../Avatar.js';
import type { BuildingRecord } from '../buildings/BuildingRecord.js';
import { frameOf, toWorld } from '../buildings/frame.js';
import { blockedAreas } from '../buildings/registry.js';
import { CURB_HEIGHT } from '../layout.js';
import type { GroundPoint } from '../navigation/GroundPoint.js';
import type { GetawaySpot } from './GetawaySpot.js';

const SPOTS = 4;
/** Metres a getaway spot keeps from the police station, and from ground the ballpark can grow over. */
const FROM_STATION = 120;
const FROM_BALLPARK = 25;
const WALK_REACH = 2.2;
const DRIVE_REACH = 9;
const CONTACT_LOOK = { skin: '#a8714f', hair: '#16120f', hairStyle: 'short', facialHair: 'stubble', shirt: '#2e3a2c', pants: '#1c1f22', shoes: '#26282b', cap: true, capColor: '#3c2a1c' } as const;

function outside(x: number, z: number, area: Area): number {
  return Math.hypot(Math.max(area.x0 - x, 0, x - area.x1), Math.max(area.z0 - z, 0, z - area.z1));
}

/** The pavement beside a plain building's door: deterministic, so every load of a city finds the same spots. */
function spotAt(record: BuildingRecord): GetawaySpot {
  const frame = frameOf(record.building);
  const at = toWorld(frame, Math.min(1.8, frame.width / 2 - 0.5), -1.8);
  return { id: record.id, x: at.x, z: at.z, heading: frame.heading + Math.PI };
}

/**
 * A few spots spread over the city, each as far as it can be from the station and from the others, on plain buildings
 * off every plot and clear of the ground the ballpark grows into.
 */
export function getawaySpots(records: readonly BuildingRecord[], station: GroundPoint | null): GetawaySpot[] {
  const blocked = blockedAreas();
  const plain = records
    .filter((record) => record.usable && record.plot === null && record.role === 'plain')
    .map(spotAt)
    .filter((spot) => blocked.every((area) => outside(spot.x, spot.z, area) >= FROM_BALLPARK))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const away = (spot: GetawaySpot) => (station ? Math.hypot(spot.x - station.x, spot.z - station.z) : Infinity);
  const far = plain.filter((spot) => away(spot) >= FROM_STATION);
  const pool = far.length ? far : plain;
  const chosen: GetawaySpot[] = [];
  while (chosen.length < SPOTS && chosen.length < pool.length) {
    let best: GetawaySpot | null = null;
    let bestGap = -1;
    for (const spot of pool) {
      if (chosen.includes(spot)) continue;
      const gap = Math.min(away(spot), ...chosen.map((other) => Math.hypot(spot.x - other.x, spot.z - other.z)));
      if (gap > bestGap) {
        best = spot;
        bestGap = gap;
      }
    }
    if (!best) break;
    chosen.push(best);
  }
  return chosen;
}

/** The contact who waits at the nearest getaway spot while a player with no home has lost the police. */
export class Getaway {
  readonly group = new THREE.Group();
  private readonly contact = new Avatar();
  private spot: GetawaySpot | null = null;

  constructor(readonly spots: readonly GetawaySpot[]) {
    this.contact.setAppearance({ ...CONTACT_LOOK });
    this.contact.root.visible = false;
    this.group.add(this.contact.root);
  }

  get active(): GetawaySpot | null {
    return this.spot;
  }

  /** Opens the spot nearest the player; false when one was already open or there is none. */
  open(x: number, z: number): boolean {
    if (this.spot) return false;
    const nearest = [...this.spots].sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
    if (!nearest) return false;
    this.spot = nearest;
    this.contact.root.position.set(nearest.x, CURB_HEIGHT, nearest.z);
    this.contact.root.rotation.y = nearest.heading;
    this.contact.root.visible = true;
    return true;
  }

  /** Closes the open spot; false when none was open. */
  close(): boolean {
    if (!this.spot) return false;
    this.spot = null;
    this.contact.root.visible = false;
    return true;
  }

  /** True when the player is close enough to deal: on foot beside the contact, or pulled up at the curb in front. */
  reaches(x: number, z: number, driving: boolean): boolean {
    const spot = this.spot;
    return !!spot && Math.hypot(spot.x - x, spot.z - z) <= (driving ? DRIVE_REACH : WALK_REACH);
  }

  update(dt: number) {
    if (this.spot) this.contact.update(dt, 0, false, false);
  }
}
