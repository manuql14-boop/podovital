// Modelo 3D del pie, generado por código propio (superficie matemática + WebGL). Sin librerías ni modelos de terceros.
// Ejes del pie derecho: x+ = lado interno (hallux), y+ = arriba, z+ = hacia los dedos. El izquierdo es su espejo.
import { hallazgo } from './podograma.js';

// ---------- forma ----------
const DEDOS = [
  { mtp: [0.235, 0.17, 0.52], pip: [0.235, 0.165, 0.86], tip: [0.215, 0.125, 1.06], r: [0.165, 0.118, 0.128], una: [0.213, 0.225, 1.09], ru: [0.088, 0.05, 0.1] },
  { mtp: [0.055, 0.16, 0.58], pip: [0.045, 0.185, 0.88], tip: [0.04, 0.09, 1.09], r: [0.125, 0.078, 0.08], una: [0.04, 0.155, 1.115], ru: [0.05, 0.04, 0.058] },
  { mtp: [-0.09, 0.145, 0.53], pip: [-0.105, 0.17, 0.8], tip: [-0.105, 0.08, 0.99], r: [0.115, 0.072, 0.074], una: [-0.105, 0.14, 1.015], ru: [0.044, 0.036, 0.05] },
  { mtp: [-0.215, 0.13, 0.45], pip: [-0.235, 0.15, 0.68], tip: [-0.232, 0.073, 0.86], r: [0.105, 0.068, 0.07], una: [-0.232, 0.128, 0.885], ru: [0.04, 0.034, 0.045] },
  { mtp: [-0.315, 0.115, 0.34], pip: [-0.35, 0.125, 0.54], tip: [-0.338, 0.067, 0.7], r: [0.1, 0.065, 0.067], una: [-0.34, 0.117, 0.725], ru: [0.036, 0.032, 0.04] },
];
for (const t of DEDOS) { for (const q of ['mtp', 'pip', 'tip', 'una']) t[q][0] = t[q][0] * 1.13 - 0.005; t.r = t.r.map((v) => v * 1.04); }
const mezcla = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const corte = (a, b, k) => -mezcla(-a, -b, k);
// cápsula de radio variable
function cono(x, y, z, a, b, ra, rb) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
  const h = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - (ra + (rb - ra) * h);
}
function elipse(x, y, z, c, r) {
  const px = x - c[0], py = y - c[1], pz = z - c[2];
  const k0 = Math.hypot(px / r[0], py / r[1], pz / r[2]), k1 = Math.hypot(px / r[0] ** 2, py / r[1] ** 2, pz / r[2] ** 2);
  return k1 < 1e-6 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
}
const dedo = (t, x, y, z) => mezcla(cono(x, y, z, t.mtp, t.pip, t.r[0] * 0.8, t.r[1]), cono(x, y, z, t.pip, t.tip, t.r[1], t.r[2]), 0.04);

