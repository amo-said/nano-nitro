import * as THREE from 'three';
import { Track, trackById } from './track.js';
import { buildScenery } from './environment.js';

/**
 * Scene, lights, track and scenery: the same on the TV/laptop and on a phone showing the race.
 * `setTrack(id)` swaps the track and its scenery (lobby only).
 */
export function createStage({ shadowSize = 2048, trackId = 'breakfast' } = {}) {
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

  const stage = { scene, sun, shadowArea, track: null, world: null, trackId: null };
  stage.setTrack = (id) => {
    if (stage.track && stage.trackId === id) return false;
    if (stage.track) {
      scene.remove(stage.track.group, stage.world.group);
      for (const g of [stage.track.group, stage.world.group]) dispose(g);
    }
    const track = new Track(trackById(id));
    const world = buildScenery(track);
    scene.add(track.group, world.group);
    scene.background.setHex(world.sky);
    scene.fog.color.setHex(world.sky);
    Object.assign(stage, { track, world, trackId: track.def.id });
    return true;
  };
  stage.setTrack(trackId);
  return stage;
}

function dispose(root) {
  root.traverse((o) => {
    o.geometry?.dispose();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) { m.map?.dispose(); m.dispose(); }
  });
}
