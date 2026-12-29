// OpenGL ES 3 per il motore JavaScript. Le chiamate semplici si collegano da sole coi template; quelle con dati sono scritte a mano.
// Gli oggetti (texture, buffer…) qui sono numeri: l'aspetto "WebGL" lo dà vr/js/webgl.mjs.
#include "pesca.h"
#include <cstring>
#include <string>
#include <vector>

template <typename T> struct Arg { static T get(napi_env e, napi_value v) { if constexpr (std::is_floating_point_v<T>) { double d = 0; napi_get_value_double(e, v, &d); return (T)d; } else if constexpr (std::is_same_v<T, GLboolean>) { napi_valuetype t; napi_typeof(e, v, &t); if (t == napi_boolean) { bool b = false; napi_get_value_bool(e, v, &b); return b ? GL_TRUE : GL_FALSE; } int32_t i = 0; napi_get_value_int32(e, v, &i); return (GLboolean)(i != 0); } else { int64_t i = 0; napi_get_value_int64(e, v, &i); return (T)i; } } };
template <typename R> napi_value ret(napi_env e, R r) { napi_value v; if constexpr (std::is_same_v<R, GLboolean>) napi_get_boolean(e, r != 0, &v); else if constexpr (std::is_floating_point_v<R>) napi_create_double(e, r, &v); else napi_create_int64(e, (int64_t)r, &v); return v; }
template <auto F> struct Wrap;
template <typename R, typename... A, R (GL_APIENTRY *F)(A...)> struct Wrap<F> {
  template <size_t... I> static napi_value go(napi_env e, napi_value *v, std::index_sequence<I...>) { if constexpr (std::is_void_v<R>) { F(Arg<A>::get(e, v[I])...); return nullptr; } else return ret<R>(e, F(Arg<A>::get(e, v[I])...)); }
  static napi_value call(napi_env e, napi_callback_info i) { size_t n = sizeof...(A) ? sizeof...(A) : 1; napi_value v[sizeof...(A) ? sizeof...(A) : 1]; napi_get_cb_info(e, i, &n, v, nullptr, nullptr); return go(e, v, std::index_sequence_for<A...>{}); }
};

struct Data { uint8_t *p = nullptr; size_t bytes = 0, len = 0; };
// vista su un TypedArray, un DataView o un ArrayBuffer; null e undefined danno un puntatore vuoto
static Data data(napi_env e, napi_value v) { Data d; bool is = false; napi_is_typedarray(e, v, &is); if (is) { napi_typedarray_type t; void *p; napi_get_typedarray_info(e, v, &t, &d.len, &p, nullptr, nullptr); static const int S[] = {1, 1, 1, 2, 2, 4, 4, 4, 8, 8, 8}; d.p = (uint8_t *)p; d.bytes = d.len * S[t]; return d; } napi_is_arraybuffer(e, v, &is); if (is) { void *p; napi_get_arraybuffer_info(e, v, &p, &d.bytes); d.p = (uint8_t *)p; d.len = d.bytes; return d; } napi_is_dataview(e, v, &is); if (is) { void *p; napi_get_dataview_info(e, v, &d.bytes, &p, nullptr, nullptr); d.p = (uint8_t *)p; d.len = d.bytes; } return d; }
static std::string str(napi_env e, napi_value v) { size_t n = 0; napi_get_value_string_utf8(e, v, nullptr, 0, &n); std::string s(n, 0); napi_get_value_string_utf8(e, v, s.data(), n + 1, &n); return s; }
static napi_value js(napi_env e, const std::string &s) { napi_value v; napi_create_string_utf8(e, s.c_str(), s.size(), &v); return v; }
#define FN(name) static napi_value name(napi_env e, napi_callback_info info)
#define ARGS(N) size_t argc = N; napi_value a[N]; napi_get_cb_info(e, info, &argc, a, nullptr, nullptr)
#define I(k) Arg<GLint>::get(e, a[k])
#define L(k) Arg<int64_t>::get(e, a[k])

