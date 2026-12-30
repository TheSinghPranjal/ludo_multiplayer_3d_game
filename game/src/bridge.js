// Messages between the 3D game and the Flutter app. Protocol version 1, described in docs/BRIDGE.md.
export const bridge = {
  get embedded() { return !!globalThis.FlutterBridge; }, on: {},
  send(type, data = {}) { try { globalThis.FlutterBridge?.postMessage(JSON.stringify({ v: 1, type, ...data })); } catch { /* the app may be closing */ } },
  receive(msg) { try { const m = typeof msg === 'string' ? JSON.parse(msg) : msg; if (m?.v !== 1) return false; bridge.on[m.type]?.(m); return true; } catch (e) { bridge.send('error', { message: String(e?.message ?? e) }); return false; } },
};
globalThis.LudoBridge = { receive: m => bridge.receive(m) };