export function distancia(x, y, z) {
  // talón, pierna y tobillo
  let d = elipse(x, y, z, [0.0, 0.27, -0.93], [0.265, 0.29, 0.31]);
  d = mezcla(d, cono(x, y, z, [0.0, 0.62, -0.7], [0.0, 1.7, -0.74], 0.225, 0.29), 0.2);
  d = mezcla(d, cono(x, y, z, [0.0, 0.4, -1.02], [0.0, 1.2, -0.95], 0.11, 0.1), 0.16);
  d = mezcla(d, elipse(x, y, z, [0.225, 0.72, -0.64], [0.07, 0.11, 0.1]), 0.09);
  d = mezcla(d, elipse(x, y, z, [-0.225, 0.62, -0.72], [0.07, 0.12, 0.09]), 0.09);
  // empeine y rayos
  d = mezcla(d, cono(x, y, z, [0.03, 0.52, -0.56], [0.07, 0.3, 0.1], 0.255, 0.2), 0.16);
  d = mezcla(d, cono(x, y, z, [0.08, 0.3, 0.02], [0.225, 0.18, 0.5], 0.21, 0.172), 0.12);
  d = mezcla(d, cono(x, y, z, [-0.06, 0.26, -0.3], [-0.225, 0.15, 0.42], 0.205, 0.135), 0.14);
  d = mezcla(d, cono(x, y, z, [-0.1, 0.17, -0.65], [-0.335, 0.12, 0.3], 0.18, 0.12), 0.13);
  d = mezcla(d, cono(x, y, z, [0.02, 0.2, 0.2], [-0.01, 0.155, 0.55], 0.19, 0.135), 0.1);
  // arco interno
  d = corte(d, -elipse(x, y, z, [0.34, -0.03, -0.18], [0.25, 0.19, 0.47]), 0.13);
  // dedos: casi separados entre sí, fundidos con el antepié
  let dd = 9;
  for (const t of DEDOS) dd = mezcla(dd, dedo(t, x, y, z), 0.018);
  d = mezcla(d, dd, 0.07);
  // apoyo casi plano y corte de la pierna
  d = corte(d, -(y - 0.012), 0.07);
  return corte(d, y - 1.36, 0.05);
}
export function normal(x, y, z, e = 0.004) {
  const n = [distancia(x + e, y, z) - distancia(x - e, y, z), distancia(x, y + e, z) - distancia(x, y - e, z), distancia(x, y, z + e) - distancia(x, y, z - e)];
  const l = Math.hypot(...n) || 1;
  return n.map((v) => v / l);
}
const enUna = (x, y, z, ny) => ny < 0.1 ? -1 : DEDOS.findIndex((t) => { const u = t.una, r = t.ru; return ((x - u[0]) / r[0]) ** 2 + ((z - u[2]) / r[2]) ** 2 < 1 && y > u[1] - r[1] * 2; });

// Nombre de la zona tocada (coordenadas del pie derecho)
export function zona([x, y, z]) {
  const [nx, ny, nz] = normal(x, y, z);
  const ORD = ['hallux', '2.º dedo', '3.er dedo', '4.º dedo', '5.º dedo'];
  let i = 0, min = 9;
  DEDOS.forEach((t, k) => { const v = cono(x, y, z, t.pip, t.tip, t.r[1], t.r[2]); if (v < min) { min = v; i = k; } });
  if (min < 0.03 && z > DEDOS[i].mtp[2] + 0.17) {
    if (enUna(x, y, z, ny) === i) return `Uña del ${ORD[i]}`;
    return `${ORD[i][0].toUpperCase()}${ORD[i].slice(1)}, ${ny < -0.4 ? 'pulpejo' : ny > 0.4 ? 'dorso' : nz > 0.6 ? 'punta' : 'borde lateral'}`;
  }
  if (y > 0.5 && z < -0.35) {
    if (y > 0.95) return 'Pierna';
    if (nz < -0.6) return 'Tendón de Aquiles';
    return nx > 0.5 ? 'Tobillo, maléolo interno' : nx < -0.5 ? 'Tobillo, maléolo externo' : 'Tobillo';
  }
  const planta = ny < -0.45;
  if (z < -0.6) return planta ? 'Talón, planta' : nz < -0.5 ? 'Talón, cara posterior' : nx > 0 ? 'Talón, borde interno' : 'Talón, borde externo';
  if (z > 0.2) {
    let m = 0, mm = 9;
    DEDOS.forEach((t, k) => { const v = Math.abs(x - t.mtp[0]); if (v < mm) { mm = v; m = k; } });
    const N = ['1.er', '2.º', '3.er', '4.º', '5.º'][m];
    if (planta) return `Planta, cabeza del ${N} metatarsiano`;
    if (nx > 0.7) return 'Borde interno, 1.er metatarsiano';
    if (nx < -0.7) return 'Borde externo, 5.º metatarsiano';
    return `Dorso, ${N} metatarsiano`;
  }
  if (planta) return x > 0 ? 'Planta, arco interno' : 'Planta, borde externo';
  return nx > 0.6 ? 'Arco, cara interna' : nx < -0.6 ? 'Borde externo del pie' : 'Empeine';
}

