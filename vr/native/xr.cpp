// Il visore, con OpenXR: sessione, occhi, controller, mani, vibrazione. A ogni fotogramma riempie una tabella di numeri
// che vr/js/webxr.mjs traduce nelle stesse forme che il gioco già conosce.
#include "pesca.h"
#ifdef __ANDROID__
#define XR_USE_PLATFORM_ANDROID
#define XR_USE_GRAPHICS_API_OPENGL_ES
#else
#define XR_USE_PLATFORM_EGL
#define XR_USE_GRAPHICS_API_OPENGL_ES
#define XR_USE_GRAPHICS_API_OPENGL
#endif
#include <openxr/openxr.h>
#include <openxr/openxr_platform.h>
#ifdef __ANDROID__
#include <unistd.h>
#endif
#include <cmath>
#include <cstring>
#include <string>
#include <vector>

#define XR_CHECK(x) check((x), #x)
static XrInstance inst = XR_NULL_HANDLE; static XrSystemId sys = XR_NULL_SYSTEM_ID; static XrSession ses = XR_NULL_HANDLE; static XrSessionState state = XR_SESSION_STATE_UNKNOWN;
static XrSpace room = XR_NULL_HANDLE, head = XR_NULL_HANDLE; static float roomY = 0; static bool running = false, quit = false, begun = false; static std::string error;
static XrSwapchain chain = XR_NULL_HANDLE; static uint32_t W = 0, H = 0; static int samples = 4; static float scale = 1; static std::vector<GLuint> images, fbos; static GLuint depth = 0; static uint32_t index_ = 0; static XrFrameState frame{XR_TYPE_FRAME_STATE}; static XrView views[2]; static XrPosef eyePose[2]; static XrFovf eyeFov[2]; static bool viewsOk = false;
static XrActionSet set = XR_NULL_HANDLE; static XrAction aGrip, aAim, aTrig, aSqz, aStick, aA, aB, aClick, aBuzz; static XrPath handPath[2]; static XrSpace gripSp[2], aimSp[2]; static bool controller[2] = {false, false};
static XrHandTrackerEXT hands[2] = {XR_NULL_HANDLE, XR_NULL_HANDLE}; static PFN_xrCreateHandTrackerEXT pCreateHand; static PFN_xrLocateHandJointsEXT pLocateHand;
static PFNGLRENDERBUFFERSTORAGEMULTISAMPLEEXTPROC rbStorageMS; static PFNGLFRAMEBUFFERTEXTURE2DMULTISAMPLEEXTPROC fbTexMS;

static bool check(XrResult r, const char *what) { if (XR_SUCCEEDED(r)) return true; char b[XR_MAX_RESULT_STRING_SIZE] = "?"; if (inst) xrResultToString(inst, r, b); else snprintf(b, sizeof b, "%d", (int)r); LOG("OpenXR %s: %s", what, b); if (error.empty()) error = std::string(what) + ": " + b; return false; }
template <typename T> static bool proc(const char *n, T &f) { return XR_SUCCEEDED(xrGetInstanceProcAddr(inst, n, (PFN_xrVoidFunction *)&f)); }
static XrPath path(const char *s) { XrPath p = XR_NULL_PATH; xrStringToPath(inst, s, &p); return p; }
static XrPosef identity() { XrPosef p{}; p.orientation.w = 1; return p; }

