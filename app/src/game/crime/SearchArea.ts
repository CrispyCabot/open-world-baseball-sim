/** Where the police are looking for a player they have lost track of: round the last known spot, out to radius metres. */
export interface SearchArea {
  x: number;
  z: number;
  radius: number;
}