// ---------- malla (surface nets) ----------
let malla;
export function construirMalla(paso = 0.025) {
  if (malla) return malla;
  const min = [-0.55, -0.05, -1.3], max = [0.5, 1.42, 1.27];
  const n = max.map((v, i) => Math.ceil((v - min[i]) / paso) + 1);
  const [NX, NY, NZ] = n;
  const id = (i, j, k) => i + NX * (j + NY * k);
  const g = new Float32Array(NX * NY * NZ);
  // por bloques: lejos de la piel basta el signo, y así carga rápido en el celular
  const B = 5, lejos = B * paso * 1.3;
  for (let K = 0; K < NZ; K += B) for (let J = 0; J < NY; J += B) for (let I = 0; I < NX; I += B) {
    const c = distancia(min[0] + (I + 2) * paso, min[1] + (J + 2) * paso, min[2] + (K + 2) * paso), sirve = Math.abs(c) < lejos;
    for (let k = K; k < Math.min(NZ, K + B); k++) for (let j = J; j < Math.min(NY, J + B); j++) for (let i = I; i < Math.min(NX, I + B); i++) g[id(i, j, k)] = sirve ? distancia(min[0] + i * paso, min[1] + j * paso, min[2] + k * paso) : c;
  }
  const celda = new Int32Array(g.length).fill(-1), pos = [], ind = [];
  const E = []; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) E.push([a, a | b]);
  for (let k = 0; k < NZ - 1; k++) for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) {
    const v = []; let m = 0;
    for (let c = 0; c < 8; c++) { v[c] = g[id(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; if (v[c] < 0) m++; }
    if (!m || m === 8) continue;
    let sx = 0, sy = 0, sz = 0, q = 0;
    for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) {
      const t = v[a] / (v[a] - v[b]);
      sx += (a & 1) + t * ((b & 1) - (a & 1)); sy += ((a >> 1) & 1) + t * (((b >> 1) & 1) - ((a >> 1) & 1)); sz += (a >> 2) + t * ((b >> 2) - (a >> 2)); q++;
    }
    celda[id(i, j, k)] = pos.length / 3;
    pos.push(min[0] + (i + sx / q) * paso, min[1] + (j + sy / q) * paso, min[2] + (k + sz / q) * paso);
  }
  const cara = (a, b, c, d, inv) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; inv ? ind.push(a, c, b, a, d, c) : ind.push(a, b, c, a, c, d); };
  for (let k = 1; k < NZ - 1; k++) for (let j = 1; j < NY - 1; j++) for (let i = 1; i < NX - 1; i++) {
    const s = g[id(i, j, k)] < 0, C = (a, b, c) => celda[id(i - a, j - b, k - c)];
    if (s !== g[id(i + 1, j, k)] < 0) cara(C(0, 0, 0), C(0, 1, 0), C(0, 1, 1), C(0, 0, 1), !s);
    if (s !== g[id(i, j + 1, k)] < 0) cara(C(0, 0, 0), C(0, 0, 1), C(1, 0, 1), C(1, 0, 0), !s);
    if (s !== g[id(i, j, k + 1)] < 0) cara(C(0, 0, 0), C(1, 0, 0), C(1, 1, 0), C(0, 1, 0), !s);
  }
  const N = pos.length / 3, nor = new Float32Array(N * 3), col = new Float32Array(N * 4);
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), lim = (v) => Math.min(1, Math.max(0, v));
  for (let v = 0; v < N; v++) {
    const [x, y, z] = pos.slice(v * 3, v * 3 + 3), nn = normal(x, y, z);
    nor.set(nn, v * 3);
    // sombra propia: cuánto aire hay alrededor
    let ao = 0; for (const h of [0.05, 0.12, 0.22]) ao += lim(distancia(x + nn[0] * h, y + nn[1] * h, z + nn[2] * h) / h);
    ao = 0.45 + 0.55 * (ao / 3);
    let c = [0.93, 0.73, 0.6];
    c = mix(c, [0.95, 0.68, 0.58], lim(-nn[1] * 1.3) * 0.8);
    const rosa = Math.max(lim((z - 0.75) * 2.4), lim((-0.95 - z) * 4) * 0.8, lim(1 - Math.hypot(x - 0.06, z - 0.48) * 3) * lim(-nn[1]));
    c = mix(c, [0.92, 0.54, 0.46], rosa * 0.55);
    let brillo = 0.18;
    if (enUna(x, y, z, nn[1]) >= 0) { c = [0.98, 0.83, 0.78]; brillo = 0.75; }
    col.set([...c.map((q) => q * ao), brillo], v * 4);
  }
  return (malla = { pos: new Float32Array(pos), nor, col, ind: new Uint16Array(ind), vertices: N });
}

