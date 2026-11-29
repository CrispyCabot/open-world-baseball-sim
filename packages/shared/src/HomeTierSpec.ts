/** One home tier: its name, what it costs as a share of the home's price and how many parking spots its garage marks. */
export interface HomeTierSpec {
  name: string;
  share: number;
  spots: number;
  blurb: string;
}