template <void (GL_APIENTRY *F)(GLsizei, GLuint *)> static napi_value gen(napi_env e, napi_callback_info) { GLuint o = 0; F(1, &o); return ret<GLuint>(e, o); }
template <void (GL_APIENTRY *F)(GLsizei, const GLuint *)> static napi_value del(napi_env e, napi_callback_info info) { ARGS(1); GLuint o = (GLuint)I(0); F(1, &o); return nullptr; }

FN(shaderSource) { ARGS(2); std::string s = str(e, a[1]); const char *p = s.c_str(); glShaderSource(I(0), 1, &p, nullptr); return nullptr; }
FN(getShaderInfoLog) { ARGS(1); GLint n = 0; glGetShaderiv(I(0), GL_INFO_LOG_LENGTH, &n); std::string s(n > 0 ? n : 1, 0); glGetShaderInfoLog(I(0), n, &n, s.data()); s.resize(n > 0 ? n : 0); return js(e, s); }
FN(getProgramInfoLog) { ARGS(1); GLint n = 0; glGetProgramiv(I(0), GL_INFO_LOG_LENGTH, &n); std::string s(n > 0 ? n : 1, 0); glGetProgramInfoLog(I(0), n, &n, s.data()); s.resize(n > 0 ? n : 0); return js(e, s); }
FN(getShaderiv) { ARGS(2); GLint r = 0; glGetShaderiv(I(0), I(1), &r); return ret<GLint>(e, r); }
FN(getProgramiv) { ARGS(2); GLint r = 0; glGetProgramiv(I(0), I(1), &r); return ret<GLint>(e, r); }
template <void (GL_APIENTRY *F)(GLuint, GLuint, GLsizei, GLsizei *, GLint *, GLenum *, GLchar *)> static napi_value active(napi_env e, napi_callback_info info) { ARGS(2); char b[256]; GLsizei n = 0; GLint size = 0; GLenum type = 0; F(I(0), I(1), sizeof b, &n, &size, &type, b); napi_value o; napi_create_object(e, &o); napi_set_named_property(e, o, "name", js(e, std::string(b, n))); napi_set_named_property(e, o, "size", ret<GLint>(e, size)); napi_set_named_property(e, o, "type", ret<GLenum>(e, type)); return o; }
FN(getUniformLocation) { ARGS(2); return ret<GLint>(e, glGetUniformLocation(I(0), str(e, a[1]).c_str())); }
FN(getAttribLocation) { ARGS(2); return ret<GLint>(e, glGetAttribLocation(I(0), str(e, a[1]).c_str())); }
FN(bindAttribLocation) { ARGS(3); glBindAttribLocation(I(0), I(1), str(e, a[2]).c_str()); return nullptr; }
FN(getUniformBlockIndex) { ARGS(2); return ret<GLuint>(e, glGetUniformBlockIndex(I(0), str(e, a[1]).c_str())); }
template <void (GL_APIENTRY *F)(GLint, GLsizei, const GLfloat *), int N> static napi_value ufv(napi_env e, napi_callback_info info) { ARGS(2); Data d = data(e, a[1]); if (d.p) F(I(0), (GLsizei)(d.len / N), (const GLfloat *)d.p); return nullptr; }
template <void (GL_APIENTRY *F)(GLint, GLsizei, const GLint *), int N> static napi_value uiv(napi_env e, napi_callback_info info) { ARGS(2); Data d = data(e, a[1]); if (d.p) F(I(0), (GLsizei)(d.len / N), (const GLint *)d.p); return nullptr; }
template <void (GL_APIENTRY *F)(GLint, GLsizei, const GLuint *), int N> static napi_value uuv(napi_env e, napi_callback_info info) { ARGS(2); Data d = data(e, a[1]); if (d.p) F(I(0), (GLsizei)(d.len / N), (const GLuint *)d.p); return nullptr; }
template <void (GL_APIENTRY *F)(GLint, GLsizei, GLboolean, const GLfloat *), int N> static napi_value umv(napi_env e, napi_callback_info info) { ARGS(3); Data d = data(e, a[2]); if (d.p) F(I(0), (GLsizei)(d.len / N), Arg<GLboolean>::get(e, a[1]), (const GLfloat *)d.p); return nullptr; }
template <void (GL_APIENTRY *F)(GLuint, const GLfloat *)> static napi_value vfv(napi_env e, napi_callback_info info) { ARGS(2); Data d = data(e, a[1]); if (d.p) F(I(0), (const GLfloat *)d.p); return nullptr; }