// ---------- dibujo (un solo contexto WebGL compartido) ----------
let gl, prog, u, sinGL = false;
const FOV = 0.5, CENTRO = [0, 0.36, -0.02];
function iniciarGL() {
  if (sinGL) return false;
  if (gl && !gl.isContextLost()) return true;
  const c = document.createElement('canvas');
  gl = c.getContext('webgl', { alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: false });
  if (!gl) return !(sinGL = true);
  const m = construirMalla();
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
  prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, `attribute vec3 p,n;attribute vec4 c;uniform mat3 V;uniform vec4 k;uniform vec3 o;varying vec3 vn,vp;varying vec4 vc;
    void main(){vec3 q=vec3(p.x*k.z,p.yz)-o;vec3 e=V*q;e.z-=k.w;vn=V*vec3(n.x*k.z,n.yz);vp=e;vc=c;float f=20.,a=.1;gl_Position=vec4(e.x*k.x,e.y*k.y,(-e.z*(f+a)-2.*f*a)/(f-a),-e.z);}`));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, `precision mediump float;varying vec3 vn,vp;varying vec4 vc;
    void main(){vec3 n=normalize(vn),v=normalize(-vp),l=normalize(vec3(-.45,.75,.6)),r=normalize(vec3(.8,.1,.25));
    float d=dot(n,l)*.62+.38;vec3 c=vc.rgb*(vec3(.36,.38,.44)+vec3(.78,.72,.66)*max(d,0.)+vec3(.16,.2,.26)*max(dot(n,r),0.));
    c+=vec3(1.,.5,.35)*.1*pow(1.-max(dot(n,v),0.),2.5);
    c+=vec3(1.)*vc.a*.45*pow(max(dot(n,normalize(l+v)),0.),mix(18.,70.,vc.a));
    gl_FragColor=vec4(c,1.);}`));
  gl.linkProgram(prog); gl.useProgram(prog);
  const buf = (d, t = gl.ARRAY_BUFFER) => { gl.bindBuffer(t, gl.createBuffer()); gl.bufferData(t, d, gl.STATIC_DRAW); };
  for (const [nom, d, s] of [['p', m.pos, 3], ['n', m.nor, 3], ['c', m.col, 4]]) { buf(d); const a = gl.getAttribLocation(prog, nom); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, s, gl.FLOAT, false, 0, 0); }
  buf(m.ind, gl.ELEMENT_ARRAY_BUFFER);
  u = Object.fromEntries(['V', 'k', 'o'].map((x) => [x, gl.getUniformLocation(prog, x)]));
  gl.enable(gl.DEPTH_TEST);
  return true;
}
// Respaldo sin WebGL (Chrome sin aceleración gráfica, celulares antiguos): dibuja los triángulos con el procesador
let sw;
function dibujarSinGL(ctx, W, H, pie, c, f, dist) {
  const m = construirMalla(), N = m.vertices, esc = Math.min(1, 460 / Math.max(W, H)), w = Math.round(W * esc), h = Math.round(H * esc), s = espejo(pie);
  if (!sw || sw.w !== w || sw.h !== h) { const lienzo = document.createElement('canvas'); lienzo.width = w; lienzo.height = h; const cx = lienzo.getContext('2d'); sw = { w, h, lienzo, cx, img: cx.createImageData(w, h), z: new Float32Array(w * h), v: new Float32Array(N * 6) }; }
  const { img, z, v } = sw, px = img.data; px.fill(0); z.fill(-1e9);
  const L = [-0.424, 0.707, 0.566], R = [0.948, 0.119, 0.296];
  for (let i = 0; i < N; i++) {
    const q = [m.pos[i * 3] * s - CENTRO[0], m.pos[i * 3 + 1] - CENTRO[1], m.pos[i * 3 + 2] - CENTRO[2]], n = [m.nor[i * 3] * s, m.nor[i * 3 + 1], m.nor[i * 3 + 2]];
    const ez = punto(q, c.ojo) - dist, nx = punto(n, c.der), ny = punto(n, c.arr), nz = punto(n, c.ojo);
    const d = Math.max(0, (nx * L[0] + ny * L[1] + nz * L[2]) * 0.62 + 0.38), r = Math.max(0, nx * R[0] + ny * R[1] + nz * R[2]);
    const a = m.col[i * 4 + 3], e = a * 0.45 * Math.max(0, nx * -0.24 + ny * 0.4 + nz * 0.885) ** (18 + 52 * a), b = 0.1 * (1 - Math.max(0, nz)) ** 2.5;
    v[i * 6] = w / 2 + (punto(q, c.der) * f * h / w) / -ez * w / 2; v[i * 6 + 1] = h / 2 - (punto(q, c.arr) * f) / -ez * h / 2; v[i * 6 + 2] = ez;
    v[i * 6 + 3] = 255 * (m.col[i * 4] * (0.36 + 0.78 * d + 0.16 * r) + b + e); v[i * 6 + 4] = 255 * (m.col[i * 4 + 1] * (0.38 + 0.72 * d + 0.2 * r) + b * 0.5 + e); v[i * 6 + 5] = 255 * (m.col[i * 4 + 2] * (0.44 + 0.66 * d + 0.26 * r) + b * 0.35 + e);
  }
  for (let t = 0; t < m.ind.length; t += 3) {
    const A = m.ind[t] * 6, B = m.ind[t + 1] * 6, C = m.ind[t + 2] * 6, ax = v[A], ay = v[A + 1], bx = v[B], by = v[B + 1], qx = v[C], qy = v[C + 1];
    const ar = (bx - ax) * (qy - ay) - (by - ay) * (qx - ax); if (Math.abs(ar) < 1e-6) continue;
    const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, qx) - 0.01)), x1 = Math.min(w - 1, Math.floor(Math.max(ax, bx, qx) + 0.01)), y0 = Math.max(0, Math.ceil(Math.min(ay, by, qy) - 0.01)), y1 = Math.min(h - 1, Math.floor(Math.max(ay, by, qy) + 0.01));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const u1 = ((x - ax) * (qy - ay) - (y - ay) * (qx - ax)) / ar, u2 = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / ar, u0 = 1 - u1 - u2;
      if (u0 < -1e-4 || u1 < -1e-4 || u2 < -1e-4) continue;
      const zz = u0 * v[A + 2] + u1 * v[B + 2] + u2 * v[C + 2], o = y * w + x;
      if (zz <= z[o]) continue;
      z[o] = zz; for (let k = 0; k < 3; k++) px[o * 4 + k] = u0 * v[A + 3 + k] + u1 * v[B + 3 + k] + u2 * v[C + 3 + k]; px[o * 4 + 3] = 255;
    }
  }
  sw.cx.putImageData(img, 0, 0);
  ctx.clearRect(0, 0, W, H); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(sw.lienzo, 0, 0, W, H);
}
function camara(vista) {
  const { yaw, pitch } = vista, cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  return { der: [cy, 0, -sy], arr: [-sp * sy, cp, -sp * cy], ojo: [cp * sy, sp, cp * cy] };
}
const punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const espejo = (pie) => (pie === 'der' ? 1 : -1);

