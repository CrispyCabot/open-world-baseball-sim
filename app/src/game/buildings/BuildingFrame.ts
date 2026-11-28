/** A building's own axes: origin at the foot of its door face, local x along that face and local z into the building. */
export interface BuildingFrame {
  x: number;
  z: number;
  /** World rotation about y that turns local +z (into the building) into world space; a multiple of a right angle. */
  heading: number;
  /** Span along the door face. */
  width: number;
  /** Depth from the door face to the back wall. */
  depth: number;
  /** World y of the ground floor. */
  base: number;
  height: number;
}
