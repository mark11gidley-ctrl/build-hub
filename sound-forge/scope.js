'use strict';
// turns a sound into a picture: time across, pitch up (log), heat = energy. 0 is cold, 255 is white hot
function ScopePicture(x, sr, W = 420, H = 150) {
  const N = 1024, h = Math.max(24, (x.length + N * .5) / W), px = new Uint8Array(W * H), re = new Float32Array(N), im = new Float32Array(N), win = Float32Array.from({ length: N }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / N)), row = Array.from({ length: H }, (_, y) => { const f = 45 * Math.pow(14000 / 45, y / (H - 1)); return f / sr * N; }), mag = new Float32Array(N / 2 + 1), wave = new Float32Array(W), all = new Float32Array(W * H); let top = -200;
  for (let c = 0; c < W; c++) {
    const s = Math.round(c * h - N * .5); let pk = 0; for (let i = 0; i < N; i++) { const v = x[s + i] || 0; re[i] = v * win[i]; im[i] = 0; } for (let i = Math.max(0, Math.round(c * h)), e = Math.min(x.length, i + Math.ceil(h)); i < e; i++) { const v = Math.abs(x[i]); if (v > pk) pk = v; } wave[c] = pk; ScopeFFT(re, im);
    for (let i = 0; i <= N / 2; i++) mag[i] = re[i] * re[i] + im[i] * im[i];
    for (let y = 0; y < H; y++) { const b = row[y], k = b | 0; let v; if (b < 12) { const f = b - k; v = mag[k] * (1 - f) + mag[k + 1] * f; } else { const e = Math.min(N / 2, Math.ceil(row[Math.min(H - 1, y + 1)])); v = 0; for (let j = k; j <= e; j++) if (mag[j] > v) v = mag[j]; } const db = 10 * Math.log10(v + 1e-9) + y / H * 9; all[y * W + c] = db; if (db > top) top = db; }
  }
  for (let i = 0; i < all.length; i++) px[i] = Math.max(0, Math.min(255, (all[i] - top + 62) / 62 * 255)); return { px, W, H, wave, secs: x.length / sr };
}
function ScopeFFT(re, im) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } } for (let L = 2; L <= n; L <<= 1) { const a = -2 * Math.PI / L, cr = Math.cos(a), ci = Math.sin(a), H = L >> 1; for (let i = 0; i < n; i += L) { let wr = 1, wi = 0; for (let k = 0; k < H; k++) { const u = i + k, v = u + H, xr = re[v] * wr - im[v] * wi, xi = re[v] * wi + im[v] * wr; re[v] = re[u] - xr; im[v] = im[u] - xi; re[u] += xr; im[u] += xi; const t = wr * cr - wi * ci; wi = wr * ci + wi * cr; wr = t; } } } }
// colours of iron as it heats: soot, dull red, orange, yellow, white
const ScopeHeat = (() => { const S = [[0, 22, 17, 15], [60, 74, 16, 12], [120, 178, 34, 14], [170, 255, 96, 28], [215, 255, 190, 84], [255, 255, 250, 232]], L = new Uint8ClampedArray(1024); for (let i = 0; i < 256; i++) { let k = 0; while (S[k + 1][0] < i) k++; const a = S[k], b = S[k + 1], u = (i - a[0]) / (b[0] - a[0]); for (let c = 0; c < 3; c++) L[i * 4 + c] = a[c + 1] + (b[c + 1] - a[c + 1]) * u; L[i * 4 + 3] = 255; } return L; })();
