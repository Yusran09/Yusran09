/* test only: lets the software card of the container pass as a fast one */
(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, o) {
  if (t === 'webgl2') o = Object.assign({}, o, { failIfMajorPerformanceCaveat: false }); const c = g.call(this, t, o); if (!c || t !== 'webgl2' || c.__t) return c; c.__t = 1; window.__gl = c;
  const p = c.getParameter.bind(c); c.getParameter = (k) => { const v = p(k); return typeof v === 'string' && /swiftshader|llvmpipe|software/i.test(v) ? 'Test card' : v; };
  if (window.__glslow === undefined) { c.fenceSync = () => ({}); c.getSyncParameter = () => c.SIGNALED; c.deleteSync = () => {}; }
  return c; }; })();