FN(bufferSize) { ARGS(3); glBufferData(I(0), L(1), nullptr, I(2)); return nullptr; }                                        // target, byte, uso
FN(bufferData) { ARGS(5); Data d = data(e, a[1]); glBufferData(I(0), L(4), d.p + L(3), I(2)); return nullptr; }             // target, dati, uso, da, byte
FN(bufferSubData) { ARGS(5); Data d = data(e, a[2]); glBufferSubData(I(0), L(1), L(4), d.p + L(3)); return nullptr; }       // target, dove, dati, da, byte
FN(vertexAttribPointer) { ARGS(6); glVertexAttribPointer(I(0), I(1), I(2), Arg<GLboolean>::get(e, a[3]), I(4), (void *)(intptr_t)L(5)); return nullptr; }
FN(vertexAttribIPointer) { ARGS(5); glVertexAttribIPointer(I(0), I(1), I(2), I(3), (void *)(intptr_t)L(4)); return nullptr; }
FN(drawElements) { ARGS(4); glDrawElements(I(0), I(1), I(2), (void *)(intptr_t)L(3)); return nullptr; }
FN(drawElementsInstanced) { ARGS(5); glDrawElementsInstanced(I(0), I(1), I(2), (void *)(intptr_t)L(3), I(4)); return nullptr; }

