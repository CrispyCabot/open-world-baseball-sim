import * as THREE from 'three';
import type { SkyMood } from './SkyMood.js';

export const DAY: SkyMood = {
  top: '#5e9fd6',
  bottom: '#e9dcc6',
  fog: '#d9d6cc',
  sky: 1.1,
  hemisphere: '#cfe3ff',
  sun: 2.4,
  sunColor: '#fff1dc',
  glow: '#fff2d6',
  glowStrength: 0.25,
};
export const TWILIGHT: SkyMood = {
  top: '#34437a',
  bottom: '#dc9a78',
  fog: '#b08a80',
  sky: 0.55,
  hemisphere: '#ffd6bd',
  sun: 1.5,
  sunColor: '#ffad66',
  glow: '#ff8a3c',
  glowStrength: 0.85,
};
export const NIGHT: SkyMood = {
  top: '#060b1a',
  bottom: '#1d2740',
  fog: '#141b2c',
  sky: 0.18,
  hemisphere: '#cfe3ff',
  sun: 0.25,
  sunColor: '#9fb4ff',
  glow: '#000000',
  glowStrength: 0,
};
export const SUN_OFFSET = new THREE.Vector3(-40, 70, 30);

/** A gradient dome with the sun and the moon (always opposite it) drawn as discs, and a haze round the sun. */
export function skyDome(): THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial> {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new THREE.Color() },
      bottom: { value: new THREE.Color() },
      glow: { value: new THREE.Color(0, 0, 0) },
      sunColor: { value: new THREE.Color(0, 0, 0) },
      moonColor: { value: new THREE.Color(0, 0, 0) },
      sunDir: { value: new THREE.Vector3(0, 1, 0) },
    },
    vertexShader: `varying vec3 vPosition;
      void main() {
        vPosition = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `uniform vec3 top;
      uniform vec3 bottom;
      uniform vec3 glow;
      uniform vec3 sunColor;
      uniform vec3 moonColor;
      uniform vec3 sunDir;
      varying vec3 vPosition;
      void main() {
        vec3 dir = normalize(vPosition);
        float h = clamp(dir.y * 1.6, 0.0, 1.0);
        vec3 color = mix(bottom, top, h);
        float toward = dot(dir, sunDir);
        float near = max(toward, 0.0);
        near *= near;
        color += glow * (near * near * near * (1.0 - 0.6 * h));
        float above = smoothstep(-0.01, 0.02, dir.y);
        color += sunColor * (smoothstep(0.9988, 0.9993, toward) * above);
        color += moonColor * (smoothstep(0.99945, 0.99965, -toward) * above);
        gl_FragColor = vec4(color, 1.0);
      }`,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16), material);
}
