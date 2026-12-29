// La Pesca per visore: pezzi comuni del programma nativo.
#pragma once
#include <EGL/egl.h>
#include <EGL/eglext.h>
#include <GLES3/gl32.h>
#define GL_GLEXT_PROTOTYPES 1
#include <GLES2/gl2ext.h>
#include <node_api.h>
#include <type_traits>
#include <utility>
#ifdef __ANDROID__
#include <android/log.h>
#include <jni.h>
void logLine(const char *, ...) __attribute__((format(printf, 1, 2)));
#define LOG(...) logLine(__VA_ARGS__)
struct AndroidHost { JavaVM *vm = nullptr; jobject activity = nullptr; };
extern AndroidHost host;
#else
#include <cstdio>
#define LOG(...) (fprintf(stderr, "[nativo] " __VA_ARGS__), fputc('\n', stderr))
#endif
struct Egl { EGLDisplay display = EGL_NO_DISPLAY; EGLConfig config = nullptr; EGLContext context = EGL_NO_CONTEXT; EGLSurface surface = EGL_NO_SURFACE; };
extern Egl egl;
bool eglStart();
void glExports(napi_env, napi_value);
void xrExports(napi_env, napi_value);
void audioExports(napi_env, napi_value);
void webpExports(napi_env, napi_value);
