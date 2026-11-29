import * as THREE from 'three';
import { BALL_RADIUS } from './flight.js';

const RADIUS = BALL_RADIUS * 1.5;
/** The ball never draws smaller than this many CSS pixels across its radius, however far away it is. */
const MIN_PIXELS = 3.5;
const OUTLINE = 1.35;
const TRAIL_POINTS = 16;
const TRAIL_SECONDS = 0.2;
/** Slower than this the trail folds away, so a ball in a glove or rolling to a stop draws none. */
const TRAIL_SPEED = 8;
/** A jump this far between frames is a new pitch or a ball put in a hand, not flight. */
const TRAIL_BREAK = 4;

const ballMaterial = new THREE.MeshBasicMaterial({ color: '#fffdf2' });
const outlineMaterial = new THREE.MeshBasicMaterial({ color: '#16181d', side: THREE.BackSide });
const trailMaterial = new THREE.LineBasicMaterial({ color: '#fff4c2', transparent: true, opacity: 0.75, depthWrite: false });
const geometry = new THREE.SphereGeometry(RADIUS, 12, 8);

const world = new THREE.Vector3();
const eye = new THREE.Vector3();
const size = new THREE.Vector2();

function minimumScale(renderer: THREE.WebGLRenderer, camera: THREE.Camera, at: THREE.Vector3): number {
  if (!(camera instanceof THREE.PerspectiveCamera)) return 1;
  const height = renderer.getSize(size).y || 1;
  const distance = eye.setFromMatrixPosition(camera.matrixWorld).distanceTo(at);
  const floor = (MIN_PIXELS * 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * distance) / height;
  return Math.max(1, floor / RADIUS);
}

function keepVisible(mesh: THREE.Mesh, base: number) {
  mesh.frustumCulled = false;
  mesh.onBeforeRender = (renderer, _scene, camera) => {
    mesh.scale.setScalar(base);
    mesh.updateMatrixWorld();
    mesh.scale.setScalar(base * minimumScale(renderer, camera, world.setFromMatrixPosition(mesh.matrixWorld)));
    mesh.updateMatrixWorld();
  };
}

function trailFor(ball: THREE.Mesh): THREE.Line {
  const positions = new Float32Array(TRAIL_POINTS * 3);
  const line = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(positions, 3)), trailMaterial);
  line.frustumCulled = false;
  line.geometry.setDrawRange(0, 0);
  const points: { at: THREE.Vector3; time: number }[] = [];
  const record = ball.onBeforeRender;
  ball.onBeforeRender = (...args) => {
    record(...args);
    const now = performance.now() / 1000;
    const at = new THREE.Vector3().setFromMatrixPosition(ball.matrixWorld);
    const last = points[points.length - 1];
    if (last && (last.at.distanceTo(at) > TRAIL_BREAK || now - last.time > TRAIL_SECONDS)) points.length = 0;
    points.push({ at, time: now });
    while (points.length > TRAIL_POINTS || (points[0] && now - points[0].time > TRAIL_SECONDS)) points.shift();
    const first = points[0];
    const fast = !!first && now > first.time && first.at.distanceTo(at) / (now - first.time) > TRAIL_SPEED;
    points.forEach((point, index) => point.at.toArray(positions, index * 3));
    line.geometry.attributes.position!.needsUpdate = true;
    line.geometry.setDrawRange(0, fast ? points.length : 0);
  };
  line.onBeforeRender = () => {
    line.matrixWorld.identity();
  };
  return line;
}

/**
 * The baseball for every ballpark view: unlit so it stays bright at night, ringed in a dark outline so it shows
 * against the sky as well as the grass, never smaller on screen than a few pixels, and with a short streak behind it
 * while it flies. Shared so practice and games draw the same ball.
 */
export function createBall(): THREE.Group {
  const ball = new THREE.Mesh(geometry, ballMaterial);
  ball.castShadow = true;
  const outline = new THREE.Mesh(geometry, outlineMaterial);
  keepVisible(ball, 1);
  keepVisible(outline, OUTLINE);
  const group = new THREE.Group();
  group.add(ball, outline, trailFor(ball));
  return group;
}
