// Regia della demo: una partita vera, giocata dalle mani recitate, vista dagli occhi del pescatore.
import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep, seedGame } from '../core/noise.js';
import { makeFish } from '../game/species.js';
import * as save from '../game/save.js';

const PATH = [ // volo d'apertura: posizione e punto guardato
  [[-10.5, 1.5, 0.6], [7, 3.6, -30]], [[-6.2, 2.3, 6.4], [3.6, 2.9, -24]], [[-1.0, 3.1, 7.0], [0.6, 2.4, -16]], [[0, 2.42, 0.12], [0, 2.17, -10]],
];

export class Director {
  constructor(game, rig, camera) { Object.assign(this, { game, rig, camera }); this.pos = new THREE.CatmullRomCurve3(PATH.map((p) => new THREE.Vector3(...p[0])), false, 'centripetal'); this.aim = new THREE.CatmullRomCurve3(PATH.map((p) => new THREE.Vector3(...p[1])), false, 'centripetal'); }
  start() {
    const g = this.game, r = this.rig; seedGame(2024); save.sandbox(true); g.resetBucket(); this.j1 = this.j2 = this.j3 = false; this.hot = false; this.t = 0; this.step = 0; this.st = 0; this.fov = 62; this.zoom = 62; this.look = null; this.title = 0; this.fade = 0; this.end = 0;
    g.setHandsVisible(false); g.logic.go('idle'); g.logic.fish = null; g.logic.forced = { wait: 1.2, from: 3.6, fish: makeFish('trota', 2.35), nibbles: 2 }; r.set('idle'); r.off = 'rest'; r.yaw = 0; r.pitch = -0.1; r.body = 0; this.log = []; this.marks = {};
  }
  stop() { save.sandbox(false); const g = this.game; g.logic.forced = null; g.logic.fish = null; g.logic.crank.on = false; g.logic.go('idle'); g.resetBucket(); this.rig.reelRate = 0; this.rig.pump = 0; this.rig.lean = 0; this.rig.off = 'rest'; seedGame(Date.now()); }
  next() { this.step++; this.st = 0; this.marks[this.step] = this.t; }
  gaze(yaw, pitch, dt, tau = 0.35) { const r = this.rig; r.yaw = damp(r.yaw, yaw, tau, dt); r.pitch = damp(r.pitch, pitch, tau, dt); }
  gazeAt(p, dt, up = 0, tau = 0.3, max = 0.8) { const h = this.rig.head.pos, dx = p.x - h.x, dz = p.z - h.z; this.gaze(clamp(Math.atan2(-dx, -dz), -max, max), Math.atan2(p.y - h.y, Math.hypot(dx, dz)) + up, dt, tau); }

