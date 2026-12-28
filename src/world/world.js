// Assembla l'ambiente.
import * as THREE from 'three';
import { SUN, DECK_Y } from '../core/config.js';
import { buildSky, installFog } from './atmosphere.js';
import { buildTerrain, buildIsland, buildDepthTexture } from './terrain.js';
import { Water } from './water.js';
import { buildTrees, buildRocks, buildReeds, buildLilies } from './flora.js';
import { Pier, buildBucket, Boat, Cabin } from './props.js';
import { Wildlife } from './wildlife.js';
import { glowTexture } from './textures.js';

installFog();

export class World {
  constructor(renderer) {
    const scene = this.scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2('#c9a08a', 0.00135);
    this.glow = glowTexture();

    const sun = this.sun = new THREE.DirectionalLight(new THREE.Color(1.0, 0.66, 0.38), 4.6);
    sun.position.copy(SUN).multiplyScalar(14).add(new THREE.Vector3(0, DECK_Y, 0));
    sun.target.position.set(0, DECK_Y, 0);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.012;
    Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 3.4, bottom: -3.0, near: 1, far: 30 });
    scene.add(sun, sun.target);
    this.hemi = new THREE.HemisphereLight(new THREE.Color(0.66, 0.66, 0.80), new THREE.Color(0.40, 0.32, 0.22), 1.15);
    scene.add(this.hemi);

    this.sky = buildSky(renderer);
    this.water = new Water(buildDepthTexture());
    this.pier = new Pier(this.glow); this.bucket = buildBucket(); this.boat = new Boat(); this.cabin = new Cabin(this.glow);
    this.reeds = buildReeds(); this.lilies = buildLilies(); this.rocks = buildRocks();
    this.wildlife = new Wildlife(this.water);
    scene.add(this.sky, buildTerrain(), buildIsland(), buildTrees(), this.rocks, this.reeds, this.lilies,
      this.water.mesh, this.pier.group, this.bucket, this.boat.holder, this.cabin.group, this.wildlife.group);

    const env = this.water.capture(renderer, scene, [this.pier.group, this.bucket, this.boat.holder, this.lilies, this.reeds, this.wildlife.group]);
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromCubemap(env).texture; scene.environmentIntensity = 0.62;
    pm.dispose();
    // le ombre degli oggetti lontani non servono: solo pontile e giocatore
  }
  update(dt, t) {
    this.pier.update(t); this.boat.update(t); this.cabin.update(t); this.wildlife.update(dt, t);
  }
}
