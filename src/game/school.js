// I pesci sott'acqua: vagano, si accorgono dell'esca, la seguono, la annusano e, se convinti, abboccano.
import * as THREE from 'three';
import { rand, clamp, damp, lerp } from '../core/noise.js';
import { drawFish, makeFish } from './species.js';
import { fond } from './zones.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), A = new THREE.Vector3(), Bv = new THREE.Vector3();
export class School {
  constructor(env) { this.env = env; this.fish = []; }
  clear() { this.fish = []; }
  // forced: { fish, from, eager } per demo e prove
  // hold: secondi minimi prima della prima abboccata
  populate(c, spot, time, rain, forced, bait) {
    this.cy = c.y; this.fish = []; this.fixed = false; const Z = this.env.zones; if (Z && !forced) { this.settle(c, spot, time, rain, bait, Z); return; } this.hold = forced?.hold ?? (spot.keen ? 1.2 : 2.5); this.only = forced?.only; const n = forced?.crowd ?? 17; const schools = {}; for (let i = 0; i < n; i++) { const f = forced?.ids ? makeFish(forced.ids[i % forced.ids.length], undefined) : drawFish(rand, spot.fish, time, rain, bait); if (forced?.ids) Object.assign(f, makeFish(f.id, lerp(...f.species.w, rand(0.1, 0.6)))); this.add(c, f, spot, schools); }
    if (forced?.fish) { const f = this.add(c, forced.fish, spot, {}); const a = forced.ang ?? rand(-0.8, 0.8), r = forced.from ?? 4; f.pos.x = c.x + Math.sin(a) * r; f.pos.z = c.z - Math.cos(a) * r; f.pos.y = clamp(c.y + 0.1, this.env.h(f.pos.x, f.pos.z) + 0.3, -0.35); f.eager = forced.eager ?? 1; f.star = true; }
  }
  // I pesci stanno nei loro punti, non attorno all'esca: se il lancio è lontano si vedono da una parte, o non si vedono affatto
  settle(c, spot, time, rain, bait, Z) {
    this.fixed = true; this.hold = spot.keen ? 1.2 : 2.5; this.only = false; for (const q of Z.near(c.x, c.z)) { const n = Math.min(20 - this.fish.length, Math.round(3 + q.a * 11)), schools = {}; for (let i = 0; i < n; i++) { const f = this.add({ x: q.x, y: c.y, z: q.z }, drawFish(rand, spot.fish, time, rain, bait, (id) => fond(id, q.type)), spot, schools, q.r); f.home = q; } }
    if (this.fish.length < 5) for (let i = 0; i < 2; i++) { const f = this.add(c, drawFish(rand, spot.fish, time, rain), spot, {}); f.seen *= 0.2; } // qualche solitario di passaggio
  }
  add(c, data, spot, schools, wide) {
    const S = data.species, q = S.points < 20 && schools[data.id]; let x, z, k = 0; do { const a = rand(0, 6.28), r = q ? rand(0.3, 1.2) : wide ? wide * Math.sqrt(rand()) : 1.7 + 5.4 * Math.sqrt(rand()); x = (q ? q.pos.x : c.x) + Math.sin(a) * r; z = (q ? q.pos.z : c.z) + Math.cos(a) * r; } while (this.env.h(x, z) > -0.6 && k++ < 14); if (this.env.h(x, z) > -0.4) { x = c.x + rand(-1, 1); z = c.z + rand(-1, 1); }
    const f = { ...data, pos: new THREE.Vector3(x, this.depth(x, z, S.lay), z), vel: new THREE.Vector3(), heading: rand(0, 6.28), pitch: 0, phase: rand(0, 6), beat: 4, mode: 'roam', interest: 0, t: 0, next: 0, tx: x, tz: z, seen: rand(0.75, 1.15), eager: 0, bend: 0, lead: q || null }; schools[data.id] ||= f; this.fish.push(f); return f;
  }
  // quota preferita, ma richiamata verso l'esca: così i pesci si vedono anche dove il fondale è profondo
  depth(x, z, lay) { const b = this.env.h(x, z); return clamp(lerp(lerp(b + 0.22, -0.35, lay), Math.max(b + 0.2, this.cy ?? b), 0.45) + rand(-0.3, 0.3), b + 0.16, -0.22); }
  // bait: { pos, like(species)→0..1, action 0..1, tech, live }
  update(dt, bait) {
    let bite = null; this.hold -= dt; const env = this.env, flow = env.flow || { x: 0, z: 0 };
    for (const f of this.fish) {
      f.t += dt; const S = f.species, d = bait ? A.copy(bait.pos).sub(f.pos).length() : 99, like = bait ? bait.like(f) : 0; let sp = 0.35, tx = f.tx, tz = f.tz, ty = null;
      if (f.mode === 'hooked') continue;
      if (bait?.live && f.mode !== 'flee') { // interesse: gradimento × azione × vicinanza
        const near = clamp(1.25 - d / (6.5 + 2.5 * (like > 1 ? 1 : 0))), gain = (like * bait.action * near * f.seen * 0.36 * (env.spot?.keen || 1) + (f.eager ? near * 0.55 * bait.action * f.eager : 0)); f.interest = clamp(f.interest + dt * (gain - (bait.action < 0.12 ? 0.10 : 0.035)), 0, 1.3); if (f.star) f.interest = Math.max(f.interest, 0.3);
      } else if (f.mode !== 'flee') f.interest = Math.max(0, f.interest - dt * 0.3);
      if (f.mode === 'roam') {
        if (f.lead) { tx = f.lead.pos.x + Math.sin(f.seen * 40) * 1.1; tz = f.lead.pos.z + Math.cos(f.seen * 40) * 1.1; } if (f.t > f.next) { f.next = f.t + rand(3, 7); let k = 0, x, z; do { const H = f.home; if (H) { x = H.x + rand(-H.r, H.r); z = H.z + rand(-H.r, H.r); } else { x = f.pos.x + rand(-5, 5); z = f.pos.z + rand(-5, 5); } } while (env.h(x, z) > -0.7 && k++ < 9); f.tx = x; f.tz = z; f.ty = this.depth(x, z, S.lay); } ty = f.ty; sp = 0.22 + S.speed * 0.14; if (f.interest > 0.24 && bait?.live && d < 9) { f.mode = 'follow'; f.t0 = f.t; }
      } else if (f.mode === 'follow') { // si avvicina e resta appena dietro
        const back = 0.16 + f.length * 0.55; Bv.copy(bait ? bait.pos : f.pos); if (!bait?.live || f.interest < 0.12) { f.mode = 'roam'; f.next = 0; continue; } const ang = f.seen * 25 + f.t * 0.25, ring = f === this.closest ? 0 : 0.75 + f.length * 0.8; tx = Bv.x + Math.sin(ang) * ring; tz = Bv.z + Math.cos(ang) * ring; ty = Bv.y + (ring ? Math.sin(ang * 1.3) * 0.2 : 0); sp = clamp((d - back) * 1.5, 0, S.speed * 0.8) + Math.max(bait.speed, bait.run || 0) * (d < 1.6 ? 0.95 : 1.15); if (f.interest >= 1 && this.hold <= 0 && (!this.only || f.star) && d < back + 0.35 && !bite && !this.fish.some((o) => o.mode === 'bite')) { f.mode = 'bite'; bite = f; }
      } else if (f.mode === 'flee') { sp = S.speed * 1.3 * Math.exp(-(f.t - f.t0) * 0.7) + 0.3; if (f.t - f.t0 > 3.2) { f.mode = 'roam'; f.interest = 0; f.next = 0; f.seen *= 0.6; } }
      if (f.mode === 'bite') { // presa in bocca: resta sull'esca
        if (bait) { f.pos.lerp(Bv.copy(bait.pos).add(A.set(Math.sin(f.heading), 0, Math.cos(f.heading)).multiplyScalar(-0.01)), 1 - Math.exp(-dt / (0.05 + 0.12 * Math.exp(-(f.tb = (f.tb || 0) + dt) * 9)))); f.vel.set(0, 0, 0); f.beat = damp(f.beat, 13, 0.08, dt); f.phase += dt * f.beat; f.bend = Math.sin(f.t * 9) * 0.10; } continue;
      }
      // sterzata morbida, evitando fondo e superficie
      const dx = tx - f.pos.x, dz = tz - f.pos.z, dist = Math.hypot(dx, dz); const want = dist > 0.05 ? Math.atan2(dx, dz) : f.heading, tr = wrap(want - f.heading), rate = f.mode === 'roam' ? 1.1 : 3.6; const st = clamp(tr * 2.2, -rate, rate); f.av = damp(f.av || 0, st, f.mode === 'roam' ? 0.22 : 0.10, dt); f.heading += f.av * dt; f.bend = damp(f.bend, -f.av * 0.085, 0.14, dt); if (f.mode === 'roam' && dist < 0.4) sp *= 0.3; const al = Math.max(0.15, Math.cos(tr));
      // mai addosso agli occhi di chi guarda
      if (env.eye) { const ex = f.pos.x - env.eye.x, ez = f.pos.z - env.eye.z, m = Math.hypot(ex, f.pos.y - env.eye.y, ez), lim = 0.75 + f.length * 0.8; if (m < lim) { const k = (lim - m) / lim, q = Math.hypot(ex, ez) || 1; f.pos.x += ex / q * k * 2.6 * dt; f.pos.z += ez / q * k * 2.6 * dt; f.heading += wrap(Math.atan2(ex, ez) - f.heading) * Math.min(1, k * 5 * dt); } }
      const v0 = f.sp || 0, v = damp(v0, sp * al, sp > v0 ? 0.22 : 0.40, dt); f.sp = v; f.brake = damp(f.brake || 0, clamp((v0 - v) / Math.max(dt, 1e-3) * 1.3), 0.12, dt); f.pos.x += (Math.sin(f.heading) * v + flow.x * 0.0) * dt; f.pos.z += Math.cos(f.heading) * v * dt; const bed = env.h(f.pos.x, f.pos.z), top = -0.10 - f.length * 0.12; let y = ty ?? f.pos.y; y = clamp(y, bed + 0.08 + f.length * 0.16, top); const oy = f.pos.y; f.pos.y = damp(f.pos.y, y, f.mode === 'follow' ? 0.5 : 1.6, dt); if (f.pos.y < bed + 0.05 + f.length * 0.12) f.pos.y = Math.min(-0.08, bed + 0.05 + f.length * 0.12); f.pitch = damp(f.pitch, clamp((f.pos.y - oy) / Math.max(dt, 1e-3) / Math.max(0.35, v) * 0.7, -0.6, 0.6), 0.2, dt); if (bed > -0.45) { f.heading += dt * 3; f.next = 0; }
      f.beat = damp(f.beat, 3 + v * 7 / Math.sqrt(Math.max(0.3, f.length)), 0.15, dt); f.phase += dt * f.beat;
    }
    if (bait) { let m = 99; this.closest = null; for (const f of this.fish) if (f.mode === 'follow') { const d = f.pos.distanceTo(bait.pos) - f.interest * 2 - (this.only && f.star ? 50 : 0); if (d < m) { m = d; this.closest = f; } } }
    // chi resta troppo indietro ricompare davanti, oltre il limite della visibilità
    if (bait) for (const f of this.fish) if (f.mode === 'roam' && !f.star && !this.fixed && Math.hypot(f.pos.x - bait.pos.x, f.pos.z - bait.pos.z) > 15) { let k = 0, x, z; do { const a = rand(0, 6.28); x = bait.pos.x + Math.sin(a) * 11; z = bait.pos.z + Math.cos(a) * 11; } while (env.h(x, z) > -0.8 && k++ < 8); if (env.h(x, z) < -0.5) { f.pos.set(x, this.depth(x, z, f.species.lay), z); f.next = 0; f.lead = null; } }
    return bite;
  }
  scare(from, r = 5) { for (const f of this.fish) if (f.mode !== 'hooked' && f.pos.distanceTo(from) < r) { f.mode = 'flee'; f.t0 = f.t; f.interest = 0; f.tx = f.pos.x + (f.pos.x - from.x) * 6 + rand(-1, 1); f.tz = f.pos.z + (f.pos.z - from.z) * 6 + rand(-1, 1); } }
}
