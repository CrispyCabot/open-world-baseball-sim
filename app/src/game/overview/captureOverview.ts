import * as THREE from 'three';
import { disposeTree } from '../dispose.js';
import { DAY, SUN_OFFSET, skyDome } from '../sky.js';
import type { CaptureOptions } from './CaptureOptions.js';
import { frameBounds } from './frameBounds.js';
import type { OverviewScene } from './OverviewScene.js';

/** Margin leaves room for wider screens, which crop the top and bottom of a full-bleed image. */
export const OVERVIEW_VIEW = { width: 2560, height: 1440, yaw: -0.62, pitch: 0.68, fov: 30, margin: 0.18 };

/** Builds a city, photographs the whole of it from a high three-quarter angle in daylight and returns the image. */
export async function captureOverview(build: () => OverviewScene, options: CaptureOptions = {}): Promise<Blob> {
  const { width, height, yaw, pitch, fov, margin } = { ...OVERVIEW_VIEW, ...options };
  const city = build();
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  try {
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;

    const camera = new THREE.PerspectiveCamera(fov, width / height, 1, 6000);
    frameBounds(camera, city.bounds, yaw, pitch, margin);
    const center = city.bounds.getCenter(new THREE.Vector3());
    const reach = city.bounds.getBoundingSphere(new THREE.Sphere()).radius;
    const depth = camera.position.distanceTo(center);

    const sky = skyDome();
    sky.material.uniforms.top?.value.set(DAY.top);
    sky.material.uniforms.bottom?.value.set(DAY.bottom);
    sky.position.copy(camera.position);
    sky.renderOrder = -1;
    const hemisphere = new THREE.HemisphereLight('#cfe3ff', '#6b6254', DAY.sky);
    const sun = new THREE.DirectionalLight(DAY.sunColor, DAY.sun);
    sun.position.copy(center).addScaledVector(SUN_OFFSET.clone().normalize(), reach * 2);
    sun.target.position.copy(center);
    sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.12;
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: reach * 4 });

    const stage = new THREE.Scene();
    stage.fog = new THREE.Fog(DAY.fog, depth + reach, depth + reach * 4);
    stage.add(sky, hemisphere, sun, sun.target, city.root);
    renderer.render(stage, camera);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, options.type ?? 'image/png', options.quality));
    if (!blob) throw new Error('The overview could not be encoded.');
    disposeTree(stage);
    return blob;
  } finally {
    renderer.dispose();
    renderer.forceContextLoss();
  }
}