// Immagini capovolte o con l'alfa premoltiplicato, come chiede WebGL (solo RGBA a 8 bit)
static std::vector<uint8_t> tmp;
static const void *pixels(const Data &d, size_t off, int w, int h, int flip, int pre) { if (!d.p) return nullptr; const uint8_t *s = d.p + off; if ((!flip && !pre) || d.bytes - off < (size_t)w * h * 4) return s; tmp.resize((size_t)w * h * 4); for (int y = 0; y < h; y++) { const uint8_t *q = s + (size_t)(flip ? h - 1 - y : y) * w * 4; uint8_t *t = tmp.data() + (size_t)y * w * 4; if (!pre) { memcpy(t, q, (size_t)w * 4); continue; } for (int x = 0; x < w; x++, q += 4, t += 4) { unsigned A = q[3]; t[0] = (q[0] * A + 127) / 255; t[1] = (q[1] * A + 127) / 255; t[2] = (q[2] * A + 127) / 255; t[3] = A; } } return tmp.data(); }
FN(texImage2D) { ARGS(11); Data d = data(e, a[7]); glTexImage2D(I(0), I(1), I(2), I(3), I(4), 0, I(5), I(6), pixels(d, L(8), I(3), I(4), I(9), I(10))); return nullptr; }             // target, livello, interno, w, h, formato, tipo, dati, da, capovolgi, premoltiplica
FN(texSubImage2D) { ARGS(12); Data d = data(e, a[8]); glTexSubImage2D(I(0), I(1), I(2), I(3), I(4), I(5), I(6), I(7), pixels(d, L(9), I(4), I(5), I(10), I(11))); return nullptr; } // target, livello, x, y, w, h, formato, tipo, dati, da, …
FN(texImage3D) { ARGS(10); Data d = data(e, a[8]); glTexImage3D(I(0), I(1), I(2), I(3), I(4), I(5), 0, I(6), I(7), d.p ? d.p + L(9) : nullptr); return nullptr; }
FN(texSubImage3D) { ARGS(12); Data d = data(e, a[10]); glTexSubImage3D(I(0), I(1), I(2), I(3), I(4), I(5), I(6), I(7), I(8), I(9), d.p ? d.p + L(11) : nullptr); return nullptr; }
FN(readPixels) { ARGS(7); Data d = data(e, a[6]); if (d.p) glReadPixels(I(0), I(1), I(2), I(3), I(4), I(5), d.p); return nullptr; }
FN(getInteger) { ARGS(1); GLint v[4] = {0, 0, 0, 0}; glGetIntegerv(I(0), v); return ret<GLint>(e, v[0]); }
FN(getInteger4) { ARGS(2); GLint v[4] = {0, 0, 0, 0}; glGetIntegerv(I(0), v); Data d = data(e, a[1]); if (d.p) memcpy(d.p, v, sizeof v); return nullptr; }
FN(getFloat) { ARGS(1); GLfloat v[4] = {0, 0, 0, 0}; glGetFloatv(I(0), v); return ret<double>(e, v[0]); }
FN(getString) { ARGS(1); const GLubyte *s = glGetString(I(0)); return js(e, s ? (const char *)s : ""); }
FN(drawBuffers) { ARGS(1); Data d = data(e, a[0]); glDrawBuffers((GLsizei)d.len, (const GLenum *)d.p); return nullptr; }
FN(invalidateFramebuffer) { ARGS(2); Data d = data(e, a[1]); glInvalidateFramebuffer(I(0), (GLsizei)d.len, (const GLenum *)d.p); return nullptr; }
FN(clearBufferiv) { ARGS(3); Data d = data(e, a[2]); if (d.p) glClearBufferiv(I(0), I(1), (const GLint *)d.p); return nullptr; }
FN(clearBufferuiv) { ARGS(3); Data d = data(e, a[2]); if (d.p) glClearBufferuiv(I(0), I(1), (const GLuint *)d.p); return nullptr; }
FN(clearBufferfv) { ARGS(3); Data d = data(e, a[2]); if (d.p) glClearBufferfv(I(0), I(1), (const GLfloat *)d.p); return nullptr; }
FN(getShaderPrecision) { ARGS(2); GLint r[2] = {0, 0}, p = 0; glGetShaderPrecisionFormat(I(0), I(1), r, &p); return ret<GLint>(e, p); }

