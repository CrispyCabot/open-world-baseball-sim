import * as THREE from 'three';

const cache = new Map<string, THREE.Material>();

/** Interiors get no shadows, so a little self-light keeps them readable at night; shared by every interior and never freed. */
export function interiorPaint(color: string, roughness = 0.8, metalness = 0, glow = 0.18): THREE.MeshStandardMaterial {
  const key = `paint:${color}:${roughness}:${metalness}:${glow}`;
  const found = cache.get(key);
  if (found instanceof THREE.MeshStandardMaterial) return found;
  const material = new THREE.MeshStandardMaterial({ color, roughness, metalness, emissive: color, emissiveIntensity: glow });
  cache.set(key, material);
  return material;
}

export function interiorGlow(color: string): THREE.MeshBasicMaterial {
  const key = `glow:${color}`;
  const found = cache.get(key);
  if (found instanceof THREE.MeshBasicMaterial) return found;
  const material = new THREE.MeshBasicMaterial({ color });
  cache.set(key, material);
  return material;
}

export function interiorGlass(): THREE.MeshStandardMaterial {
  const found = cache.get('glass');
  if (found instanceof THREE.MeshStandardMaterial) return found;
  const material = new THREE.MeshStandardMaterial({ color: '#9fc4d8', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.28, depthWrite: false });
  cache.set('glass', material);
  return material;
}