static std::vector<std::string> have; static bool has(const char *n) { for (auto &s : have) if (s == n) return true; return false; }
static bool createInstance() {
#ifdef __ANDROID__
  PFN_xrInitializeLoaderKHR init = nullptr; if (XR_SUCCEEDED(xrGetInstanceProcAddr(XR_NULL_HANDLE, "xrInitializeLoaderKHR", (PFN_xrVoidFunction *)&init)) && init) { XrLoaderInitInfoAndroidKHR i{XR_TYPE_LOADER_INIT_INFO_ANDROID_KHR}; i.applicationVM = host.vm; i.applicationContext = host.activity; if (!XR_CHECK(init((const XrLoaderInitInfoBaseHeaderKHR *)&i))) return false; }
#endif
  uint32_t n = 0; if (!XR_CHECK(xrEnumerateInstanceExtensionProperties(nullptr, 0, &n, nullptr))) return false; std::vector<XrExtensionProperties> p(n, {XR_TYPE_EXTENSION_PROPERTIES}); xrEnumerateInstanceExtensionProperties(nullptr, n, &n, p.data()); for (auto &x : p) have.push_back(x.extensionName);
  std::vector<const char *> use; auto want = [&](const char *s) { if (has(s)) use.push_back(s); return has(s); };
#ifdef __ANDROID__
  want(XR_KHR_ANDROID_CREATE_INSTANCE_EXTENSION_NAME); want(XR_KHR_ANDROID_THREAD_SETTINGS_EXTENSION_NAME); if (!want(XR_KHR_OPENGL_ES_ENABLE_EXTENSION_NAME)) { error = "il visore non offre OpenGL ES"; return false; }
#else
  want("XR_MNDX_egl_enable"); if (!want("XR_KHR_opengl_es_enable")) want("XR_KHR_opengl_enable"); want("XR_MND_headless");
#endif
  want(XR_EXT_HAND_TRACKING_EXTENSION_NAME); want(XR_EXT_HAND_TRACKING_DATA_SOURCE_EXTENSION_NAME); want(XR_EXT_LOCAL_FLOOR_EXTENSION_NAME); want(XR_FB_DISPLAY_REFRESH_RATE_EXTENSION_NAME); want(XR_EXT_PERFORMANCE_SETTINGS_EXTENSION_NAME); want(XR_FB_SWAPCHAIN_UPDATE_STATE_EXTENSION_NAME); want(XR_FB_FOVEATION_EXTENSION_NAME); want(XR_FB_FOVEATION_CONFIGURATION_EXTENSION_NAME);
  XrInstanceCreateInfo ci{XR_TYPE_INSTANCE_CREATE_INFO}; strcpy(ci.applicationInfo.applicationName, "La Pesca"); ci.applicationInfo.applicationVersion = 1; strcpy(ci.applicationInfo.engineName, "La Pesca"); ci.applicationInfo.apiVersion = XR_MAKE_VERSION(1, 0, 34); ci.enabledExtensionCount = (uint32_t)use.size(); ci.enabledExtensionNames = use.data();
#ifdef __ANDROID__
  XrInstanceCreateInfoAndroidKHR ai{XR_TYPE_INSTANCE_CREATE_INFO_ANDROID_KHR}; ai.applicationVM = host.vm; ai.applicationActivity = host.activity; ci.next = &ai;
#endif
  if (!XR_CHECK(xrCreateInstance(&ci, &inst))) return false; XrInstanceProperties ip{XR_TYPE_INSTANCE_PROPERTIES}; xrGetInstanceProperties(inst, &ip); LOG("OpenXR: %s", ip.runtimeName);
  XrSystemGetInfo si{XR_TYPE_SYSTEM_GET_INFO}; si.formFactor = XR_FORM_FACTOR_HEAD_MOUNTED_DISPLAY; return XR_CHECK(xrGetSystem(inst, &si, &sys));
}
static bool createSession() {
#ifdef __ANDROID__
  PFN_xrGetOpenGLESGraphicsRequirementsKHR req; XrGraphicsRequirementsOpenGLESKHR gr{XR_TYPE_GRAPHICS_REQUIREMENTS_OPENGL_ES_KHR}; if (proc("xrGetOpenGLESGraphicsRequirementsKHR", req)) XR_CHECK(req(inst, sys, &gr));
  XrGraphicsBindingOpenGLESAndroidKHR gb{XR_TYPE_GRAPHICS_BINDING_OPENGL_ES_ANDROID_KHR}; gb.display = egl.display; gb.config = egl.config; gb.context = egl.context;
#else
  if (has("XR_KHR_opengl_es_enable")) { PFN_xrGetOpenGLESGraphicsRequirementsKHR req; XrGraphicsRequirementsOpenGLESKHR gr{XR_TYPE_GRAPHICS_REQUIREMENTS_OPENGL_ES_KHR}; if (proc("xrGetOpenGLESGraphicsRequirementsKHR", req)) XR_CHECK(req(inst, sys, &gr)); } else { PFN_xrGetOpenGLGraphicsRequirementsKHR req; XrGraphicsRequirementsOpenGLKHR gr{XR_TYPE_GRAPHICS_REQUIREMENTS_OPENGL_KHR}; if (proc("xrGetOpenGLGraphicsRequirementsKHR", req)) XR_CHECK(req(inst, sys, &gr)); }
  XrGraphicsBindingEGLMNDX gb{XR_TYPE_GRAPHICS_BINDING_EGL_MNDX}; gb.getProcAddress = eglGetProcAddress; gb.display = egl.display; gb.config = egl.config; gb.context = egl.context;
#endif
  XrSessionCreateInfo ci{XR_TYPE_SESSION_CREATE_INFO}; ci.next = &gb; ci.systemId = sys; if (!XR_CHECK(xrCreateSession(inst, &ci, &ses))) return false;
  // pavimento: prima "local floor" (segue il tasto che ricentra), poi la stanza, infine l'altezza stimata
  XrReferenceSpaceCreateInfo rs{XR_TYPE_REFERENCE_SPACE_CREATE_INFO}; rs.poseInReferenceSpace = identity(); bool ok = false; if (has(XR_EXT_LOCAL_FLOOR_EXTENSION_NAME)) { rs.referenceSpaceType = XR_REFERENCE_SPACE_TYPE_LOCAL_FLOOR_EXT; ok = XR_SUCCEEDED(xrCreateReferenceSpace(ses, &rs, &room)); }
  if (!ok) { rs.referenceSpaceType = XR_REFERENCE_SPACE_TYPE_STAGE; ok = XR_SUCCEEDED(xrCreateReferenceSpace(ses, &rs, &room)); } if (!ok) { rs.referenceSpaceType = XR_REFERENCE_SPACE_TYPE_LOCAL; roomY = 1.6f; if (!XR_CHECK(xrCreateReferenceSpace(ses, &rs, &room))) return false; } rs.referenceSpaceType = XR_REFERENCE_SPACE_TYPE_VIEW; return XR_CHECK(xrCreateReferenceSpace(ses, &rs, &head));
}
static bool createSwapchain() {
  uint32_t n = 0; XrViewConfigurationView vc[2] = {{XR_TYPE_VIEW_CONFIGURATION_VIEW}, {XR_TYPE_VIEW_CONFIGURATION_VIEW}}; if (!XR_CHECK(xrEnumerateViewConfigurationViews(inst, sys, XR_VIEW_CONFIGURATION_TYPE_PRIMARY_STEREO, 2, &n, vc))) return false;
  W = ((uint32_t)(vc[0].recommendedImageRectWidth * scale) + 7) & ~7u; H = ((uint32_t)(vc[0].recommendedImageRectHeight * scale) + 7) & ~7u; uint32_t nf = 0; xrEnumerateSwapchainFormats(ses, 0, &nf, nullptr); std::vector<int64_t> f(nf); xrEnumerateSwapchainFormats(ses, nf, &nf, f.data()); int64_t fmt = 0; for (int64_t w : {(int64_t)GL_SRGB8_ALPHA8, (int64_t)GL_RGBA8}) { for (int64_t x : f) if (x == w) { fmt = w; break; } if (fmt) break; } if (!fmt) { error = "formato immagine non trovato"; return false; }
  XrSwapchainCreateInfo ci{XR_TYPE_SWAPCHAIN_CREATE_INFO}; ci.usageFlags = XR_SWAPCHAIN_USAGE_COLOR_ATTACHMENT_BIT | XR_SWAPCHAIN_USAGE_SAMPLED_BIT; ci.format = fmt; ci.sampleCount = 1; ci.width = W * 2; ci.height = H; ci.faceCount = ci.arraySize = ci.mipCount = 1; XrSwapchainCreateInfoFoveationFB fo{XR_TYPE_SWAPCHAIN_CREATE_INFO_FOVEATION_FB}; const bool fov = has(XR_FB_FOVEATION_EXTENSION_NAME) && has(XR_FB_FOVEATION_CONFIGURATION_EXTENSION_NAME) && has(XR_FB_SWAPCHAIN_UPDATE_STATE_EXTENSION_NAME); if (fov) { fo.flags = XR_SWAPCHAIN_CREATE_FOVEATION_SCALED_BIN_BIT_FB; ci.next = &fo; }
  if (XR_FAILED(xrCreateSwapchain(ses, &ci, &chain))) { ci.next = nullptr; if (!XR_CHECK(xrCreateSwapchain(ses, &ci, &chain))) return false; }
#ifdef __ANDROID__
  using Image = XrSwapchainImageOpenGLESKHR; const XrStructureType it = XR_TYPE_SWAPCHAIN_IMAGE_OPENGL_ES_KHR;
#else
  using Image = XrSwapchainImageOpenGLKHR; const XrStructureType it = has("XR_KHR_opengl_es_enable") ? XR_TYPE_SWAPCHAIN_IMAGE_OPENGL_ES_KHR : XR_TYPE_SWAPCHAIN_IMAGE_OPENGL_KHR;
#endif
  xrEnumerateSwapchainImages(chain, 0, &n, nullptr); std::vector<Image> im(n, {it}); if (!XR_CHECK(xrEnumerateSwapchainImages(chain, n, &n, (XrSwapchainImageBaseHeader *)im.data()))) return false;
  // un framebuffer per immagine; l'antialias lo fa la scheda dentro la sua memoria veloce, senza copie
  rbStorageMS = (PFNGLRENDERBUFFERSTORAGEMULTISAMPLEEXTPROC)eglGetProcAddress("glRenderbufferStorageMultisampleEXT"); fbTexMS = (PFNGLFRAMEBUFFERTEXTURE2DMULTISAMPLEEXTPROC)eglGetProcAddress("glFramebufferTexture2DMultisampleEXT"); const char *ex = (const char *)glGetString(GL_EXTENSIONS); const bool can = samples > 1 && rbStorageMS && fbTexMS && ex && strstr(ex, "GL_EXT_multisampled_render_to_texture");
  auto build = [&](bool ms) { glGenRenderbuffers(1, &depth); glBindRenderbuffer(GL_RENDERBUFFER, depth); if (ms) rbStorageMS(GL_RENDERBUFFER, samples, GL_DEPTH24_STENCIL8, W * 2, H); else glRenderbufferStorage(GL_RENDERBUFFER, GL_DEPTH24_STENCIL8, W * 2, H); glBindRenderbuffer(GL_RENDERBUFFER, 0);
    for (auto &i : im) { GLuint fb; images.push_back(i.image); glBindTexture(GL_TEXTURE_2D, i.image); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE); glBindTexture(GL_TEXTURE_2D, 0);
      glGenFramebuffers(1, &fb); fbos.push_back(fb); glBindFramebuffer(GL_FRAMEBUFFER, fb); if (ms) fbTexMS(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, GL_TEXTURE_2D, i.image, 0, samples); else glFramebufferTexture2D(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, GL_TEXTURE_2D, i.image, 0); glFramebufferRenderbuffer(GL_FRAMEBUFFER, GL_DEPTH_STENCIL_ATTACHMENT, GL_RENDERBUFFER, depth); const GLenum s = glCheckFramebufferStatus(GL_FRAMEBUFFER); if (s != GL_FRAMEBUFFER_COMPLETE) { LOG("framebuffer incompleto (%s): 0x%x", ms ? "con antialias" : "semplice", s); return false; } }
    return true; };
  bool made = can && build(true); if (!made) { glBindFramebuffer(GL_FRAMEBUFFER, 0); if (!fbos.empty()) glDeleteFramebuffers((GLsizei)fbos.size(), fbos.data()); if (depth) glDeleteRenderbuffers(1, &depth); fbos.clear(); images.clear(); samples = 0; made = build(false); } if (!made) { error = "framebuffer incompleto"; return false; }
  glBindFramebuffer(GL_FRAMEBUFFER, 0); glDisable(0x8DB9); while (glGetError()) { } // GL_FRAMEBUFFER_SRGB_EXT spento: i colori escono dallo shader già pronti per lo schermo
  LOG("occhi: %ux%u, %d campioni, formato 0x%x, %zu immagini", W, H, samples, (int)fmt, images.size());
  if (fov) { PFN_xrCreateFoveationProfileFB cp; PFN_xrDestroyFoveationProfileFB dp; PFN_xrUpdateSwapchainFB up; if (proc("xrCreateFoveationProfileFB", cp) && proc("xrDestroyFoveationProfileFB", dp) && proc("xrUpdateSwapchainFB", up)) { XrFoveationLevelProfileCreateInfoFB lv{XR_TYPE_FOVEATION_LEVEL_PROFILE_CREATE_INFO_FB}; lv.level = XR_FOVEATION_LEVEL_MEDIUM_FB; lv.dynamic = XR_FOVEATION_DYNAMIC_LEVEL_ENABLED_FB; XrFoveationProfileCreateInfoFB pi{XR_TYPE_FOVEATION_PROFILE_CREATE_INFO_FB}; pi.next = &lv; XrFoveationProfileFB pr; if (XR_SUCCEEDED(cp(ses, &pi, &pr))) { XrSwapchainStateFoveationFB st{XR_TYPE_SWAPCHAIN_STATE_FOVEATION_FB}; st.profile = pr; XR_CHECK(up(chain, (XrSwapchainStateBaseHeaderFB *)&st)); dp(pr); } } }
  return true;
}
static XrAction action(XrActionType t, const char *n) { XrActionCreateInfo i{XR_TYPE_ACTION_CREATE_INFO}; i.actionType = t; strcpy(i.actionName, n); strcpy(i.localizedActionName, n); i.countSubactionPaths = 2; i.subactionPaths = handPath; XrAction a = XR_NULL_HANDLE; XR_CHECK(xrCreateAction(set, &i, &a)); return a; }
static bool createInput() {
  handPath[0] = path("/user/hand/left"); handPath[1] = path("/user/hand/right"); XrActionSetCreateInfo si{XR_TYPE_ACTION_SET_CREATE_INFO}; strcpy(si.actionSetName, "pesca"); strcpy(si.localizedActionSetName, "Pesca"); if (!XR_CHECK(xrCreateActionSet(inst, &si, &set))) return false;
  aGrip = action(XR_ACTION_TYPE_POSE_INPUT, "presa"); aAim = action(XR_ACTION_TYPE_POSE_INPUT, "mira"); aTrig = action(XR_ACTION_TYPE_FLOAT_INPUT, "grilletto"); aSqz = action(XR_ACTION_TYPE_FLOAT_INPUT, "stretta"); aStick = action(XR_ACTION_TYPE_VECTOR2F_INPUT, "levetta"); aA = action(XR_ACTION_TYPE_BOOLEAN_INPUT, "basso"); aB = action(XR_ACTION_TYPE_BOOLEAN_INPUT, "alto"); aClick = action(XR_ACTION_TYPE_BOOLEAN_INPUT, "levetta_giu"); aBuzz = action(XR_ACTION_TYPE_VIBRATION_OUTPUT, "vibra");
  struct B { XrAction a; const char *l, *r; }; const B b[] = {{aGrip, "/input/grip/pose", "/input/grip/pose"}, {aAim, "/input/aim/pose", "/input/aim/pose"}, {aTrig, "/input/trigger/value", "/input/trigger/value"}, {aSqz, "/input/squeeze/value", "/input/squeeze/value"}, {aStick, "/input/thumbstick", "/input/thumbstick"}, {aA, "/input/x/click", "/input/a/click"}, {aB, "/input/y/click", "/input/b/click"}, {aClick, "/input/thumbstick/click", "/input/thumbstick/click"}, {aBuzz, "/output/haptic", "/output/haptic"}};
  std::vector<XrActionSuggestedBinding> v; for (auto &q : b) for (int h = 0; h < 2; h++) v.push_back({q.a, path((std::string(h ? "/user/hand/right" : "/user/hand/left") + (h ? q.r : q.l)).c_str())}); XrInteractionProfileSuggestedBinding sb{XR_TYPE_INTERACTION_PROFILE_SUGGESTED_BINDING}; sb.interactionProfile = path("/interaction_profiles/oculus/touch_controller"); sb.countSuggestedBindings = (uint32_t)v.size(); sb.suggestedBindings = v.data(); XR_CHECK(xrSuggestInteractionProfileBindings(inst, &sb));
  for (int h = 0; h < 2; h++) { XrActionSpaceCreateInfo c{XR_TYPE_ACTION_SPACE_CREATE_INFO}; c.subactionPath = handPath[h]; c.poseInActionSpace = identity(); c.action = aGrip; XR_CHECK(xrCreateActionSpace(ses, &c, &gripSp[h])); c.action = aAim; XR_CHECK(xrCreateActionSpace(ses, &c, &aimSp[h])); }
#ifndef __ANDROID__ // il visore simulato delle prove ha solo controller semplici
  { const char *q[][2] = {{"/input/grip/pose", 0}, {"/input/aim/pose", 0}, {"/input/select/click", 0}, {"/input/menu/click", 0}, {"/output/haptic", 0}}; XrAction ac[] = {aGrip, aAim, aTrig, aA, aBuzz}; std::vector<XrActionSuggestedBinding> w; for (int i = 0; i < 5; i++) for (int h = 0; h < 2; h++) w.push_back({ac[i], path((std::string(h ? "/user/hand/right" : "/user/hand/left") + q[i][0]).c_str())}); XrInteractionProfileSuggestedBinding s2{XR_TYPE_INTERACTION_PROFILE_SUGGESTED_BINDING}; s2.interactionProfile = path("/interaction_profiles/khr/simple_controller"); s2.countSuggestedBindings = (uint32_t)w.size(); s2.suggestedBindings = w.data(); XR_CHECK(xrSuggestInteractionProfileBindings(inst, &s2)); }
#endif
  XrSessionActionSetsAttachInfo at{XR_TYPE_SESSION_ACTION_SETS_ATTACH_INFO}; at.countActionSets = 1; at.actionSets = &set; XR_CHECK(xrAttachSessionActionSets(ses, &at));
  XrSystemHandTrackingPropertiesEXT hp{XR_TYPE_SYSTEM_HAND_TRACKING_PROPERTIES_EXT}; XrSystemProperties sp{XR_TYPE_SYSTEM_PROPERTIES}; if (has(XR_EXT_HAND_TRACKING_EXTENSION_NAME)) { sp.next = &hp; xrGetSystemProperties(inst, sys, &sp); if (hp.supportsHandTracking && proc("xrCreateHandTrackerEXT", pCreateHand) && proc("xrLocateHandJointsEXT", pLocateHand)) for (int h = 0; h < 2; h++) { XrHandTrackerCreateInfoEXT c{XR_TYPE_HAND_TRACKER_CREATE_INFO_EXT}; c.hand = h ? XR_HAND_RIGHT_EXT : XR_HAND_LEFT_EXT; c.handJointSet = XR_HAND_JOINT_SET_DEFAULT_EXT; XrHandTrackingDataSourceEXT src[] = {XR_HAND_TRACKING_DATA_SOURCE_UNOBSTRUCTED_EXT}; XrHandTrackingDataSourceInfoEXT di{XR_TYPE_HAND_TRACKING_DATA_SOURCE_INFO_EXT}; di.requestedDataSourceCount = 1; di.requestedDataSources = src; if (has(XR_EXT_HAND_TRACKING_DATA_SOURCE_EXTENSION_NAME)) c.next = &di; XR_CHECK(pCreateHand(ses, &c, &hands[h])); } } LOG("mani nude: %s", hands[0] ? "sì" : "no");
  error.clear(); return true;
}
static void tune() {
#ifdef __ANDROID__
  PFN_xrSetAndroidApplicationThreadKHR th; if (has(XR_KHR_ANDROID_THREAD_SETTINGS_EXTENSION_NAME) && proc("xrSetAndroidApplicationThreadKHR", th)) th(ses, XR_ANDROID_THREAD_TYPE_RENDERER_MAIN_KHR, (uint32_t)gettid());
#endif
  // 72 immagini al secondo e scheda al livello giusto per tenerle
  PFN_xrRequestDisplayRefreshRateFB rr; if (has(XR_FB_DISPLAY_REFRESH_RATE_EXTENSION_NAME) && proc("xrRequestDisplayRefreshRateFB", rr)) rr(ses, 72); PFN_xrPerfSettingsSetPerformanceLevelEXT pl; if (has(XR_EXT_PERFORMANCE_SETTINGS_EXTENSION_NAME) && proc("xrPerfSettingsSetPerformanceLevelEXT", pl)) { pl(ses, XR_PERF_SETTINGS_DOMAIN_CPU_EXT, XR_PERF_SETTINGS_LEVEL_SUSTAINED_HIGH_EXT); pl(ses, XR_PERF_SETTINGS_DOMAIN_GPU_EXT, XR_PERF_SETTINGS_LEVEL_SUSTAINED_HIGH_EXT); }
}
static void events() {
  XrEventDataBuffer ev{XR_TYPE_EVENT_DATA_BUFFER}; while (xrPollEvent(inst, &ev) == XR_SUCCESS) {
    if (ev.type == XR_TYPE_EVENT_DATA_SESSION_STATE_CHANGED) { auto &s = *(XrEventDataSessionStateChanged *)&ev; state = s.state; LOG("stato %d", (int)state); if (state == XR_SESSION_STATE_READY) { XrSessionBeginInfo b{XR_TYPE_SESSION_BEGIN_INFO}; b.primaryViewConfigurationType = XR_VIEW_CONFIGURATION_TYPE_PRIMARY_STEREO; if (XR_CHECK(xrBeginSession(ses, &b))) { running = true; tune(); } } else if (state == XR_SESSION_STATE_STOPPING) { running = false; xrEndSession(ses); } else if (state == XR_SESSION_STATE_EXITING || state == XR_SESSION_STATE_LOSS_PENDING) { running = false; quit = true; } }
    else if (ev.type == XR_TYPE_EVENT_DATA_INSTANCE_LOSS_PENDING) quit = true; else if (ev.type == XR_TYPE_EVENT_DATA_INTERACTION_PROFILE_CHANGED) for (int h = 0; h < 2; h++) { XrInteractionProfileState ps{XR_TYPE_INTERACTION_PROFILE_STATE}; controller[h] = XR_SUCCEEDED(xrGetCurrentInteractionProfile(ses, handPath[h], &ps)) && ps.interactionProfile != XR_NULL_PATH; }
    ev = {XR_TYPE_EVENT_DATA_BUFFER}; }
}
static bool put(double *o, const XrPosef &p) { o[0] = p.position.x; o[1] = p.position.y + roomY; o[2] = p.position.z; o[3] = p.orientation.x; o[4] = p.orientation.y; o[5] = p.orientation.z; o[6] = p.orientation.w; return true; }
static const XrSpaceLocationFlags GOOD = XR_SPACE_LOCATION_POSITION_VALID_BIT | XR_SPACE_LOCATION_ORIENTATION_VALID_BIT;
static bool locate(XrSpace s, double *o) { XrSpaceLocation l{XR_TYPE_SPACE_LOCATION}; if (XR_FAILED(xrLocateSpace(s, room, frame.predictedDisplayTime, &l)) || (l.locationFlags & GOOD) != GOOD) return false; return put(o, l.pose); }
static void inputs(double *F) {
  XrActiveActionSet as{set, XR_NULL_PATH}; XrActionsSyncInfo si{XR_TYPE_ACTIONS_SYNC_INFO}; si.countActiveActionSets = 1; si.activeActionSets = &as; const bool sync = xrSyncActions(ses, &si) == XR_SUCCESS;
  for (int h = 0; h < 2; h++) {
    double *C = F + 40 + h * 32; C[0] = 0; auto get = [&](XrAction a) { XrActionStateGetInfo g{XR_TYPE_ACTION_STATE_GET_INFO}; g.action = a; g.subactionPath = handPath[h]; return g; }; auto flt = [&](XrAction a) { XrActionStateFloat s{XR_TYPE_ACTION_STATE_FLOAT}; auto g = get(a); return XR_SUCCEEDED(xrGetActionStateFloat(ses, &g, &s)) && s.isActive ? (double)s.currentState : 0.0; }; auto bol = [&](XrAction a) { XrActionStateBoolean s{XR_TYPE_ACTION_STATE_BOOLEAN}; auto g = get(a); return XR_SUCCEEDED(xrGetActionStateBoolean(ses, &g, &s)) && s.isActive && s.currentState ? 1.0 : 0.0; };
    XrActionStatePose ps{XR_TYPE_ACTION_STATE_POSE}; auto g = get(aGrip); if (sync && controller[h] && XR_SUCCEEDED(xrGetActionStatePose(ses, &g, &ps)) && ps.isActive) { C[0] = 1; C[1] = locate(gripSp[h], C + 2); C[9] = locate(aimSp[h], C + 10); C[17] = flt(aTrig); C[18] = flt(aSqz); XrActionStateVector2f v{XR_TYPE_ACTION_STATE_VECTOR2F}; auto gv = get(aStick); xrGetActionStateVector2f(ses, &gv, &v); C[19] = v.currentState.x; C[20] = -v.currentState.y; C[21] = bol(aA); C[22] = bol(aB); C[23] = bol(aClick); }
    // mani vere o controller? Se il visore sa dire da dove arrivano le dita, le mani vere vincono: a volte finge un controller mosso dalle mani
    double *J = F + 104 + h * 201; J[0] = 0; static double seen[2] = {-9, -9}; const double now = F[2] / 1000; const bool knows = has(XR_EXT_HAND_TRACKING_DATA_SOURCE_EXTENSION_NAME); if (knows && now - seen[h] < 0.4) C[0] = 0; if (!hands[h] || (C[0] && !knows)) continue; XrHandJointLocationEXT jl[XR_HAND_JOINT_COUNT_EXT]; XrHandJointLocationsEXT ls{XR_TYPE_HAND_JOINT_LOCATIONS_EXT}; ls.jointCount = XR_HAND_JOINT_COUNT_EXT; ls.jointLocations = jl; XrHandTrackingDataSourceStateEXT ds{XR_TYPE_HAND_TRACKING_DATA_SOURCE_STATE_EXT}; if (knows) ls.next = &ds; XrHandJointsLocateInfoEXT li{XR_TYPE_HAND_JOINTS_LOCATE_INFO_EXT}; li.baseSpace = room; li.time = frame.predictedDisplayTime; if (XR_FAILED(pLocateHand(hands[h], &li, &ls)) || !ls.isActive || (knows && ds.isActive && ds.dataSource != XR_HAND_TRACKING_DATA_SOURCE_UNOBSTRUCTED_EXT)) continue; bool ok = true; for (int j = 1; j < 26 && ok; j++) ok = (jl[j].locationFlags & GOOD) == GOOD; if (!ok) continue; J[0] = 1; C[0] = 0; seen[h] = now; for (int j = 0; j < 25; j++) { put(J + 1 + j * 8, jl[j + 1].pose); J[1 + j * 8 + 7] = jl[j + 1].radius; } }
}