#define G(n) {#n, Wrap<&gl##n>::call}
struct Entry { const char *name; napi_callback fn; };
void glExports(napi_env e, napi_value out) {
  static const Entry T[] = {
    G(ActiveTexture), G(AttachShader), G(BindBuffer), G(BindBufferBase), G(BindFramebuffer), G(BindRenderbuffer), G(BindTexture), G(BindVertexArray), G(BlendColor), G(BlendEquation), G(BlendEquationSeparate), G(BlendFunc), G(BlendFuncSeparate), G(BlitFramebuffer), G(Clear), G(ClearColor), G(ClearStencil), G(ColorMask), G(CompileShader), G(CopyTexSubImage2D), G(CopyTexSubImage3D), G(CreateProgram), G(CreateShader), G(CullFace), G(DeleteProgram), G(DeleteShader), G(DepthFunc), G(DepthMask), G(DetachShader), G(Disable), G(DisableVertexAttribArray), G(DrawArrays), G(DrawArraysInstanced), G(Enable), G(EnableVertexAttribArray), G(Finish), G(Flush), G(FramebufferRenderbuffer), G(FramebufferTexture2D), G(FramebufferTextureLayer), G(FrontFace), G(GenerateMipmap), G(GetError), G(LineWidth), G(LinkProgram), G(PixelStorei), G(PolygonOffset), G(ReadBuffer), G(RenderbufferStorage), G(RenderbufferStorageMultisample), G(Scissor), G(StencilFunc), G(StencilMask), G(StencilOp), G(StencilFuncSeparate), G(StencilOpSeparate), G(StencilMaskSeparate), G(TexParameterf), G(TexParameteri), G(TexStorage2D), G(TexStorage3D), G(CheckFramebufferStatus),
    G(Uniform1f), G(Uniform2f), G(Uniform3f), G(Uniform4f), G(Uniform1i), G(Uniform2i), G(Uniform3i), G(Uniform4i), G(Uniform1ui), G(Uniform2ui), G(Uniform3ui), G(Uniform4ui), G(UniformBlockBinding), G(UseProgram), G(VertexAttribDivisor), G(Viewport), {"ClearDepth", Wrap<&glClearDepthf>::call},
    {"createBuffer", gen<glGenBuffers>}, {"createFramebuffer", gen<glGenFramebuffers>}, {"createRenderbuffer", gen<glGenRenderbuffers>}, {"createTexture", gen<glGenTextures>}, {"createVertexArray", gen<glGenVertexArrays>}, {"deleteBuffer", del<glDeleteBuffers>}, {"deleteFramebuffer", del<glDeleteFramebuffers>}, {"deleteRenderbuffer", del<glDeleteRenderbuffers>}, {"deleteTexture", del<glDeleteTextures>}, {"deleteVertexArray", del<glDeleteVertexArrays>},
    {"uniform1fv", ufv<glUniform1fv, 1>}, {"uniform2fv", ufv<glUniform2fv, 2>}, {"uniform3fv", ufv<glUniform3fv, 3>}, {"uniform4fv", ufv<glUniform4fv, 4>}, {"uniform1iv", uiv<glUniform1iv, 1>}, {"uniform2iv", uiv<glUniform2iv, 2>}, {"uniform3iv", uiv<glUniform3iv, 3>}, {"uniform4iv", uiv<glUniform4iv, 4>}, {"uniform1uiv", uuv<glUniform1uiv, 1>}, {"uniform2uiv", uuv<glUniform2uiv, 2>}, {"uniform3uiv", uuv<glUniform3uiv, 3>}, {"uniform4uiv", uuv<glUniform4uiv, 4>}, {"uniformMatrix2fv", umv<glUniformMatrix2fv, 4>}, {"uniformMatrix3fv", umv<glUniformMatrix3fv, 9>}, {"uniformMatrix4fv", umv<glUniformMatrix4fv, 16>}, {"vertexAttrib1fv", vfv<glVertexAttrib1fv>}, {"vertexAttrib2fv", vfv<glVertexAttrib2fv>}, {"vertexAttrib3fv", vfv<glVertexAttrib3fv>}, {"vertexAttrib4fv", vfv<glVertexAttrib4fv>},
    {"getActiveUniform", active<glGetActiveUniform>}, {"getActiveAttrib", active<glGetActiveAttrib>},
#define M(n) {#n, n}
    M(shaderSource), M(getShaderInfoLog), M(getProgramInfoLog), M(getShaderiv), M(getProgramiv), M(getUniformLocation), M(getAttribLocation), M(bindAttribLocation), M(getUniformBlockIndex), M(bufferSize), M(bufferData), M(bufferSubData), M(vertexAttribPointer), M(vertexAttribIPointer), M(drawElements), M(drawElementsInstanced), M(texImage2D), M(texSubImage2D), M(texImage3D), M(texSubImage3D), M(readPixels), M(getInteger), M(getInteger4), M(getFloat), M(getString), M(drawBuffers), M(invalidateFramebuffer), M(clearBufferiv), M(clearBufferuiv), M(clearBufferfv), M(getShaderPrecision),
  };
  for (const Entry &t : T) { napi_value f; napi_create_function(e, t.name, NAPI_AUTO_LENGTH, t.fn, nullptr, &f); napi_set_named_property(e, out, t.name, f); }
}
