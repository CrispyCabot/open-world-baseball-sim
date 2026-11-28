import * as THREE from 'three';
import { Ballpark } from '../ballpark/Ballpark.js';
import { City } from '../City.js';
import { Economy } from '../Economy.js';
import { CITY_HALF } from '../layout.js';
import { Fleet } from '../vehicles/Fleet.js';
import type { OverviewScene } from './OverviewScene.js';

const EDGE = CITY_HALF + 1;

/** The city every new game starts in, with its ballpark and parked vehicles, and no player or traffic. */
export function baseCityScene(): OverviewScene {
  const city = new City();
  city.setNight(false);
  const root = new THREE.Group();
  root.add(city.group, new Ballpark(new Economy()).group, new Fleet().group);
  const top = new THREE.Box3().setFromObject(root).max.y;
  return { root, bounds: new THREE.Box3(new THREE.Vector3(-EDGE, 0, -EDGE), new THREE.Vector3(EDGE, top, EDGE)) };
}