  // Pilota: molla quando il pesce tira, recupera quando riposa
  fight(dt, greedy = false) {
    const g = this.game, r = this.rig, F = g.fish, ten = g.tension / 40; if (!F) return; if (r.mode !== 'strike') r.set('fight'); r.off = 'crank';
    const hot = this.hot = this.hot ? ten > 0.44 : ten > (greedy ? 0.93 : 0.66), run = F.mode === 'run' && F.sta / F.stamina > 0.15; const want = hot ? 0 : run && !greedy ? 0.35 : 1.85; r.reelRate = damp(r.reelRate, want, 0.16, dt);
    r.pump = damp(r.pump, run ? 0.85 : 0.15 + 0.5 * (0.5 + 0.5 * Math.sin(g.time * 1.5)), 0.35, dt); r.lean = damp(r.lean, clamp(-(F.pos.x) * 0.09 - F.side * 0.25, -0.8, 0.8), 0.5, dt); this.gazeAt(F.air ? F.pos : g.logic.lure.pos, dt, 0.10, 0.3, 0.6);
  }
  update(dt) {
    const g = this.game, r = this.rig, L = g.logic; this.t += dt; this.st += dt; const s = this.st, bobber = L.lure.pos; let fov = 62, free = false;
    switch (this.step) {
      case 0: free = true; this.title = smoothstep(0.7, 1.6, s) * (1 - smoothstep(4.6, 5.5, s)); g.showHud = false; if (s > 6.6) g.setHandsVisible(true); if (s > 8) this.next(); break;
      case 1: // sguardo al secchio e alla bacheca
        if (s < 1.7) this.gaze(0.98, -0.30, dt, 0.38); else if (s < 3.1) this.gaze(-0.30, -0.12, dt, 0.42); else this.gaze(0.0, -0.05, dt, 0.35); if (s > 3.3) { g.showHud = true; } if (s > 4.6) this.next(); break;
      case 2: if (s - dt <= 0) r.charge(); this.gaze(0.04, 0.02, dt); if (s > 1.35 && r.mode === 'wind') r.cast(0.45); if (g.state === 'flying') this.gazeAt(bobber, dt, 0.02, 0.2); if (g.state === 'waiting') this.next(); break;
      case 3: r.off = 'crank'; r.reelRate = 0; this.gazeAt(bobber, dt, s > 1.6 ? 0.02 : 0.06, 0.4); fov = s > 1.0 ? 36 : 62; if (g.fish?.mode === 'bite') { fov = 44; if (g.fish.t > 0.62) { r.strike(); this.next(); } } break;
      case 4: fov = g.fish?.air ? 40 : 60; this.fight(dt); if (g.fish) { const hd = Math.hypot(g.fish.pos.x, g.fish.pos.z); if (!g.fish.forceJump) g.fish.jumpIn = 99; if (hd < 10 && !this.j1) { this.j1 = true; g.fish.forceJump = true; g.fish.jumpIn = 0; } if (hd < 7 && !this.j2 && g.fish.sta / g.fish.stamina > 0.13) { this.j2 = true; g.fish.forceJump = true; g.fish.jumpIn = 0; } } if (g.state === 'landed') this.next(); if (g.state === 'idle') return false; break;
      case 5: r.set('land'); r.reelRate = 0; r.off = s > 1.9 ? 'reach' : 'rest'; if (g.fish) this.gazeAt(g.fish.pos, dt, -0.03, 0.3); if (g.state === 'held') this.next(); if (s > 9) return false; break;
      case 6: r.set('show'); r.off = 'hold'; this.gaze(-0.10, -0.27, dt, 0.5); if (s > 4.4) { r.off = 'bucket'; this.gaze(0.42, -0.62, dt, 0.35); } if (s > 5.6) r.off = 'open'; if (g.state === 'idle' && s > 6.7) { this.fade = 0; this.next(); } if (s > 12) return false; break;
      case 7: // passa il tempo: secondo lancio, la leggenda
        r.set('idle'); r.off = 'rest'; this.gaze(0.5, -0.22, dt, 0.5); if (s > 1.2) this.gaze(-0.08, -0.02, dt, 0.35); if (s > 2.0) { L.forced = { wait: 0.2, from: 3, fish: makeFish('dorata', 7.4), nibbles: 1 }; this.next(); } break;
      case 8: if (s - dt <= 0) r.charge(); this.gaze(-0.05, 0.02, dt); if (s > 1.0 && r.mode === 'wind') r.cast(0.4); if (g.state === 'flying') this.gazeAt(bobber, dt, 0.02, 0.2); if (g.state === 'waiting') this.next(); break;
      case 9: r.off = 'crank'; r.reelRate = 0; this.gazeAt(bobber, dt, 0.03, 0.4); fov = s > 0.6 ? 38 : 62; if (g.fish?.mode === 'bite') { fov = 44; if (g.fish.t > 0.5) { r.strike(); this.next(); } } break;
      case 10: fov = g.fish?.air ? 40 : 60; this.fight(dt, s > 2.6 && s < 6.2); if (g.fish && s > 6 && Math.hypot(g.fish.pos.x, g.fish.pos.z) < 10 && !this.j3 && g.fish.sta / g.fish.stamina > 0.12) { this.j3 = true; g.fish.forceJump = true; g.fish.jumpIn = 0; } if (g.state === 'landed') this.next(); if (g.state === 'idle') return false; break;
      case 11: r.set('land'); r.reelRate = 0; r.off = s > 2.0 ? 'reach' : 'rest'; if (g.fish) this.gazeAt(g.fish.pos, dt, -0.03, 0.3); if (g.state === 'held') this.next(); if (s > 9) return false; break;
      case 12: r.set('show'); r.off = 'hold'; this.gaze(-0.10, -0.25, dt, 0.5); if (s > 4.6) { this.end = smoothstep(4.6, 6.0, s); } if (s > 8.4) return false; break;
      default: return false;
    }
    g.update(dt, r.update(dt, g));
    this.zoom = damp(this.zoom, fov, 0.38, dt); const C = this.camera;
    if (free) { const k = smoothstep(0, 1, clamp(s / 7.4)) ; const e = lerp(clamp(s / 7.4), k, 0.75); C.position.copy(this.pos.getPoint(e)); const a = this.aim.getPoint(e); C.lookAt(a); const w = smoothstep(6.4, 7.9, s); C.quaternion.slerp(r.head.quat, w); C.position.lerp(r.head.pos, w); } else { C.position.copy(r.head.pos); C.quaternion.copy(r.head.quat); }
    const v = innerWidth < innerHeight ? this.zoom * 1.15 : this.zoom; if (Math.abs(C.fov - v) > 1e-3) { C.fov = v; C.updateProjectionMatrix(); }
    return true;
  }
}
