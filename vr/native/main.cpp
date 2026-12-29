// Avvio: contesto grafico, motore JavaScript, chiusura.
#include "pesca.h"
#include <cstdlib>
#include <string>
#include <unistd.h>
Egl egl; static void appQuit(int);
bool eglStart() {
#ifdef __ANDROID__
  egl.display = eglGetDisplay(EGL_DEFAULT_DISPLAY);
#else
  auto get = (PFNEGLGETPLATFORMDISPLAYEXTPROC)eglGetProcAddress("eglGetPlatformDisplayEXT"); egl.display = get ? get(EGL_PLATFORM_SURFACELESS_MESA, EGL_DEFAULT_DISPLAY, nullptr) : eglGetDisplay(EGL_DEFAULT_DISPLAY);
#endif
  EGLint a, b, n = 0; if (!eglInitialize(egl.display, &a, &b)) { LOG("EGL non parte: 0x%x", eglGetError()); return false; } eglBindAPI(EGL_OPENGL_ES_API);
  // si cerca a mano una configurazione senza antialias proprio, come consigliano gli esempi per il visore
  EGLConfig all[512]; eglGetConfigs(egl.display, all, 512, &n); for (int i = 0; i < n && !egl.config; i++) { auto q = [&](EGLint k) { EGLint v = 0; eglGetConfigAttrib(egl.display, all[i], k, &v); return v; }; if ((q(EGL_RENDERABLE_TYPE) & EGL_OPENGL_ES3_BIT) && (q(EGL_SURFACE_TYPE) & EGL_PBUFFER_BIT) && q(EGL_RED_SIZE) == 8 && q(EGL_GREEN_SIZE) == 8 && q(EGL_BLUE_SIZE) == 8 && q(EGL_ALPHA_SIZE) == 8 && q(EGL_DEPTH_SIZE) == 0 && q(EGL_STENCIL_SIZE) == 0 && q(EGL_SAMPLES) == 0) egl.config = all[i]; }
  if (!egl.config) { const EGLint want[] = {EGL_RENDERABLE_TYPE, EGL_OPENGL_ES3_BIT, EGL_SURFACE_TYPE, EGL_PBUFFER_BIT, EGL_RED_SIZE, 8, EGL_GREEN_SIZE, 8, EGL_BLUE_SIZE, 8, EGL_ALPHA_SIZE, 8, EGL_NONE}; eglChooseConfig(egl.display, want, &egl.config, 1, &n); if (n < 1) { LOG("nessuna configurazione grafica"); return false; } }
  const EGLint c3[] = {EGL_CONTEXT_CLIENT_VERSION, 3, EGL_NONE}, pb[] = {EGL_WIDTH, 16, EGL_HEIGHT, 16, EGL_NONE}; egl.context = eglCreateContext(egl.display, egl.config, EGL_NO_CONTEXT, c3); egl.surface = eglCreatePbufferSurface(egl.display, egl.config, pb); if (egl.context == EGL_NO_CONTEXT || !eglMakeCurrent(egl.display, egl.surface, egl.surface, egl.context)) { LOG("contesto grafico: 0x%x", eglGetError()); return false; }
  LOG("grafica: %s, %s", glGetString(GL_RENDERER), glGetString(GL_VERSION)); return true;
}
static napi_value gfx(napi_env e, napi_callback_info) { napi_value v; napi_get_boolean(e, eglStart(), &v); return v; }
static napi_value quitjs(napi_env e, napi_callback_info info) { size_t n = 1; napi_value a[1]; napi_get_cb_info(e, info, &n, a, nullptr, nullptr); int32_t c = 0; napi_get_value_int32(e, a[0], &c); appQuit(c); return nullptr; }
static napi_value logjs(napi_env e, napi_callback_info info) { size_t n = 1; napi_value a[1]; napi_get_cb_info(e, info, &n, a, nullptr, nullptr); size_t l = 0; napi_get_value_string_utf8(e, a[0], nullptr, 0, &l); std::string s(l, 0); napi_get_value_string_utf8(e, a[0], s.data(), l + 1, &l); LOG("%s", s.c_str()); return nullptr; }
NAPI_MODULE_INIT() {
  const struct { const char *n; napi_callback f; } T[] = {{"graphics", gfx}, {"log", logjs}, {"quit", quitjs}}; for (auto &t : T) { napi_value f; napi_create_function(env, t.n, NAPI_AUTO_LENGTH, t.f, nullptr, &f); napi_set_named_property(env, exports, t.n, f); }
  glExports(env, exports); xrExports(env, exports); audioExports(env, exports); webpExports(env, exports); return exports;
}

