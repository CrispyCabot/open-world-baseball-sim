import * as THREE from 'three';

/** The crowd's one material: colours come from per-fan attributes, and the shader bobs them and lifts arms on a cheer. */
export function fanMaterial(): { material: THREE.MeshLambertMaterial; time: { value: number }; cheer: { value: number } } {
  const time = { value: 0 };
  const cheer = { value: 0 };
  const material = new THREE.MeshLambertMaterial({ color: '#ffffff' });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.fanTime = time;
    shader.uniforms.fanCheer = cheer;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float fanPart;
attribute vec3 fanShirt;
attribute vec3 fanSkin;
attribute vec3 fanMood;
uniform float fanTime;
uniform float fanCheer;
varying vec3 vFan;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
float fanJump = fanCheer * fanMood.y;
float fanArm = step(2.5, fanPart) * step(fanPart, 3.5);
transformed.y += sin(fanTime * 1.4 + fanMood.x) * 0.012 + fanJump * abs(sin(fanTime * 9.0 + fanMood.x)) * 0.12 + fanArm * fanJump * 0.5;
transformed.x += sin(fanTime * 0.9 + fanMood.x * 1.7) * 0.02 * step(0.3, position.y);
vec3 fanHair = mix(vec3(0.05, 0.035, 0.025), vec3(0.62, 0.48, 0.28), fanMood.z);
vFan = fanPart < 0.5 || fanArm > 0.5 ? fanShirt : fanPart < 1.5 ? fanSkin : fanPart < 2.5 ? fanHair : vec3(0.09, 0.1, 0.14);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFan;')
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( diffuse * vFan, opacity );');
  };
  return { material, time, cheer };
}