function pintar(ctx, W, H, pie, vista, marcas, fija) {
  const c = camara(vista), f = 1 / Math.tan(FOV / 2) * Math.min(1, W / H), dist = 6.2 / vista.zoom;
  if (iniciarGL()) {
    const lienzo = gl.canvas;
    if (lienzo.width !== W || lienzo.height !== H) { lienzo.width = W; lienzo.height = H; }
    gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix3fv(u.V, false, [c.der[0], c.arr[0], c.ojo[0], c.der[1], c.arr[1], c.ojo[1], c.der[2], c.arr[2], c.ojo[2]]);
    gl.uniform4f(u.k, f * H / W, f, espejo(pie), dist);
    gl.uniform3f(u.o, ...CENTRO);
    gl.drawElements(gl.TRIANGLES, malla.ind.length, gl.UNSIGNED_SHORT, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(lienzo, 0, 0);
  } else dibujarSinGL(ctx, W, H, pie, c, f, dist);
  // marcas numeradas; las del lado oculto se ven tenues
  const visibles = [];
  marcas.forEach((m, i) => {
    if (!m.p || m.pie !== pie) return;
    const s = espejo(pie), q = [m.p[0] * s - CENTRO[0], m.p[1] - CENTRO[1], m.p[2] - CENTRO[2]];
    const ez = punto(q, c.ojo) - dist, x = W / 2 + (punto(q, c.der) * f * H / W) / -ez * W / 2, y = H / 2 - (punto(q, c.arr) * f) / -ez * H / 2;
    const n = normal(...m.p), cam = [c.ojo[0] * dist - q[0], c.ojo[1] * dist - q[1], c.ojo[2] * dist - q[2]];
    visibles.push({ i, x, y, m, ok: n[0] * s * cam[0] + n[1] * cam[1] + n[2] * cam[2] > 0 });
  });
  const R = Math.max(9, W * (fija ? 0.045 : 0.026));
  for (const v of visibles.sort((a, b) => a.ok - b.ok)) {
    ctx.globalAlpha = v.ok ? 1 : 0.22;
    ctx.beginPath(); ctx.arc(v.x, v.y, R, 0, 7); ctx.fillStyle = hallazgo(v.m.tipo).color; ctx.fill();
    ctx.lineWidth = R * 0.26; ctx.strokeStyle = '#fff'; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = `800 ${R * 1.1}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(v.i + 1, v.x, v.y + R * 0.06);
  }
  ctx.globalAlpha = 1;
  return visibles;
}

export const VISTAS = { libre: ['3/4', 0.75, 0.5], planta: ['Planta', 0, -1.57], dorso: ['Dorso', Math.PI, 1.57], interna: ['Interna', Math.PI / 2, 0.08], externa: ['Externa', -Math.PI / 2, 0.08], talon: ['Talón', Math.PI, 0.1] };
export function vistaPara(nombre, pie) { const [, yaw, pitch] = VISTAS[nombre]; return { yaw: Math.abs(yaw - Math.PI) < 0.01 || !yaw ? yaw : yaw * espejo(pie), pitch, zoom: nombre === 'planta' || nombre === 'dorso' ? 1.12 : 1.1 }; }

// Rayo desde la pantalla hasta la piel. Devuelve el punto en coordenadas del pie derecho o null.
export function tocar(px, py, W, H, pie, vista) {
  const c = camara(vista), t = Math.tan(FOV / 2) / Math.min(1, W / H), dist = 6.2 / vista.zoom;
  const a = (px / W * 2 - 1) * t * W / H, b = (1 - py / H * 2) * t;
  const d = [0, 1, 2].map((i) => c.der[i] * a + c.arr[i] * b - c.ojo[i]), l = Math.hypot(...d);
  let s = dist - 2.2;
  for (let i = 0; i < 160 && s < dist + 2.4; i++) {
    const q = [0, 1, 2].map((j) => CENTRO[j] + c.ojo[j] * dist + d[j] / l * s); q[0] *= espejo(pie);
    const r = distancia(...q);
    if (r < 0.0015) return q.map((v) => +v.toFixed(3));
    s += r * 0.7;
  }
  return null;
}

// Visor interactivo. alTocar(punto) o alTocarMarca(i)
export function visor(canvas, { pie = 'der', marcas = [], alTocar, alTocarMarca } = {}) {
  const ctx = canvas.getContext('2d');
  const est = { pie, vista: vistaPara('libre', pie) };
  let visibles = [], pedido = 0, anim = 0;
  const dib = () => { pedido = 0; if (!canvas.isConnected) return; const e = Math.min(devicePixelRatio || 1, 2), w = Math.round(canvas.clientWidth * e), h = Math.round(canvas.clientHeight * e); if (!w) return; if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } visibles = pintar(ctx, w, h, est.pie, est.vista, marcas) || []; };
  const pide = () => { pedido ||= requestAnimationFrame(dib); };
  const ir = (nombre) => {
    const fin = vistaPara(nombre, est.pie), ini = { ...est.vista };
    fin.yaw += Math.round((ini.yaw - fin.yaw) / (2 * Math.PI)) * 2 * Math.PI;
    cancelAnimationFrame(anim);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { est.vista = fin; return pide(); }
    const t0 = performance.now(), paso = (t) => { const k = Math.min(1, (t - t0) / 380), e = 1 - (1 - k) ** 3; for (const x of ['yaw', 'pitch', 'zoom']) est.vista[x] = ini[x] + (fin[x] - ini[x]) * e; pide(); if (k < 1) anim = requestAnimationFrame(paso); };
    anim = requestAnimationFrame(paso);
  };
  const dedos = new Map(); let movido = 0, separacion = 0;
  const sep = () => { const [a, b] = [...dedos.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  canvas.onpointerdown = (e) => { cancelAnimationFrame(anim); try { canvas.setPointerCapture(e.pointerId); } catch {} if (!dedos.size) movido = 0; dedos.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (dedos.size === 2) { separacion = sep(); movido = 99; } };
  canvas.onpointermove = (e) => {
    const a = dedos.get(e.pointerId); if (!a) return;
    const dx = e.clientX - a.x, dy = e.clientY - a.y; a.x = e.clientX; a.y = e.clientY; movido += Math.abs(dx) + Math.abs(dy);
    if (dedos.size === 2) { const s = sep(); est.vista.zoom = Math.min(3.2, Math.max(0.8, est.vista.zoom * s / (separacion || s))); separacion = s; }
    else if (movido > 8) { est.vista.yaw -= dx * 0.011; est.vista.pitch = Math.min(1.57, Math.max(-1.57, est.vista.pitch + dy * 0.011)); }
    pide();
  };
  const suelta = (e) => {
    const era = dedos.delete(e.pointerId);
    if (!era || e.type !== 'pointerup' || dedos.size || movido > 8) return;
    const r = canvas.getBoundingClientRect(), x = (e.clientX - r.left) * canvas.width / r.width, y = (e.clientY - r.top) * canvas.height / r.height;
    const m = visibles.filter((v) => v.ok).find((v) => Math.hypot(v.x - x, v.y - y) < canvas.width * 0.04);
    if (m) return alTocarMarca?.(m.i);
    const p = tocar(x, y, canvas.width, canvas.height, est.pie, est.vista);
    if (p) alTocar?.({ p, pie: est.pie, zona: zona(p) });
  };
  canvas.onpointerup = canvas.onpointercancel = suelta;
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); est.vista.zoom = Math.min(3.2, Math.max(0.8, est.vista.zoom * (e.deltaY < 0 ? 1.08 : 0.93))); pide(); }, { passive: false });
  new ResizeObserver(pide).observe(canvas);
  pide();
  return { ir, pintar: pide, get pie() { return est.pie; }, poner(p, nuevas) { if (nuevas) marcas = nuevas; if (p !== est.pie) { est.pie = p; est.vista.yaw = -est.vista.yaw; } pide(); } };
}

// Imagen fija para la historia y la impresión
export function captura(marcas, pie, nombre, ancho = 420, alto = 420) {
  const c = document.createElement('canvas'); c.width = ancho; c.height = alto;
  return pintar(c.getContext('2d'), ancho, alto, pie, { ...vistaPara(nombre, pie), zoom: 1.12 }, marcas, true) ? c.toDataURL('image/webp', 0.85) : '';
}
// Vista desde la que mejor se ve una marca
export function mejorVista(m) {
  const n = normal(...m.p);
  return [['planta', -n[1]], ['dorso', n[1]], ['interna', n[0]], ['externa', -n[0]], ['talon', -n[2]]].sort((a, b) => b[1] - a[1])[0][0];
}
