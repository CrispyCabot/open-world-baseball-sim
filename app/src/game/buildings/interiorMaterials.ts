import * as THREE from 'three';

const cache = new Map<string, THREE.Material>();

/** Interiors get no shadows, so a little self-light keeps them readable at night; shared by every interior and never freed. */
export function interiorPaint(color: string, roughness = 0.8, metalness = 0, glow = 0.18): THREE.MeshStandardMaterial {
  const key = `paint:${color}:${roughness}:${metalness}:${glow}`;
  const found = cache.get(key);
  if (found instanceof THREE.MeshStandardMaterial) return found;
  const material = new THREE.MeshStandardMaterial({ color, roughness, metalness, emissive: color, emissiveIntensity: glow });
  material.userData.paint = { color, roughness, metalness, glow };
  cache.set(key, material);
  return material;
}

/**
 * One material for every paint with the same finish, the colour carried per vertex and the self-light tinted by it,
 * so a baked interior costs a draw call per finish instead of one per colour.
 */
export function paintedFinish(roughness: number, metalness: number, glow: number): THREE.Material {
  if (roughness < 0) {
    const lit = cache.get('finish:glow');
    if (lit) return lit;
    const material = new THREE.MeshBasicMaterial({ vertexColors: true });
    cache.set('finish:glow', material);
    return material;
  }
  const key = `finish:${roughness}:${metalness}:${glow}`;
  const found = cache.get(key);
  if (found) return found;
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness, emissive: '#ffffff', emissiveIntensity: glow });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = emissive * vColor.rgb;');
  };
  material.customProgramCacheKey = () => 'tinted-emissive';
  cache.set(key, material);
  return material;
}

export function interiorGlow(color: string): THREE.MeshBasicMaterial {
  const key = `glow:${color}`;
  const found = cache.get(key);
  if (found instanceof THREE.MeshBasicMaterial) return found;
  const material = new THREE.MeshBasicMaterial({ color });
  material.userData.paint = { color, roughness: -1, metalness: 0, glow: 0 };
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
