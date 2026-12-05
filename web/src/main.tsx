// The entry (design C3 rule 6, plan S.1). After GPU crashes Chrome gives this page no WebGL context, and gl/engine.ts
// would throw at module init. So the app (./boot) loads only when a context exists. The probe asks a scratch canvas:
// the stage's context keeps the attributes of engine.ts (the first getContext on a canvas fixes them).
const webgl2 = () => !!document.createElement('canvas').getContext('webgl2')

if (webgl2()) void import('./boot')
else {
  // No engine module loads. A black stage and one line; when a context comes back (the block ended), a fresh start.
  const ui = document.getElementById('ui')!
  ui.style.cssText = 'display: grid; place-items: center; font: 15px/1.4 system-ui, sans-serif; color: #d8d8d8'
  ui.textContent = 'WebGL недоступен — перезапусти браузер / вкладку'
  setInterval(() => webgl2() && location.reload(), 10_000)
}