/* ---------- verso JavaScript ---------- */
static napi_value num(napi_env e, double d) { napi_value v; napi_create_double(e, d, &v); return v; }
static double *table(napi_env e, napi_value v) { napi_typedarray_type t; size_t n; void *p = nullptr; napi_get_typedarray_info(e, v, &t, &n, &p, nullptr, nullptr); return n >= 506 && t == napi_float64_array ? (double *)p : nullptr; }
static napi_value start(napi_env e, napi_callback_info info) { size_t n = 2; napi_value a[2]; napi_get_cb_info(e, info, &n, a, nullptr, nullptr); double d; if (n > 0 && napi_get_value_double(e, a[0], &d) == napi_ok) scale = (float)d; if (n > 1 && napi_get_value_double(e, a[1], &d) == napi_ok) samples = (int)d; const bool ok = createInstance() && createSession() && createSwapchain() && createInput(); napi_value v; napi_create_string_utf8(e, ok ? "" : error.empty() ? "errore" : error.c_str(), NAPI_AUTO_LENGTH, &v); return v; }
// 0 fermo, 1 si disegna, 2 chiudere
static napi_value poll(napi_env e, napi_callback_info) { if (inst) events(); return num(e, quit ? 2 : running ? 1 : 0); }
static napi_value begin(napi_env e, napi_callback_info info) {
  size_t n = 1; napi_value a[1]; napi_get_cb_info(e, info, &n, a, nullptr, nullptr); double *F = table(e, a[0]); if (!F || !running) return num(e, 0); XrFrameWaitInfo wi{XR_TYPE_FRAME_WAIT_INFO}; frame = {XR_TYPE_FRAME_STATE}; if (!XR_CHECK(xrWaitFrame(ses, &wi, &frame))) return num(e, 0); XrFrameBeginInfo bi{XR_TYPE_FRAME_BEGIN_INFO}; if (XR_FAILED(xrBeginFrame(ses, &bi))) return num(e, 0); begun = true;
  F[2] = (double)(frame.predictedDisplayTime / 1000) / 1000.0; F[3] = W; F[4] = H; F[6] = state == XR_SESSION_STATE_FOCUSED; F[7] = frame.predictedDisplayPeriod ? 1e9 / (double)frame.predictedDisplayPeriod : 72;
  uint32_t vn = 0; views[0] = views[1] = {XR_TYPE_VIEW}; XrViewState vs{XR_TYPE_VIEW_STATE}; XrViewLocateInfo vl{XR_TYPE_VIEW_LOCATE_INFO}; vl.viewConfigurationType = XR_VIEW_CONFIGURATION_TYPE_PRIMARY_STEREO; vl.displayTime = frame.predictedDisplayTime; vl.space = room; viewsOk = XR_SUCCEEDED(xrLocateViews(ses, &vl, &vs, 2, &vn, views)) && vn == 2 && (vs.viewStateFlags & XR_VIEW_STATE_ORIENTATION_VALID_BIT) && (vs.viewStateFlags & XR_VIEW_STATE_POSITION_VALID_BIT);
  if (viewsOk) for (int i = 0; i < 2; i++) { eyePose[i] = views[i].pose; eyeFov[i] = views[i].fov; double *V = F + 8 + i * 11; put(V, views[i].pose); V[7] = views[i].fov.angleLeft; V[8] = views[i].fov.angleRight; V[9] = views[i].fov.angleUp; V[10] = views[i].fov.angleDown; }
  F[37] = locate(head, F + 30); inputs(F); const bool draw = frame.shouldRender && viewsOk; F[1] = draw; F[5] = 0;
  if (draw) { XrSwapchainImageAcquireInfo ai{XR_TYPE_SWAPCHAIN_IMAGE_ACQUIRE_INFO}; XrSwapchainImageWaitInfo w{XR_TYPE_SWAPCHAIN_IMAGE_WAIT_INFO}; w.timeout = XR_INFINITE_DURATION; if (XR_FAILED(xrAcquireSwapchainImage(chain, &ai, &index_)) || XR_FAILED(xrWaitSwapchainImage(chain, &w))) F[1] = 0; else F[5] = fbos[index_]; } viewsOk = F[1] != 0; return num(e, 1);
}
static napi_value end(napi_env e, napi_callback_info) {
  if (!begun) return nullptr; begun = false; XrCompositionLayerProjectionView pv[2]; XrCompositionLayerProjection layer{XR_TYPE_COMPOSITION_LAYER_PROJECTION}; const XrCompositionLayerBaseHeader *ls[1] = {(XrCompositionLayerBaseHeader *)&layer}; XrFrameEndInfo ei{XR_TYPE_FRAME_END_INFO}; ei.displayTime = frame.predictedDisplayTime; ei.environmentBlendMode = XR_ENVIRONMENT_BLEND_MODE_OPAQUE;
  if (viewsOk) { glBindFramebuffer(GL_FRAMEBUFFER, fbos[index_]); const GLenum gone[] = {GL_DEPTH_ATTACHMENT, GL_STENCIL_ATTACHMENT}; glInvalidateFramebuffer(GL_FRAMEBUFFER, 2, gone); glFlush(); XrSwapchainImageReleaseInfo ri{XR_TYPE_SWAPCHAIN_IMAGE_RELEASE_INFO}; xrReleaseSwapchainImage(chain, &ri); for (int i = 0; i < 2; i++) { pv[i] = {XR_TYPE_COMPOSITION_LAYER_PROJECTION_VIEW}; pv[i].pose = eyePose[i]; pv[i].fov = eyeFov[i]; pv[i].subImage.swapchain = chain; pv[i].subImage.imageRect = {{(int32_t)(i * W), 0}, {(int32_t)W, (int32_t)H}}; } layer.space = room; layer.viewCount = 2; layer.views = pv; ei.layerCount = 1; ei.layers = ls; }
  XR_CHECK(xrEndFrame(ses, &ei)); return nullptr;
}
static napi_value haptic(napi_env e, napi_callback_info info) { size_t n = 3; napi_value a[3]; napi_get_cb_info(e, info, &n, a, nullptr, nullptr); double h = 0, k = 0, ms = 0; napi_get_value_double(e, a[0], &h); napi_get_value_double(e, a[1], &k); napi_get_value_double(e, a[2], &ms); if (!running) return nullptr; XrHapticVibration v{XR_TYPE_HAPTIC_VIBRATION}; v.amplitude = (float)fmin(1, fmax(0, k)); v.duration = (XrDuration)(ms * 1e6); v.frequency = XR_FREQUENCY_UNSPECIFIED; XrHapticActionInfo hi{XR_TYPE_HAPTIC_ACTION_INFO}; hi.action = aBuzz; hi.subactionPath = handPath[h > 0.5]; xrApplyHapticFeedback(ses, &hi, (XrHapticBaseHeader *)&v); return nullptr; }
static napi_value stop(napi_env e, napi_callback_info) { if (ses) { xrRequestExitSession(ses); } return nullptr; }
void xrExports(napi_env e, napi_value out) { const struct { const char *n; napi_callback f; } T[] = {{"xrStart", start}, {"xrPoll", poll}, {"xrBegin", begin}, {"xrEnd", end}, {"xrHaptic", haptic}, {"xrStop", stop}}; for (auto &t : T) { napi_value f; napi_create_function(e, t.n, NAPI_AUTO_LENGTH, t.f, nullptr, &f); napi_set_named_property(e, out, t.n, f); } }
