import * as THREE from 'three';
import { Avatar } from '../Avatar.js';
import type { BuildingRecord } from '../buildings/BuildingRecord.js';
import type { PavementSpot } from '../buildings/PavementSpot.js';
import { pavementSpots, spreadSpots } from '../buildings/pavementSpots.js';
import { CURB_HEIGHT } from '../layout.js';
import type { GroundPoint } from '../navigation/GroundPoint.js';

const SPOTS = 4;
/** Metres a getaway spot keeps from the police station. */
const FROM_STATION = 120;
const WALK_REACH = 2.2;
const DRIVE_REACH = 9;
const CONTACT_LOOK = { skin: '#a8714f', hair: '#16120f', hairStyle: 'short', facialHair: 'stubble', shirt: '#2e3a2c', pants: '#1c1f22', shoes: '#26282b', cap: true, capColor: '#3c2a1c' } as const;

/**
 * A few spots spread over the city, each as far as it can be from the station and from the others, on plain buildings
 * off every plot and clear of the ground the ballpark grows into.
 */
export function getawaySpots(records: readonly BuildingRecord[], station: GroundPoint | null): PavementSpot[] {
  const plain = pavementSpots(records);
  const away = (spot: PavementSpot) => (station ? Math.hypot(spot.x - station.x, spot.z - station.z) : Infinity);
  const far = plain.filter((spot) => away(spot) >= FROM_STATION);
  return spreadSpots(far.length ? far : plain, SPOTS, away);
}

/** The contact who waits at the nearest getaway spot while a player with no home has lost the police. */
export class Getaway {
  readonly group = new THREE.Group();
  private readonly contact = new Avatar();
  private spot: PavementSpot | null = null;

  constructor(readonly spots: readonly PavementSpot[]) {
    this.contact.setAppearance({ ...CONTACT_LOOK });
    this.contact.root.visible = false;
    this.group.add(this.contact.root);
  }

  get active(): PavementSpot | null {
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
