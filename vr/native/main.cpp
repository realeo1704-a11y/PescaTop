// Avvio: contesto grafico, motore JavaScript, chiusura.
#include "pesca.h"
#include <cstdlib>
#include <string>
Egl egl;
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
static napi_value logjs(napi_env e, napi_callback_info info) { size_t n = 1; napi_value a[1]; napi_get_cb_info(e, info, &n, a, nullptr, nullptr); size_t l = 0; napi_get_value_string_utf8(e, a[0], nullptr, 0, &l); std::string s(l, 0); napi_get_value_string_utf8(e, a[0], s.data(), l + 1, &l); LOG("%s", s.c_str()); return nullptr; }
NAPI_MODULE_INIT() { napi_value f; napi_create_function(env, "graphics", NAPI_AUTO_LENGTH, gfx, nullptr, &f); napi_set_named_property(env, exports, "graphics", f); napi_create_function(env, "log", NAPI_AUTO_LENGTH, logjs, nullptr, &f); napi_set_named_property(env, exports, "log", f); glExports(env, exports); xrExports(env, exports); audioExports(env, exports); webpExports(env, exports); return exports; }

#ifdef __ANDROID__
#include <node.h>
#include <pthread.h>
#include <string>
#include <unistd.h>
#include <vector>
AndroidHost host;
static std::string script, files, libs, api;
static void *pump(void *p) { int fd = (int)(intptr_t)p; std::string l; char b[512]; ssize_t n; while ((n = read(fd, b, sizeof b)) > 0) for (ssize_t i = 0; i < n; i++) if (b[i] == '\n') { LOG("%s", l.c_str()); l.clear(); } else l += b[i]; return nullptr; }
static void *engine(void *) {
  JNIEnv *j; host.vm->AttachCurrentThread(&j, nullptr); setenv("PESCA_FILES", files.c_str(), 1); setenv("PESCA_LIBS", libs.c_str(), 1); setenv("PESCA_API", api.c_str(), 1); setenv("TMPDIR", files.c_str(), 1); setenv("HOME", files.c_str(), 1); chdir(files.c_str());
  std::vector<std::string> a = {"node", "--max-semi-space-size=32", script}; std::string buf; for (auto &s : a) { buf += s; buf += '\0'; } std::vector<char *> v; size_t o = 0; for (auto &s : a) { v.push_back(buf.data() + o); o += s.size() + 1; } int r = node::Start((int)v.size(), v.data()); LOG("motore finito: %d", r);
  jclass c = j->GetObjectClass(host.activity); jmethodID m = j->GetMethodID(c, "finito", "(I)V"); if (m) j->CallVoidMethod(host.activity, m, (jint)r); host.vm->DetachCurrentThread(); return nullptr;
}
static std::string str(JNIEnv *e, jstring s) { const char *c = e->GetStringUTFChars(s, nullptr); std::string r = c; e->ReleaseStringUTFChars(s, c); return r; }
extern "C" JNIEXPORT void JNICALL Java_it_lapesca_gioco_VrActivity_avvia(JNIEnv *e, jobject self, jstring s, jstring f, jstring l, jstring v) {
  static bool once = false; if (once) return; once = true; e->GetJavaVM(&host.vm); host.activity = e->NewGlobalRef(self); script = str(e, s); files = str(e, f); libs = str(e, l); api = str(e, v); int p[2]; if (!pipe(p)) { dup2(p[1], 1); dup2(p[1], 2); setvbuf(stdout, nullptr, _IOLBF, 0); setvbuf(stderr, nullptr, _IONBF, 0); pthread_t t; pthread_create(&t, nullptr, pump, (void *)(intptr_t)p[0]); }
  pthread_attr_t at; pthread_attr_init(&at); pthread_attr_setstacksize(&at, 16 << 20); pthread_t t; pthread_create(&t, &at, engine, nullptr); pthread_detach(t);
}
#endif
