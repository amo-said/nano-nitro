import * as THREE from 'three';
import { Track, KITCHEN_TRACK } from './track.js';
import { buildKitchen } from './environment.js';

/** Scene, lights, track and table: the same on the TV/laptop and on a phone showing the race. */
export function createStage({ shadowSize = 2048 } = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xd9e7ec);
  scene.fog = new THREE.Fog(0xd9e7ec, 450, 1400);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a6b4a, 1.3));
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  sun.shadow.bias = -0.0005;
  scene.add(sun, sun.target);
  function shadowArea(size) {
    Object.assign(sun.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 10, far: 900 });
    sun.shadow.camera.updateProjectionMatrix();
  }

  const track = new Track(KITCHEN_TRACK);
  scene.add(track.group);
  const world = buildKitchen(scene, track);
  return { scene, sun, shadowArea, track, world };
}
