/** How the map draws one kind of point of interest. */
export interface PoiStyle {
  /** The kind's name in the legend. */
  name: string;
  colour: string;
  /** An SVG path in a 24 by 24 box, filled white with the even-odd rule inside the coloured disc. */
  icon: string;
  /** Map pixels per metre at which the icon, then its label, start to show; 0 shows it at any zoom. */
  iconScale: number;
  labelScale: number;
}
