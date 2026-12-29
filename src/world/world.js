// Monta un luogo alla volta, con la sua ora del giorno e il suo meteo.
import * as THREE from 'three';
import { installAtmosphere, Sky, ATM, TIMES, bakeCaustics } from './atmosphere.js';
import { loadMaterials } from './materials.js';
import { SPOTS, RORBU, groundAt } from './spots.js';
import { Ground } from './ground.js';
import { Water } from './water.js';
import { loadTrees, Forest, Grass, buildRocks, buildReeds, buildLilies } from './flora.js';
import { Deck, Cooler, Bridge, Waterfall, Lighthouse, Boat, Cabin, Rorbu, Aurora } from './props.js';
import { Wildlife } from './wildlife.js';
import { Rain } from './weather.js';

installAtmosphere();

export class World {
  constructor(renderer) { this.r = renderer; this.scene = new THREE.Scene(); this.scene.fog = new THREE.FogExp2('#ffffff', 0.001); this.root = null; }
  async init() {
    const S = this.scene; await Promise.all([loadMaterials(), loadTrees()]); bakeCaustics(this.r); this.sky = new Sky(this.r); await Promise.all(['alba', 'giorno', 'tramonto'].map((f) => this.sky.load(f))); this.water = new Water(); this.cooler = new Cooler(); this.rain = new Rain(); S.add(this.sky.dome, this.water.mesh, this.cooler.group, this.rain.mesh);
    const sun = this.sun = new THREE.DirectionalLight('#fff', 5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0007; sun.shadow.normalBias = 0.02; Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 90 }); this.hemi = new THREE.HemisphereLight('#fff', '#888', 2); S.add(sun, sun.target, this.hemi); this.pm = new THREE.PMREMGenerator(this.r);
  }
  load(id, timeId, rain = 0) {
    const s = this.spot = SPOTS[id], S = this.scene; if (this.root) { S.remove(this.root); this.ground.dispose(); this.forest.dispose(); this.root.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); }
    const R = this.root = new THREE.Group(); this.dyn = []; this.hide = [this.cooler.group, this.rain.mesh]; S.add(R); const g = this.ground = new Ground(s); R.add(g.group); this.water.setSpot(s, g.bakeMap(this.r, s)); this.forest = new Forest(this.r, s, g); this.grass = new Grass(s); this.rocks = buildRocks(s); this.wild = new Wildlife(this.water, id); R.add(this.forest.group, this.grass.mesh, this.rocks, this.wild.group); this.hide.push(this.grass.mesh, this.wild.group);
    if (s.reeds) { const q = buildReeds(s); R.add(q); this.hide.push(q); } if (s.lilies) { const q = buildLilies(s); R.add(q); this.hide.push(q); }
    this.decks = s.platforms.map((p, i) => new Deck(p, { lago: { lanterns: [0, 5] }, fiume: { lanterns: [1], rope: false, step: 3.6, deep: 4.5 }, mare: { lanterns: [0, 7, 10], deep: 6, step: 3.0 }, laguna: { lanterns: [0, 5, 8], deep: 6, step: 2.7 }, fiordo: { lanterns: [0, 5], deep: 7, step: 2.4 } }[id])); this.decks.forEach((d) => { R.add(d.group); this.hide.push(d.group); this.dyn.push(d); });
    const add = (o, far) => { R.add(o.group || o); this.dyn.push(o); if (!far) this.hide.push(o.group || o); return o; };
    if (id === 'lago') { const b = new Boat(); R.add(b.holder); this.hide.push(b.holder); this.dyn.push(b); add(new Cabin(), true); } if (id === 'fiume') add(new Bridge(46, 6, -34), true); if (id === 'torrente') add(new Waterfall(s.fall, this.water), true); if (id === 'mare') { add(new Lighthouse(86, -50, s), true); } if (id === 'fiordo') { add(new Rorbu(RORBU, s), true); this.aurora = add(new Aurora(), true); } else this.aurora = null;
    if (this.q > 1) { this.forest.maxNear = 14; this.grass.lim = 550; }
    this.id = id; this.setTime(timeId || s.time, rain, true); this.moveTo(s.start.x, s.start.z, s.start.yaw, true); this.reflect(); // prima il sole al suo posto, poi la foto dei riflessi
  }
  setTime(timeId, rain = 0, wait = false) {
    this.time = timeId; this.rainK = rain; const T = this.sky.set(timeId, this.spot.sunAz, rain, this.spot.sky); this.sun.color.setRGB(...T.sun); this.sun.intensity = T.i * (1 - rain * 0.82); this.hemi.color.setRGB(...T.sky).lerp(new THREE.Color(0.62, 0.68, 0.75).multiplyScalar(timeId === 'notte' ? 0.22 : 1), rain * 0.8); this.hemi.groundColor.setRGB(...T.ground); this.hemi.intensity = T.hi * (1 - rain * 0.12); this.water.u.uLight.value = T.water * (1 - rain * 0.35); this.rain.set(rain, timeId === 'notte' ? 0.3 : 1); this.wild.setTime(timeId, rain); this.night = timeId === 'notte' ? 1 : timeId === 'giorno' ? 0 : 0.35; if (this.aurora) { this.aurora.rain = rain > 0.5; this.aurora.update(20, this.night); } if (!wait) { this.sun.position.copy(ATM.uSun.value).multiplyScalar(45).add(this.sun.target.position); this.reflect(); }
  }
  // lazy: rimanda la foto dei riflessi (serve a chi gira il video e deve solo raggiungere un certo istante)
  reflect() { if (this.lazy && this.env) { this.due = true; return; } this.due = false; const env = this.water.capture(this.r, this.scene, this.hide); this.env?.dispose(); const xr = this.r.xr.enabled; this.r.xr.enabled = false; this.env = this.pm.fromCubemap(env); this.r.xr.enabled = xr; this.scene.environment = this.env.texture; this.scene.environmentIntensity = 0.75; }
  // riflessi per una postazione lontana da quella di partenza: si riprende dall'acqua aperta lì davanti
  probe(x, z) { const s = this.spot, W = s.water; if (Math.hypot(x - s.start.x, z - s.start.z) < 25) { this.water.setProbe(...W.probe); return; } let best = null, m = -0.8; for (const d of [10, 16, 24]) for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283, px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d, h = s.h(px, pz) - d * 0.03; if (h < m) { m = h; best = [px, pz]; } } if (best) this.water.setProbe(...best); }
  // Chi gioca si è spostato: alberi veri, erba e ombre lo seguono
  moveTo(x, z, yaw, first) {
    this.px = x; this.pz = z; if (!first) { this.forest.relod(x, z); this.grass.relod(x, z); } const y = groundAt(this.spot, x, z), D = ATM.uSun.value; this.sun.position.copy(D).multiplyScalar(45).add(new THREE.Vector3(x, y, z)); this.sun.target.position.set(x, y, z); this.water.follow(x, z); this.wild.follow(x, z); this.rain.follow(x, z); this.r.shadowMap.needsUpdate = true;
    // cassetta: di fianco, dove il terreno regge
    let best = null; for (const [a, b] of [[-0.72, -0.10], [-0.72, 0.25], [0.78, 0.1], [-0.62, 0.55], [0.7, 0.6], [0, 0.85]]) { const cx = x + Math.cos(yaw) * a + Math.sin(yaw) * b, cz = z - Math.sin(yaw) * a + Math.cos(yaw) * b, h = groundAt(this.spot, cx, cz); if (h > 0.03 && Math.abs(h - y) < 0.35) { best = [cx, h, cz]; break; } } best ||= [x - Math.cos(yaw) * 0.7, y, z + Math.sin(yaw) * 0.7]; this.cooler.group.position.set(...best); this.cooler.group.rotation.y = yaw + 0.25;
  }
  // Alleggerimento progressivo se il visore fatica: 1 ombre ferme, 2 meno alberi ed erba
  quality(level) { this.q = level; this.r.shadowMap.autoUpdate = level < 1; this.r.shadowMap.needsUpdate = true; this.forest.maxNear = level > 1 ? 14 : 38; this.grass.lim = level > 1 ? 550 : 1500; if (level > 1) { this.forest.relod(this.px, this.pz); this.grass.relod(this.px, this.pz); } }
  update(dt, t) { this.dyn.forEach((d) => d.update?.(t, d instanceof Waterfall ? this.water.u.uLight.value : this.night)); this.wild.update(dt, t); this.rain.update(dt, t); }
}
export { SPOTS, TIMES };
