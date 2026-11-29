import { CAR_MODELS, CLAIMABLE_VEHICLES, type CarLook, type CarModel, DEFAULT_CAR_LOOK, type OwnedCar, type OwnedCarModel } from '@owbs/shared';
import type { Fleet } from '../vehicles/Fleet.js';
import { vehicleSpec } from '../vehicles/kinds.js';
import type { Vehicle } from '../vehicles/Vehicle.js';
import type { VehicleKind, VehicleSpec } from '../vehicles/VehicleSpec.js';
import type { WaitingCar } from './WaitingCar.js';
import { dealerSpec } from './carSpecs.js';

function isDealerModel(model: OwnedCarModel): model is CarModel {
  return (CAR_MODELS as readonly string[]).includes(model);
}

export function ownedSpec(model: OwnedCarModel): VehicleSpec {
  return isDealerModel(model) ? dealerSpec(model) : vehicleSpec(model as VehicleKind);
}

/** What a vehicle would be saved as once it is the player's, or null for one that can never be (the special cars). */
export function ownedModel(vehicle: Vehicle): OwnedCarModel | null {
  const dealer = CAR_MODELS.find((model) => dealerSpec(model) === vehicle.spec);
  if (dealer) return dealer;
  const { kind } = vehicle.spec;
  return kind === 'starter' || (CLAIMABLE_VEHICLES as readonly string[]).includes(kind) ? (kind as OwnedCarModel) : null;
}

/**
 * The cars that are the player's, apart from the special cars: bought at the dealership, the starter car, and any parked
 * in an owned garage. Each keeps its fleet vehicle in the same order, so the save brings them back with the same ids.
 */
export class OwnedCars {
  readonly records: OwnedCar[] = [];
  private readonly vehicles: Vehicle[] = [];

  constructor(private readonly fleet: Fleet) {}

  owns(vehicle: Vehicle): boolean {
    return this.vehicles.includes(vehicle);
  }

  has(model: OwnedCarModel): boolean {
    return this.records.some((record) => record.model === model);
  }

  look(vehicle: Vehicle): CarLook | null {
    return this.records[this.vehicles.indexOf(vehicle)]?.look ?? null;
  }

  setLook(vehicle: Vehicle, look: CarLook) {
    const record = this.records[this.vehicles.indexOf(vehicle)];
    if (record) record.look = look;
  }

  modelOf(vehicle: Vehicle): OwnedCarModel | null {
    return this.records[this.vehicles.indexOf(vehicle)]?.model ?? null;
  }

  buy(model: OwnedCarModel, paint: string, x: number, z: number, heading: number): Vehicle {
    const vehicle = this.fleet.adopt(ownedSpec(model), paint, x, z, heading);
    this.records.push({ model, color: paint, look: { ...DEFAULT_CAR_LOOK }, fleet: null, lost: false });
    this.vehicles.push(vehicle);
    return vehicle;
  }

  /** Makes a vehicle parked in an owned garage the player's; false for one that cannot be owned this way. */
  claim(vehicle: Vehicle): boolean {
    const model = ownedModel(vehicle);
    if (!model || this.owns(vehicle)) return false;
    const id = this.fleet.idOf(vehicle);
    const seeded = id >= 0 && id < this.fleet.seeded;
    if (!seeded) this.fleet.keep(vehicle);
    this.records.push({ model, color: vehicle.paint, look: { ...vehicle.look }, fleet: seeded ? id : null, lost: false });
    this.vehicles.push(vehicle);
    return true;
  }

  /** Towed off the map: gone from the street, but the mechanic can buy the same car back. */
  lose(vehicle: Vehicle) {
    const record = this.records[this.vehicles.indexOf(vehicle)];
    if (record) record.lost = true;
  }

  /** Cars that are wrecked or were towed away, which a mechanic can bring back. */
  waiting(): WaitingCar[] {
    return this.records.flatMap((record, index) => {
      const vehicle = this.vehicles[index];
      return vehicle && (record.lost || vehicle.wrecked) ? [{ index, record, vehicle }] : [];
    });
  }

  /** Puts a waiting car back in a spot as good as new. */
  bringBack(index: number, x: number, z: number, heading: number): Vehicle | null {
    const record = this.records[index];
    const vehicle = this.vehicles[index];
    if (!record || !vehicle) return null;
    this.fleet.summon(vehicle, x, z, heading);
    vehicle.repair();
    record.lost = false;
    return vehicle;
  }

  state(): OwnedCar[] {
    return this.records.map((record) => ({ ...record, look: { ...record.look } }));
  }

  /** Cars that joined the fleet are made again in saved order, so their ids match the saved poses applied after this. */
  restore(saved: readonly OwnedCar[], x: number, z: number) {
    for (const record of saved) {
      const vehicle = record.fleet === null ? this.fleet.adopt(ownedSpec(record.model), record.color, x, z, 0, record.look) : this.fleet.byId(record.fleet);
      if (!vehicle) continue;
      vehicle.look = record.look;
      this.records.push({ ...record, look: { ...record.look } });
      this.vehicles.push(vehicle);
      if (record.lost) this.fleet.retire(vehicle);
    }
  }
}
