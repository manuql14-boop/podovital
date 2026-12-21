// Escribe un PDF A5 con hoja membretada, sin librerías. Texto real (se puede buscar y copiar), letra Helvetica.
const ANCHO = 420, ALTO = 595, M = 34;
const N = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
const B = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];
const WIN = { '€': 128, '‚': 130, '„': 132, '…': 133, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151, '™': 153 };
const PIZARRA = '0.133 0.188 0.247', GRIS = '0.36 0.42 0.48', LINEA = '0.86 0.89 0.92', HUELLA = '0.953 0.963 0.973';

const normal = (t) => String(t ?? '').normalize('NFC').replace(/μ/g, 'µ').replace(/[\u00a0\u2009\u202f\t]/g, ' ').replace(/\r/g, '');
const codigo = (c) => { const n = c.codePointAt(0); return WIN[c] || ((n >= 32 && n < 127) || (n >= 161 && n < 256) ? n : 0); };
// Símbolos que la letra del PDF no tiene. Se avisa en vez de cambiarlos: una dosis no puede salir alterada.
export const noImprimibles = (t) => [...new Set([...normal(t)].filter((c) => c !== '\n' && !codigo(c)))];
const bytes = (t) => [...normal(t)].map((c) => { const n = codigo(c); if (!n) throw new Error(`El símbolo «${c}» no se puede imprimir`); return String.fromCharCode(n); }).join('');
const lit = (t) => '(' + bytes(t).replace(/[\\()]/g, '\\$&') + ')';
export function medir(t, tam, negrita) {
  const w = negrita ? B : N;
  return [...normal(t)].reduce((s, c) => { const n = c.normalize('NFD').codePointAt(0); return s + (n >= 32 && n < 127 ? w[n - 32] : 600); }, 0) * tam / 1000;
}
export function lineas(t, ancho, tam, negrita) {
  const r = [];
  for (const parrafo of normal(t).split('\n')) {
    let l = '';
    for (let p of parrafo.split(/ +/)) {
      if (medir(l ? l + ' ' + p : p, tam, negrita) <= ancho) { l = l ? l + ' ' + p : p; continue; }
      if (l) r.push(l);
      while (medir(p, tam, negrita) > ancho) { let k = p.length - 1; while (k > 1 && medir(p.slice(0, k), tam, negrita) > ancho) k--; r.push(p.slice(0, k)); p = p.slice(k); }
      l = p;
    }
    r.push(l);
  }
  return r;
}

