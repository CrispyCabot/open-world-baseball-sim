import { PIZZA_JOB } from '@owbs/shared';
import * as THREE from 'three';
import type { CityBuilding } from '../CityBuilding.js';
import { CURB_HEIGHT } from '../layout.js';
import type { RoadGraph } from '../streets/RoadGraph.js';
import type { Delivery } from './Delivery.js';

/** Steps out from a door, so the delivery spot is on the pavement in front of it. */
const DOORSTEP = 0.8;

/**
 * The Misters Pizza delivery job: picks a customer some way across town, plans the drive, and counts the pay down
 * from a price set by how far and twisty the route is.
 */
export class PizzaJob {
  hired = false;
  deliveries = 0;
  active: Delivery | null = null;

  constructor(
    private readonly graph: RoadGraph,
    private readonly customers: readonly CityBuilding[],
  ) {}

  get payout(): number {
    const delivery = this.active;
    if (!delivery) return 0;
    return Math.max(0, Math.round(delivery.start * (1 - delivery.elapsed / delivery.allowed)));
  }

  get secondsLeft(): number {
    const delivery = this.active;
    return delivery ? Math.max(0, delivery.allowed - delivery.elapsed) : 0;
  }

  /** Plans a delivery from the pizza shop's building; false when no customer could be reached. */
  start(shop: CityBuilding): boolean {
    const from = this.graph.curb(shop);
    if (!from) return false;
    const candidates = this.customers.filter((building) => {
      const distance = Math.hypot(building.door.x - shop.door.x, building.door.z - shop.door.z);
      return building !== shop && distance >= PIZZA_JOB.minMetres && distance <= PIZZA_JOB.maxMetres;
    });
    for (let attempt = 0; attempt < 12 && candidates.length; attempt++) {
      const customer = candidates[Math.floor(Math.random() * candidates.length)];
      const to = customer ? this.graph.curb(customer) : null;
      if (!customer || !to) continue;
      const nodes = this.graph.route(from.to, to.from);
      if (!nodes) continue;
      const route = [new THREE.Vector2(from.x, from.z), ...this.graph.lane(nodes), new THREE.Vector2(to.x, to.z)];
      let metres = 0;
      for (let n = 1; n < route.length; n++) metres += route[n - 1]?.distanceTo(route[n] ?? route[0] ?? new THREE.Vector2()) ?? 0;
      const turns = this.graph.turns(nodes);
      const north = customer.door.side === 'north';
      const start = Math.round((PIZZA_JOB.base + metres * PIZZA_JOB.perMetre + turns * PIZZA_JOB.perTurn) * (0.85 + Math.random() * 0.35));
      this.active = {
        door: new THREE.Vector3(customer.door.x, CURB_HEIGHT, customer.door.z + (north ? -DOORSTEP : DOORSTEP)),
        curb: new THREE.Vector2(to.x, to.z),
        route,
        metres,
        start,
        allowed: PIZZA_JOB.minSeconds + metres * PIZZA_JOB.secondsPerMetre,
        elapsed: 0,
        arrived: false,
        walking: null,
      };
      return true;
    }
    return false;
  }

  cancel() {
    this.active = null;
  }
}