#ifndef __ANDROID__
static void appQuit(int c) { fflush(stdout); _exit(c); }
#else
#include <cstdarg>
#include <mutex>
#include <node.h>
#include <pthread.h>
#include <vector>
AndroidHost host; static std::string script, files, libs; static FILE *reg = nullptr; static std::mutex regLock;
// ogni riga va nel registro di sistema e in un file, che la schermata d'errore sa mostrare
void logLine(const char *f, ...) { char b[2048]; va_list a; va_start(a, f); vsnprintf(b, sizeof b, f, a); va_end(a); __android_log_write(ANDROID_LOG_INFO, "LaPesca", b); std::lock_guard<std::mutex> g(regLock); if (reg) { fputs(b, reg); fputc('\n', reg); fflush(reg); } }
static void *pump(void *p) { const int fd = (int)(intptr_t)p; std::string l; char b[512]; ssize_t n; while ((n = read(fd, b, sizeof b)) > 0) for (ssize_t i = 0; i < n; i++) if (b[i] == '\n') { logLine("%s", l.c_str()); l.clear(); } else l += b[i]; return nullptr; }
static void appQuit(int c) { if (!host.vm) _exit(c); JNIEnv *j = nullptr; if (host.vm->GetEnv((void **)&j, JNI_VERSION_1_6) != JNI_OK) host.vm->AttachCurrentThread(&j, nullptr); jmethodID m = j->GetMethodID(j->GetObjectClass(host.activity), "finito", "(I)V"); if (m) j->CallVoidMethod(host.activity, m, (jint)c); usleep(800000); _exit(c); }
static void *engine(void *) {
  JNIEnv *j; host.vm->AttachCurrentThread(&j, nullptr); setenv("PESCA_FILES", files.c_str(), 1); setenv("PESCA_LIBS", libs.c_str(), 1); setenv("TMPDIR", files.c_str(), 1); setenv("HOME", files.c_str(), 1); setenv("DISABLE_SYSTEM_FONTS_LOAD", "1", 1); if (chdir(files.c_str())) logLine("cartella: errore");
  const std::string a[] = {"node", "--max-semi-space-size=32", script}; std::string buf; for (auto &s : a) { buf += s; buf += '\0'; } std::vector<char *> v; size_t o = 0; for (auto &s : a) { v.push_back(&buf[o]); o += s.size() + 1; } const int r = node::Start((int)v.size(), v.data()); logLine("motore finito: %d", r); appQuit(r); return nullptr;
}
static std::string str(JNIEnv *e, jstring s) { const char *c = e->GetStringUTFChars(s, nullptr); std::string r = c; e->ReleaseStringUTFChars(s, c); return r; }
extern "C" JNIEXPORT void JNICALL Java_it_lapesca_gioco_VrActivity_avvia(JNIEnv *e, jobject self, jstring s, jstring f, jstring l) {
  static bool once = false; if (once) return; once = true; e->GetJavaVM(&host.vm); host.activity = e->NewGlobalRef(self); script = str(e, s); files = str(e, f); libs = str(e, l); reg = fopen((files + "/registro.txt").c_str(), "w");
  int p[2]; if (!pipe(p)) { dup2(p[1], 1); dup2(p[1], 2); setvbuf(stdout, nullptr, _IOLBF, 0); setvbuf(stderr, nullptr, _IONBF, 0); pthread_t t; pthread_create(&t, nullptr, pump, (void *)(intptr_t)p[0]); pthread_detach(t); }
  pthread_attr_t at; pthread_attr_init(&at); pthread_attr_setstacksize(&at, 16 << 20); pthread_t t; pthread_create(&t, &at, engine, nullptr); pthread_detach(t);
}
#endif