// logo: { datos: texto binario JPEG, w, h }. d: contenido ya listo para mostrar.
export function hojaMembretada({ centro: c, logo, sello, titulo, datos = [], continuacion = '', bloques = [], firma = true, anulada = false, color = '#B23907' }) {
  const NARANJA = [1, 3, 5].map((i) => (parseInt(color.slice(i, i + 2), 16) / 255).toFixed(3)).join(' '); // color del centro
  const paginas = []; let o, y;
  const texto = (t, x, yy, tam, { negrita = false, color = PIZARRA } = {}) => o.push(`BT ${color} rg /F${negrita ? 2 : 1} ${tam} Tf ${x.toFixed(2)} ${yy.toFixed(2)} Td ${lit(t)} Tj ET`);
  const recta = (x1, yy, x2, color, g) => o.push(`${color} RG ${g} w ${x1} ${yy.toFixed(2)} m ${x2} ${yy.toFixed(2)} l S`);
  const circulo = (x, yy, r) => { const k = r * 0.5523; o.push(`${x - r} ${yy} m ${x - r} ${yy + k} ${x - k} ${yy + r} ${x} ${yy + r} c ${x + k} ${yy + r} ${x + r} ${yy + k} ${x + r} ${yy} c ${x + r} ${yy - k} ${x + k} ${yy - r} ${x} ${yy - r} c ${x - k} ${yy - r} ${x - r} ${yy - k} ${x - r} ${yy} c f`); };
  const nueva = () => {
    o = []; paginas.push(o);
    // huella de fondo, el motivo del logotipo
    o.push(`${HUELLA} rg`); [[218, 392, 25], [262, 396, 18], [297, 386, 14], [325, 368, 12], [347, 345, 10]].forEach((a) => circulo(...a));
    o.push(`${HUELLA} RG 24 w 1 J 176 300 m 196 372 338 356 330 254 c 324 190 262 168 236 128 c S 0 J`);
    const h = 58;
    if (logo) o.push(`q ${(h * logo.w / logo.h).toFixed(2)} 0 0 ${h} ${M} ${ALTO - 26 - h} cm /Logo Do Q`);
    const der = (t, yy, tam, op) => { if (t) texto(t, ANCHO - M - medir(t, tam, op?.negrita), yy, tam, op); };
    der(c.especialista || c.nombre, ALTO - 46, 11.5, { negrita: true }); der(c.colegiatura, ALTO - 60, 9, { color: GRIS }); der(c.especialista ? c.nombre : '', ALTO - 73, 9, { color: GRIS });
    recta(M, ALTO - 94, ANCHO - M, NARANJA, 2);
    recta(M, 40, ANCHO - M, LINEA, 0.8);
    const pie = [c.direccion, c.telefono && `Tel. ${c.telefono}`].filter(Boolean).join('  |  ');
    texto(pie, (ANCHO - medir(pie, 8.5)) / 2, 27, 8.5, { color: GRIS });
    y = ALTO - 118;
    if (paginas.length > 1 && continuacion) lineas(`${titulo}${anulada ? ' ANULADA' : ''}, ${continuacion}`, ANCHO - 2 * M, 9.5, true).forEach((l, i, a) => { texto(l, M, y, 9.5, { negrita: true }); y -= i === a.length - 1 ? 22 : 13; });
  };
  const cabe = (alto) => { if (y - alto < 54) nueva(); };
  nueva();
  texto(titulo, M, y, 17, { negrita: true });
  if (anulada) texto('ANULADA', ANCHO - M - medir('ANULADA', 15, true), y, 15, { negrita: true, color: NARANJA });
  y -= 20;
  // cada fila lleva uno o dos datos; los vacíos se saltan
  for (const fila of datos.map((f) => f.filter(([, v]) => v)).filter((f) => f.length)) {
    const ancho = (ANCHO - 2 * M) / fila.length;
    const cols = fila.map(([k, v], i) => { const x0 = M + ancho * i, x = x0 + medir(k + ': ', 9.5, true); return { k, x0, x, l: lineas(v, x0 + ancho - 6 - x, 9.5) }; });
    const n = Math.max(...cols.map((q) => q.l.length));
    for (let i = 0; i < n; i++) {
      cabe(13);
      for (const q of cols) { if (!i) texto(q.k + ':', q.x0, y, 9.5, { negrita: true }); if (q.l[i]) texto(q.l[i], q.x, y, 9.5); }
      y -= 13;
    }
  }
  y -= 3; recta(M, y, ANCHO - M, LINEA, 0.8); y -= 18;
  for (const b of bloques) {
    const sangria = b.numero ? 18 : 0, ancho = ANCHO - 2 * M - sangria;
    const cab = b.titulo ? lineas(b.titulo, ancho, b.numero ? 11 : 11.5, true) : [];
    const cuerpo = b.lineas.filter(Boolean).flatMap((t) => lineas(t, ancho, 10));
    cabe(Math.min(cab.length * 14 + cuerpo.length * 13.5 + 8, 380));
    if (b.numero) texto(`${b.numero}.`, M, y, 11, { negrita: true, color: NARANJA });
    for (const l of cab) { cabe(14); texto(l, M + sangria, y, b.numero ? 11 : 11.5, { negrita: true }); y -= 14; }
    for (const l of cuerpo) { cabe(13.5); texto(l, M + sangria, y, 10); y -= 13.5; }
    y -= 8;
  }
  if (firma) {
    cabe(50); const yf = sello ? 58 : Math.min(y - 38, 92), x1 = ANCHO - M - 170;
    if (sello) {
      // el sello ya trae su línea y su nombre; Multiply deja ver el fondo de la hoja
      const e = Math.min(170 / sello.w, Math.min(96, y + 8 - yf) / sello.h), w = sello.w * e, h = sello.h * e;
      o.push(`q /GS gs ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${(x1 + (170 - w) / 2).toFixed(2)} ${yf} cm /Sello Do Q`);
    } else recta(x1, yf, ANCHO - M, PIZARRA, 0.8);
    const t = 'Firma y sello'; texto(t, x1 + (170 - medir(t, 9)) / 2, yf - 12, 9, { color: GRIS });
  }
  if (paginas.length > 1) paginas.forEach((p, i) => { o = p; const t = `Hoja ${i + 1} de ${paginas.length}`; texto(t, ANCHO - M - medir(t, 8), 46, 8, { color: GRIS }); });

  const obj = []; const mas = (s) => obj.push(s);
  const imagen = (m) => `<< /Type /XObject /Subtype /Image /Width ${m.w} /Height ${m.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${m.datos.length} >>\nstream\n${m.datos}\nendstream`;
  const imagenes = [['Logo', logo], ['Sello', sello]].filter(([, m]) => m);
  const base = 5 + imagenes.length;
  mas('<< /Type /Catalog /Pages 2 0 R /Lang (es-PE) >>');
  mas(`<< /Type /Pages /Count ${paginas.length} /Kids [${paginas.map((_, i) => `${base + i * 2} 0 R`).join(' ')}] >>`);
  mas('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  mas('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  imagenes.forEach(([, m]) => mas(imagen(m)));
  paginas.forEach((p, i) => {
    const s = p.join('\n');
    mas(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ANCHO} ${ALTO}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> /ExtGState << /GS << /Type /ExtGState /BM /Multiply >> >>${imagenes.length ? ` /XObject << ${imagenes.map(([n], j) => `/${n} ${5 + j} 0 R`).join(' ')} >>` : ''} >> /Contents ${base + i * 2 + 1} 0 R >>`);
    mas(`<< /Length ${s.length} >>\nstream\n${s}\nendstream`);
  });
  let f = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'; const pos = [];
  obj.forEach((s, i) => { pos.push(f.length); f += `${i + 1} 0 obj\n${s}\nendobj\n`; });
  const xref = f.length;
  f += `xref\n0 ${obj.length + 1}\n0000000000 65535 f \n${pos.map((p) => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${obj.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Uint8Array.from(f, (ch) => ch.charCodeAt(0));
}

// El logotipo pasa a JPEG sobre blanco para poder ir dentro del PDF
export async function cargarLogo(url) {
  const im = new Image(); im.src = url; await im.decode();
  const cv = document.createElement('canvas'); cv.width = im.naturalWidth; cv.height = im.naturalHeight;
  const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.drawImage(im, 0, 0);
  return { datos: atob(cv.toDataURL('image/jpeg', 0.93).split(',')[1]), w: cv.width, h: cv.height };
}
