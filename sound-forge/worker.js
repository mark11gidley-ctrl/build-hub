'use strict';
// makes sounds off the main thread, so sliders and pictures never stutter
importScripts('forge.js', 'scope.js');
onmessage = ({ data: d }) => {
  try { const r = Forge.make(d.id, d.p, d.take, d.sr), pic = d.pic ? ScopePicture(r.data, r.sr) : null; postMessage({ n: d.n, data: r.data, loop: r.loop, pic }, pic ? [r.data.buffer, pic.px.buffer] : [r.data.buffer]); }
  catch (e) { postMessage({ n: d.n, err: String(e && e.message || e) }); }
};
