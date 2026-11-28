import * as THREE from 'three';

export const DAY = { top: '#5e9fd6', bottom: '#e9dcc6', fog: '#d9d6cc', sky: 1.1, sun: 2.4, sunColor: '#fff1dc' };
export const NIGHT = { top: '#060b1a', bottom: '#1d2740', fog: '#141b2c', sky: 0.18, sun: 0.25, sunColor: '#9fb4ff' };
export const SUN_OFFSET = new THREE.Vector3(-40, 70, 30);

export function skyDome(): THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial> {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() } },
    vertexShader: `varying vec3 vPosition;
      void main() {
        vPosition = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `uniform vec3 top;
      uniform vec3 bottom;
      varying vec3 vPosition;
      void main() {
        float h = clamp(normalize(vPosition).y * 1.6, 0.0, 1.0);
        gl_FragColor = vec4(mix(bottom, top, h), 1.0);
      }`,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16), material);
}
