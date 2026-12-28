import { POI_KIND_LIST, POI_KINDS } from '../../game/worldmap/poiKinds.js';
import { list, text } from '../blocks.js';
import { keyFor } from '../format.js';
import type { WikiArticle } from '../WikiArticle.js';
import type { WikiContext } from '../WikiContext.js';

export function mapArticle({ controls, touch }: WikiContext): WikiArticle {
  const legend = [...new Set(POI_KIND_LIST.map((kind) => POI_KINDS[kind].name))];
  const open = touch ? 'the Map chip' : `${keyFor(controls, 'map')} (or the Map chip)`;
  return {
    id: 'map',
    title: 'Map, waypoints and minimap',
    group: 'City',
    summary: 'The minimap, the full city map, waypoints and the route to them.',
    keywords: ['minimap', 'city map', 'waypoint', 'route', 'navigation', 'directions', 'gps', 'legend', 'pin', 'tow truck', 'race'],
    sections: [
      {
        title: 'Minimap',
        blocks: [
          text(`The round minimap at the top right turns with the camera, with north, east, south and west round its rim, your arrow in the middle and every vehicle nearby. ${touch ? 'The Minimap chip' : `${keyFor(controls, 'minimap')} or the Minimap chip`} hides or shows it. While a destination is set it draws the route ahead and pins the destination, at the rim when it is out of range.`),
          text('Street race starters show as red flag icons, kept upright and on the rim when they are out of range, so you can always find a race.'),
          text('Tow trucks flash as amber dots, so you can follow them at work; one on its way to a wreck or carrying one away stays on the rim when it is out of range. A grey dot is a truck knocked out in a crash.'),
        ],
      },
      {
        title: 'City map',
        blocks: [
          text(`${open} opens a full-screen map of the whole city and pauses the game. The same key, Esc or Close goes back to play.`),
          list(
            touch ? 'Drag to pan and pinch to zoom.' : 'Drag to pan; the wheel zooms about the pointer.',
            'The + and - buttons zoom about the center, and Recenter goes back to you.',
            'The legend turns each kind of place on and off while the map is open.',
            'Icons and labels appear as you zoom in. Places on different floors of one building stack in a column, top floor first.',
            'Every tow truck out shows as an amber truck, with whether it is passing through, on its way to a wreck, towing one away or knocked out. The map shows them where they were when it opened.',
          ),
          text(`Places marked: ${legend.join(', ')}. Places you own carry a green badge, and the ballpark shows its price until you buy it.`),
        ],
      },
      {
        title: 'Waypoints and routes',
        blocks: [
          list(
            'Tap or click a place on the map to set a waypoint there, with its name.',
            'Tap or click anywhere else inside the city wall for a plain waypoint.',
            'Tap or click the pin again to clear it.',
          ),
          text('The route follows the roads with the fewest turns. It shows in violet on both maps and as chevrons on the road ahead of you, with a tall violet beam over the destination. The top bar shows where you are going and how far is left. Leave the route and it plans again from where you are; get there and the waypoint clears itself with an "Arrived" note.'),
          text('A pizza delivery sets its own destination and replaces any waypoint. Waypoints are not saved.'),
        ],
      },
    ],
    related: ['city', 'pizza', 'controls'],
  };
}
