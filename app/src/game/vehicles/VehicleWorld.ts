/** What a vehicle needs from the world around it while it moves; crashes are worked out separately. */
export interface VehicleWorld {
  ground(x: number, z: number, y: number): number;
}
