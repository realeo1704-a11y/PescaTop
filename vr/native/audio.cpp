// Suoni: campioni già pronti (li prepara vr/tools/suoni.mjs) mescolati qui. Quattro gruppi: effetti, ambiente, musica, profondità.
#include "pesca.h"
#define MA_NO_ENCODING
#define MA_NO_GENERATION
#define MA_NO_ENGINE
#define MA_NO_NODE_GRAPH
#define MA_NO_RESOURCE_MANAGER
#define MINIAUDIO_IMPLEMENTATION
#include "terzi/miniaudio.h"
#include <algorithm>
#include <cmath>
#include <mutex>
#include <string>
#include <vector>

static const int RATE = 48000; struct Clip { std::vector<float> s; size_t n = 0; }; // stereo, 48 kHz
static std::vector<Clip *> clips; struct Voice { Clip *c = nullptr; double at = 0, rate = 1; float l = 1, r = 1; int bus = 0; bool loop = false; }; static Voice voices[48];
static std::mutex lock; static float gain[4] = {0, 0, 0, 0}, want[4] = {0, 0, 0, 0}, cut = 20000, cutWant = 20000, lp[2] = {0, 0}, peak = 0; static ma_device dev; static bool on = false;
void audioMix(float *out, unsigned frames) {
  std::lock_guard<std::mutex> g(lock); std::fill(out, out + frames * 2, 0.f); static float amb[8192]; frames = std::min(frames, 4096u); std::fill(amb, amb + frames * 2, 0.f); const float k = 1 - std::exp(-1.f / (0.10f * RATE)); float G[4]; for (int i = 0; i < 4; i++) G[i] = gain[i];
  for (Voice &v : voices) { if (!v.c) continue; float *o = v.bus == 1 ? amb : out; float q = G[v.bus]; const float *s = v.c->s.data(); const size_t n = v.c->n; for (unsigned i = 0; i < frames; i++) { size_t j = (size_t)v.at; if (j + 1 >= n) { if (!v.loop) { v.c = nullptr; break; } v.at -= n; if (v.at < 0) v.at = 0; j = (size_t)v.at; } const float f = (float)(v.at - j); const size_t m = j + 1 < n ? j + 1 : 0; q += (want[v.bus] - q) * k; o[i * 2] += (s[j * 2] * (1 - f) + s[m * 2] * f) * v.l * q; o[i * 2 + 1] += (s[j * 2 + 1] * (1 - f) + s[m * 2 + 1] * f) * v.r * q; v.at += v.rate; } }
  for (int b = 0; b < 4; b++) gain[b] = want[b] + (gain[b] - want[b]) * std::pow(1 - k, (float)frames); // sott'acqua l'ambiente si ovatta
  for (unsigned i = 0; i < frames; i++) { cut += (cutWant - cut) * k; const float a = 1 - std::exp(-6.2832f * std::min(cut, 20000.f) / RATE); for (int c = 0; c < 2; c++) { lp[c] += (amb[i * 2 + c] - lp[c]) * a; float x = out[i * 2 + c] + lp[c]; x = x > 0.8f ? 0.8f + 0.2f * std::tanh((x - 0.8f) / 0.2f) : x < -0.8f ? -0.8f + 0.2f * std::tanh((x + 0.8f) / 0.2f) : x; out[i * 2 + c] = x; peak = std::max(peak, std::fabs(x)); } }
}
static void cb(ma_device *, void *out, const void *, ma_uint32 n) { float *o = (float *)out; while (n) { ma_uint32 m = std::min(n, (ma_uint32)4096); audioMix(o, m); o += m * 2; n -= m; } }
static double N(napi_env e, napi_value v) { double d = 0; napi_get_value_double(e, v, &d); return d; } static napi_value num(napi_env e, double d) { napi_value v; napi_create_double(e, d, &v); return v; }
#define ARGS(K) size_t n = K; napi_value a[K]; napi_get_cb_info(e, info, &n, a, nullptr, nullptr)
static napi_value load(napi_env e, napi_callback_info info) { ARGS(1); void *p; size_t len; bool is; napi_is_typedarray(e, a[0], &is); napi_typedarray_type t; if (!is || napi_get_typedarray_info(e, a[0], &t, &len, &p, nullptr, nullptr) != napi_ok) return num(e, -1); ma_decoder_config c = ma_decoder_config_init(ma_format_f32, 2, RATE); ma_uint64 fr = 0; void *pcm = nullptr; if (ma_decode_memory(p, len, &c, &fr, &pcm) != MA_SUCCESS) return num(e, -1); Clip *q = new Clip; q->n = fr; q->s.assign((float *)pcm, (float *)pcm + fr * 2); ma_free(pcm, nullptr); std::lock_guard<std::mutex> g(lock); clips.push_back(q); return num(e, clips.size() - 1); }
static napi_value play(napi_env e, napi_callback_info info) { ARGS(6); const int id = (int)N(e, a[0]); if (id < 0 || id >= (int)clips.size()) return nullptr; const float g = (float)N(e, a[1]), pan = (float)std::max(-1.0, std::min(1.0, N(e, a[2]))); std::lock_guard<std::mutex> l(lock); Voice *v = nullptr; for (Voice &q : voices) if (!q.c) { v = &q; break; } if (!v) { double m = -1; for (Voice &q : voices) if (!q.loop && q.at > m) { m = q.at; v = &q; } } if (!v) return nullptr; *v = Voice(); v->rate = N(e, a[3]); v->bus = (int)N(e, a[4]) & 3; v->loop = N(e, a[5]) != 0; v->l = g * std::min(1.f, 1 - pan); v->r = g * std::min(1.f, 1 + pan); v->c = clips[id]; return nullptr; }
static napi_value bus(napi_env e, napi_callback_info info) { ARGS(2); std::lock_guard<std::mutex> l(lock); want[(int)N(e, a[0]) & 3] = (float)N(e, a[1]); return nullptr; }
static napi_value muffle(napi_env e, napi_callback_info info) { ARGS(1); std::lock_guard<std::mutex> l(lock); cutWant = (float)N(e, a[0]); return nullptr; }
static napi_value begin(napi_env e, napi_callback_info) { if (on) return num(e, 1); ma_device_config c = ma_device_config_init(ma_device_type_playback); c.playback.format = ma_format_f32; c.playback.channels = 2; c.sampleRate = RATE; c.dataCallback = cb; c.performanceProfile = ma_performance_profile_low_latency; on = ma_device_init(nullptr, &c, &dev) == MA_SUCCESS && ma_device_start(&dev) == MA_SUCCESS; LOG("suono: %s", on ? "acceso" : "non disponibile"); return num(e, on); }
static napi_value pause_(napi_env e, napi_callback_info info) { ARGS(1); if (on) { if (N(e, a[0])) ma_device_stop(&dev); else ma_device_start(&dev); } return nullptr; }
static napi_value mix(napi_env e, napi_callback_info info) { ARGS(1); napi_typedarray_type t; size_t len; void *p; napi_get_typedarray_info(e, a[0], &t, &len, &p, nullptr, nullptr); float *o = (float *)p; unsigned m = (unsigned)(len / 2); while (m) { unsigned q = std::min(m, 512u); audioMix(o, q); o += q * 2; m -= q; } return num(e, peak); }
void audioExports(napi_env e, napi_value out) { const struct { const char *n; napi_callback f; } T[] = {{"audioLoad", load}, {"audioPlay", play}, {"audioBus", bus}, {"audioMuffle", muffle}, {"audioStart", begin}, {"audioPause", pause_}, {"audioMix", mix}}; for (auto &t : T) { napi_value f; napi_create_function(e, t.n, NAPI_AUTO_LENGTH, t.f, nullptr, &f); napi_set_named_property(e, out, t.n, f); } }
