import * as THREE from 'three';

/** Aims the camera down at pitch from the compass direction yaw and moves it as close as it can be with every corner of bounds in view. */
export function frameBounds(camera: THREE.PerspectiveCamera, bounds: THREE.Box3, yaw: number, pitch: number, margin = 0.04) {
  camera.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  const into = camera.quaternion.clone().invert();
  const tanY = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * (1 - margin);
  const tanX = tanY * camera.aspect;
  let right = -Infinity;
  let left = -Infinity;
  let up = -Infinity;
  let down = -Infinity;
  const corner = new THREE.Vector3();
  for (let n = 0; n < 8; n++) {
    corner.set(n & 1 ? bounds.max.x : bounds.min.x, n & 2 ? bounds.max.y : bounds.min.y, n & 4 ? bounds.max.z : bounds.min.z).applyQuaternion(into);
    right = Math.max(right, corner.x + tanX * corner.z);
    left = Math.max(left, tanX * corner.z - corner.x);
    up = Math.max(up, corner.y + tanY * corner.z);
    down = Math.max(down, tanY * corner.z - corner.y);
  }
  const depth = Math.max((right + left) / (2 * tanX), (up + down) / (2 * tanY));
  camera.position.set((right - left) / 2, (up - down) / 2, depth).applyQuaternion(camera.quaternion);
  camera.updateMatrixWorld();
}
