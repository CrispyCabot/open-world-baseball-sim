import * as THREE from 'three';

let material: THREE.MeshStandardMaterial | null = null;

function paint(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#2f6db3';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 112, 112);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 92px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('P', 64, 70);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** The blue parking sign every garage shares; it lights up after dark like the street lamps. */
export function signMaterial(): THREE.MeshStandardMaterial {
  if (!material) {
    const map = paint();
    material = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.1, roughness: 0.6 });
  }
  return material;
}

export function setGarageDarkness(darkness: number) {
  if (material) material.emissiveIntensity = 0.1 + 0.8 * darkness;
}
