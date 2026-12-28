// Telefono e computer: un solo pulsante che cambia significato, più trascinamento per guardarsi attorno.
import { clamp } from '../core/noise.js';

export class FlatInput {
  constructor(rig, game, el, btn, btnB, bar) {
    Object.assign(this, { rig, game, btn, btnB, bar }); this.hold = false; this.t = 0; this.label = '';
    let id = null, px = 0, py = 0;
    el.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') { this.press(true); } id = e.pointerId; px = e.clientX; py = e.clientY; });
    addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; const k = 0.0036; rig.yaw = clamp(rig.yaw + (e.clientX - px) * k, -2.8, 2.8); rig.pitch = clamp(rig.pitch + (e.clientY - py) * k, -1.1, 0.8); px = e.clientX; py = e.clientY; });
    addEventListener('pointerup', (e) => { if (e.pointerId === id) { id = null; if (e.pointerType === 'mouse') this.press(false); } });
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.press(true); try { btn.setPointerCapture(e.pointerId); } catch { /* puntatore già rilasciato */ } });
    for (const n of ['pointerup', 'pointercancel']) btn.addEventListener(n, () => this.press(false)); btn.addEventListener('contextmenu', (e) => e.preventDefault());
    btnB.addEventListener('click', () => this.finish('lake'));
    addEventListener('keydown', (e) => { if (e.repeat) return; if (e.code === 'Space') { e.preventDefault(); this.press(true); } if (e.code === 'KeyL') this.finish('lake'); if (e.code === 'KeyS') this.finish('bucket'); }); addEventListener('keyup', (e) => { if (e.code === 'Space') this.press(false); });
    addEventListener('blur', () => this.press(false));
  }
  press(on) {
    if (on === this.hold) return; this.hold = on; const g = this.game, r = this.rig; if (!this.active) return;
    if (on && g.state === 'idle' && g.stateT > 0.4) { r.charge(); this.charging = 0.001; }
    else if (on && g.state === 'waiting' && (g.fish?.mode === 'bite' || g.fish?.mode === 'nibble')) r.strike();
    else if (on && g.state === 'held') this.finish('bucket');
    if (!on && this.charging) { r.cast(clamp((this.charging - 0.15) / 1.2)); this.charging = 0; }
  }
  finish(where) { if (this.game.state === 'held' && !this.end) { this.end = where; this.endT = 0; } }
  update(dt) {
    const g = this.game, r = this.rig, st = g.state; if (this.charging) this.charging += dt; r.body += (clamp(r.yaw, -0.9, 0.9) - r.body) * (1 - Math.exp(-dt / 0.25)); r.reelRate = 0;
    if (st !== 'held') this.end = null;
    if (st === 'idle' && !this.charging && r.mode !== 'swing') { r.set('idle'); r.off = 'rest'; }
    if (st === 'waiting') { const reel = this.hold && !(g.fish?.mode === 'bite' || g.fish?.mode === 'nibble') && r.mode !== 'strike'; r.off = 'crank'; r.reelRate = reel ? 1.2 : 0; }
    if (st === 'fighting') { r.off = 'crank'; r.reelRate = this.hold ? 1.75 : 0; r.pump = 0.3; r.lean = clamp(-(g.fish.pos.x - g.head.x) * 0.06, -0.7, 0.7); }
    if (st === 'landed') { r.set('land'); r.off = g.stateT > 1.3 ? 'reach' : 'rest'; }
    if (st === 'held') { r.set('show'); r.off = 'hold'; if (this.end) { this.endT += dt; r.off = this.endT > 0.75 ? 'open' : this.end; } }
    // pulsante e barra
    const F = g.fish, L = { idle: 'Lancia', charging: 'Lascia!', flying: '…', waiting: F?.mode === 'bite' ? 'Ferra!' : 'Recupera', fighting: 'Recupera', landed: '…', held: 'Nel secchio', dropped: '…' }[st];
    if (L !== this.label) { this.label = L; this.btn.textContent = L; } this.btn.classList.toggle('hot', L === 'Ferra!'); this.btnB.hidden = st !== 'held';
    const s = g.status(), key = JSON.stringify(s); if (key !== this.key) { this.key = key; const [a, b, m, d] = this.bar.children; this.bar.hidden = !s; a.textContent = s?.title || ''; b.textContent = s?.text || ''; m.hidden = !s?.fight; d.textContent = s?.fight ? `${s.fight.dist} m` : ''; if (s?.fight) m.firstElementChild.style.width = `${s.fight.t}%`; this.bar.classList.toggle('hot', s?.tone === 'alert'); }
  }
}
