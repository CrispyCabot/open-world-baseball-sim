import type * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const FOLDER = '../../assets/models/';
const FILES = import.meta.glob<string>('../../assets/models/*/*.glb', { eager: true, query: '?url', import: 'default' });
const scenes = new Map<string, THREE.Group>();
let loading: Promise<void> | null = null;

/** Fetches and parses every GLB in assets/models/ (vehicles, props and store items) once; nothing drawn from a model can be built before it resolves. */
export function loadModels(): Promise<void> {
  loading ??= Promise.all(
    Object.entries(FILES).map(async ([path, url]) => {
      const gltf = await new GLTFLoader().loadAsync(url);
      gltf.scene.updateMatrixWorld(true);
      scenes.set(path.slice(FOLDER.length, -'.glb'.length), gltf.scene);
    }),
  ).then(() => undefined);
  return loading;
}

/** A loaded model's scene by its path in assets/models/ without the extension, such as `props/bench`. */
export function modelScene(file: string): THREE.Group {
  const scene = scenes.get(file);
  if (!scene) throw new Error(`model ${file} is not loaded`);
  return scene;
}
