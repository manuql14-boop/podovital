import * as db from './db.js';
import { riesgoIWGDF, FUENTE_IWGDF, RIESGOS, cent, leerMonto, pendientes, existencias, nivelStock, entero, soles, saldo, hoy, sumarDias, sumarMeses, edad, enlaceWhatsApp, estadoPaquete, TIPOS_PRODUCTO, tipoProducto, porTipo, seCruzan, turnos, enHorario, horasLibres, costoDe, sinCobro, fechaCobro, listaAdulto, listaNino, medAdulto, medNino, dosisNino, avisosMed, dosAntibioticos, excedeNaproxeno } from './logica.js';
import { HALLAZGOS, hallazgo, dibujar, puntoDelToque } from './podograma.js';
import { libro } from './excel.js';
import * as ia from './ia.js';
import { PROCEDIMIENTOS_INICIALES, textoConsentimiento, faltantes, pedidoIA } from './consentimientos.js';
import { ic } from './iconos.js';
import { hojaMembretada, cargarLogo, noImprimibles } from './pdf.js';
const modelo3d = () => import('./pie3d.js'); // se carga solo cuando se usa

// ---------- utilidades de pantalla ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const principal = $('#principal');
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const aFecha = (f) => { const [a, m, d] = f.split('-').map(Number); return new Date(a, m - 1, d); };
const fechaLarga = (f) => { const d = aFecha(f); return `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`; };
const fechaCorta = (f) => { if (!f) return ''; const d = aFecha(f.slice(0, 10)); return `${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`; };
const MEDIOS = ['Efectivo', 'Yape', 'Plin', 'Transferencia', 'Tarjeta'];
const ESTADOS = { pendiente: 'Pendiente', confirmada: 'Confirmada', atendida: 'Atendida', falta: 'No asistió', cancelada: 'Cancelada' };

function aviso(texto) {
  const t = $('#aviso');
  t.textContent = texto; t.hidden = false;
  clearTimeout(aviso.t); aviso.t = setTimeout(() => (t.hidden = true), 2600);
}

// Hoja que sube desde abajo con un formulario. Devuelve los datos o null.
function hoja(titulo, cuerpo, { boton = 'Guardar', alAbrir, peligro } = {}) {
  return new Promise((ok) => {
    const fondo = document.createElement('div');
    fondo.className = 'fondo-hoja';
    fondo.innerHTML = `<form class="hoja" novalidate>
      <header><h2>${esc(titulo)}</h2><button type="button" class="x" aria-label="Cerrar">${ic('cerrar')}</button></header>
      <div class="cuerpo">${cuerpo}</div>
      ${boton ? `<footer><button class="btn ${peligro ? 'peligro' : 'primario'} ancho">${esc(boton)}</button></footer>` : ''}
    </form>`;
    document.body.append(fondo);
    document.body.classList.add('sin-scroll');
    const form = $('form', fondo);
    const cerrar = (v) => { fondo.remove(); if (!$('.fondo-hoja')) document.body.classList.remove('sin-scroll'); ok(v); };
    let escrito = false; if (boton) form.addEventListener('input', () => (escrito = true));
    const salir = () => { if (!escrito || confirm('Aún no has guardado. ¿Salir y perder lo que escribiste?')) cerrar(null); };
    $('.x', fondo).onclick = salir;
    fondo.addEventListener('click', (e) => { if (e.target === fondo) salir(); });
    form.onsubmit = (e) => {
      e.preventDefault();
      const falta = $$('[required]', form).find((c) => !c.closest('[hidden]') && !c.value.trim());
      if (falta) { falta.focus(); aviso('Completa: ' + (falta.dataset.nombre || falta.name)); return; }
      const malo = $$('[inputmode=decimal]', form).find((c) => !c.closest('[hidden]') && c.value.trim() && (leerMonto(c.value) == null || (c.required && !leerMonto(c.value))));
      if (malo) { malo.focus(); aviso(`Revisa «${malo.dataset.nombre}»: escribe solo el número, por ejemplo 80 o 80.50`); return; }
      cerrar(leer(form));
    };
    form.cerrar = cerrar;
    alAbrir?.(form);
    setTimeout(() => $('input:not([type=hidden]),select,textarea', form)?.focus({ preventScroll: true }), 250);
  });
}
function leer(form) {
  const d = {};
  for (const c of form.elements) {
    if (!c.name) continue;
    if (c.type === 'checkbox') { if ('grupo' in c.dataset) { (d[c.name] ||= []); if (c.checked) d[c.name].push(c.value); } else d[c.name] = c.checked; }
    else if (c.type === 'radio') { if (c.checked) d[c.name] = c.value; }
    else d[c.name] = c.value.trim();
  }
  return d;
}
const campo = (etq, html) => `<label class="campo"><span>${etq}</span>${html}</label>`;
const entrada = (name, etq, v = '', extra = '') => campo(etq, `<input name="${name}" value="${esc(v)}" data-nombre="${esc(etq)}" ${extra}>`);
const texto = (name, etq, v = '', extra = '') => campo(etq, `<textarea name="${name}" ${/rows=/.test(extra) ? '' : 'rows="3"'} ${extra}>${esc(v)}</textarea>`);
const opciones = (lista, v) => lista.map((o) => { const [val, nom] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(val)}" ${val === v ? 'selected' : ''}>${esc(nom)}</option>`; }).join('');
const chips = (name, lista, sel = []) => `<div class="chips">${lista.map((o) => `<label class="chip"><input type="checkbox" name="${name}" data-grupo value="${esc(o)}" ${sel.includes(o) ? 'checked' : ''}><span>${esc(o)}</span></label>`).join('')}</div>`;
const marca = (name, etq, v) => `<label class="interruptor"><input type="checkbox" name="${name}" ${v ? 'checked' : ''}><span>${etq}</span></label>`;

// ---------- datos iniciales ----------
const SERVICIOS_INICIALES = [
  { nombre: 'Podología clínica (quiropodia)', duracion: 45, sesiones: 0 },
  { nombre: 'Uña encarnada (onicocriptosis)', duracion: 45, sesiones: 0 },
  { nombre: 'Estudio de la pisada (biomecánica)', duracion: 60, sesiones: 0 },
  { nombre: 'Plantillas personalizadas', duracion: 30, sesiones: 0 },
  { nombre: 'Pie diabético: control', duracion: 45, sesiones: 0 },
  { nombre: 'Onicomicosis (paquete)', duracion: 30, sesiones: 6, intervaloDias: 15 },
  { nombre: 'Verruga plantar (paquete)', duracion: 30, sesiones: 4, intervaloDias: 7 },
  { nombre: 'Ortonixia (paquete)', duracion: 30, sesiones: 3, intervaloDias: 30 },
];
let servicios = [];
async function corregirFechasPago() {
  if (await db.ajuste('fechasPago')) return;
  for (const p of await db.todos('pagos')) { const f = fechaCobro(p); if (f !== p.fecha) await db.guardar('pagos', { ...p, fecha: f, fechaAntes: p.fecha }); }
  await db.ajuste('fechasPago', 1);
}
const hastaHoy = (f) => (f > hoy() ? hoy() : f);
async function cargarServicios() {
  servicios = (await db.todos('servicios')).filter((s) => !s.oculto).sort((a, b) => a.orden - b.orden);
  if (!servicios.length && !(await db.ajuste('sembrado'))) {
    let orden = 0;
    for (const s of SERVICIOS_INICIALES) await db.guardar('servicios', { ...s, precio: 0, orden: orden++ });
    await db.ajuste('sembrado', true);
    return cargarServicios();
  }
}
const servicio = (id) => servicios.find((s) => s.id === id);
const nombreServicio = (id) => servicio(id)?.nombre || '';
const opcionesServicio = (v, soloPaquetes) => opciones([['', '— Elegir —'], ...servicios.filter((s) => soloPaquetes == null || !!s.sesiones === soloPaquetes).map((s) => [s.id, s.nombre + (s.precio ? ' · ' + soles(s.precio) : '')])], v);
// Firma y sello del profesional. Vive solo en este celular: nunca se publica con la app.
const firmaProf = () => db.ajuste('firmaProf');
async function guardarFirma(archivo) {
  if (!archivo) return false;
  try { await db.ajuste('firmaProf', await limpiarFirma(archivo)); aviso('Firma guardada'); return true; } catch (x) { alert(x.message || 'No se pudo leer la imagen.'); return false; }
}
async function limpiarFirma(archivo) {
  const bmp = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
  const k = Math.min(1, 1200 / Math.max(bmp.width, bmp.height)), w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const x = cv.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(bmp, 0, 0, w, h);
  const im = x.getImageData(0, 0, w, h), px = im.data, luz = new Uint8Array(w * h), cuenta = new Uint32Array(256);
  for (let i = 0; i < luz.length; i++) cuenta[(luz[i] = (px[i * 4] * 3 + px[i * 4 + 1] * 6 + px[i * 4 + 2]) / 10)]++;
  let papel = 255; for (let n = 0; papel > 0 && (n += cuenta[papel]) < luz.length / 2; ) papel--; // el tono más común es el papel
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let i = 0; i < luz.length; i++) {
    const a = Math.max(0, Math.min(1, (papel - 22 - luz[i]) / 70));
    px[i * 4 + 3] = a * 255;
    if (a > 0.3) { const cx = i % w, cy = (i / w) | 0; if (cx < x0) x0 = cx; if (cx > x1) x1 = cx; if (cy < y0) y0 = cy; if (cy > y1) y1 = cy; }
  }
  if (x1 - x0 < 20 || y1 - y0 < 10) throw new Error('No se distingue la firma. Usa tinta oscura sobre papel blanco.');
  x.putImageData(im, 0, 0);
  const m = 6, r = document.createElement('canvas'); r.width = x1 - x0 + 2 * m; r.height = y1 - y0 + 2 * m;
  r.getContext('2d').drawImage(cv, m - x0, m - y0);
  return r.toDataURL('image/png');
}
const centro = async () => ({ nombre: 'PodoVital', especialista: '', colegiatura: '', direccion: 'Av. Luzuriaga 571, 2do Piso', telefono: '963 081 988', manana1: '08:30', manana2: '12:30', tarde1: '15:00', tarde2: '19:30', ...(await db.ajuste('centro')) });

// Cada centro usa su logotipo y su color. [vivo, arco, oscuro para texto, claro de fondo]
const COLORES = {
  naranja: ['#FF6A2B', '#FF8248', '#B23907', '#FFE6DA', 'Naranja'], amarillo: ['#FFC531', '#FFD25C', '#7A4F00', '#FFF1CC', 'Amarillo'], verde: ['#62CC7E', '#7FD897', '#14632D', '#DDF4E3', 'Verde'],
  turquesa: ['#2FC6B6', '#55D3C6', '#0A6660', '#D6F3F0', 'Turquesa'], azul: ['#74A9FF', '#8FBBFF', '#1F4FA8', '#E0EBFF', 'Azul'], rosa: ['#FF8DB0', '#FFA5C0', '#A3194F', '#FFE3EC', 'Rosa'],
};
const marcaCentro = async () => { const m = (await db.ajuste('marca')) || {}; return { color: COLORES[m.color] ? m.color : 'naranja', logo: m.logo || '' }; };
const logoCentro = async () => (await marcaCentro()).logo || 'logo.png';
async function aplicarMarca() {
  const [m, c] = await Promise.all([marcaCentro(), centro()]);
  ['--marca', '--marca-arco', '--marca-osc', '--marca-claro'].forEach((v, i) => document.documentElement.style.setProperty(v, COLORES[m.color][i]));
  $('.marca img').src = m.logo || 'cabecera.png'; $('#bloqueo img').src = m.logo || 'logo.png';
  $$('.marca img, #bloqueo img').forEach((i) => (i.alt = c.nombre)); document.title = c.nombre;
}
// Reduce el logotipo subido y recorta los bordes vacíos (transparentes o blancos)
async function prepararLogo(archivo) {
  const bmp = await createImageBitmap(archivo), k = Math.min(1, 900 / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * k), h = Math.round(bmp.height * k), cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(bmp, 0, 0, w, h);
  const px = x.getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let i = 0; i < w * h; i++) if (px[i * 4 + 3] > 20 && Math.min(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]) < 244) { const a = i % w, b = (i / w) | 0; if (a < x0) x0 = a; if (a > x1) x1 = a; if (b < y0) y0 = b; if (b > y1) y1 = b; }
  if (x1 - x0 < 10 || y1 - y0 < 10) throw new Error('La imagen parece vacía. Usa el logotipo sobre fondo blanco o transparente.');
  const r = document.createElement('canvas'); r.width = x1 - x0 + 1; r.height = y1 - y0 + 1; r.getContext('2d').drawImage(cv, -x0, -y0);
  return r.toDataURL('image/png');
}

async function pedirPersistencia() {
  if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist();
}

// ---------- pacientes ----------
async function pacientesOrdenados() { return (await db.todos('pacientes')).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')); }
const avatar = (n, mas = '') => `<span class="avatar t${[...n].reduce((s, c) => s + c.charCodeAt(0), 0) % 6}${mas}" aria-hidden="true">${esc(iniciales(n))}</span>`;
const iniciales = (n) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
function alertas(p) {
  const a = p.antecedentes || {};
  const l = [];
  if (a.diabetes) l.push(['rojo', 'Diabetes' + (a.tipoDiabetes ? ' ' + a.tipoDiabetes : '')]);
  if (a.anticoagulantes) l.push(['rojo', 'Anticoagulado']);
  if (a.alergias) l.push(['ambar', 'Alergias: ' + a.alergias]);
  if (a.circulacion) l.push(['ambar', 'Problema circulatorio']);
  if (a.hta) l.push(['gris', 'Hipertensión']);
  return l.map(([c, t]) => `<span class="alerta ${c}">${esc(t)}</span>`).join('');
}

// Quien reservó solo con nombre y celular: su ficha se completa al llegar, antes de atenderlo
async function registrado(p) {
  if (!p.provisional) return p;
  aviso('Primero completa su registro');
  return formPaciente(p);
}
async function formPaciente(p = {}) {
  const a = p.antecedentes || {};
  const d = await hoja(p.provisional ? 'Registrar al paciente' : p.id ? 'Datos del paciente' : 'Nuevo paciente', `
    ${entrada('nombre', 'Nombres y apellidos', p.nombre, 'required autocomplete="off"')}
    <div class="fila2">${entrada('celular', 'Celular', p.celular, 'inputmode="tel"')}${entrada('dni', 'DNI', p.dni, 'inputmode="numeric"')}</div>
    <div class="fila2">${entrada('nacimiento', 'Nacimiento', p.nacimiento, 'type="date"')}
      ${campo('Sexo', `<select name="sexo">${opciones([['', '—'], ['F', 'Femenino'], ['M', 'Masculino']], p.sexo)}</select>`)}</div>
    ${entrada('direccion', 'Dirección', p.direccion)}
    <div class="fila2">${entrada('ocupacion', 'Ocupación', p.ocupacion)}${entrada('calzado', 'Calzado habitual', p.calzado)}</div>
    ${entrada('deporte', 'Actividad física', p.deporte)}
    <h3>Antecedentes</h3>
    ${marca('diabetes', 'Diabetes', a.diabetes)}
    ${campo('Tipo y tiempo de diabetes', `<input name="tipoDiabetes" value="${esc(a.tipoDiabetes)}" placeholder="Ej.: tipo 2, 8 años">`)}
    ${marca('hta', 'Hipertensión', a.hta)}
    ${marca('anticoagulantes', 'Toma anticoagulantes', a.anticoagulantes)}
    ${marca('circulacion', 'Problema circulatorio / várices', a.circulacion)}
    ${entrada('alergias', 'Alergias y medicamentos que le hacen daño', a.alergias, 'placeholder="Ninguna conocida"')}
    ${texto('medicacion', 'Medicación actual', a.medicacion)}
    ${texto('otros', 'Otros antecedentes (cirugías, enfermedades)', a.otros)}
    ${texto('nota', 'Nota interna (no clínica)', p.nota)}
  `);
  if (!d) return null;
  const { diabetes, tipoDiabetes, hta, anticoagulantes, circulacion, alergias, medicacion, otros, ...datos } = d;
  Object.assign(p, datos, { antecedentes: { diabetes, tipoDiabetes, hta, anticoagulantes, circulacion, alergias, medicacion, otros }, provisional: false });
  await db.guardar('pacientes', p);
  pedirPersistencia();
  aviso('Paciente guardado');
  return p;
}

// ---------- vistas ----------
const vistas = {};
// Cabecera de cada pantalla: la franja con el color del centro
const portada = (href, volver, titulo, clase = '', extra = '') => `<section class="portada corta ${clase}">${href ? `<a href="${href}" class="volver">${ic('atras')}${volver}</a>` : ''}<h1>${titulo}</h1>${extra}</section>`;

vistas.inicio = async () => {
  const f = hoy();
  const [citas, pacientes, pagos, cargos, atenciones, paquetes, c] = await Promise.all([db.todos('citas'), db.todos('pacientes'), db.todos('pagos'), db.todos('cargos'), db.todos('atenciones'), db.todos('paquetes'), centro()]);
  const porId = Object.fromEntries(pacientes.map((p) => [p.id, p]));
  const deHoy = citas.filter((x) => x.fecha === f && x.estado !== 'cancelada').sort((a, b) => a.hora.localeCompare(b.hora));
  const cobrado = pagos.filter((p) => p.fecha === f).reduce((s, p) => s + p.monto, 0);
  const porCobrar = cargos.reduce((s, x) => s + x.monto, 0) - pagos.reduce((s, x) => s + x.monto, 0);
  const manana = sumarDias(f, 1);
  const porAvisar = citas.filter((x) => x.fecha === manana && !x.avisado && ['pendiente', 'confirmada'].includes(x.estado));
  const conCitaFutura = new Set(citas.filter((x) => x.fecha >= f && ['pendiente', 'confirmada'].includes(x.estado)).map((x) => x.pacienteId));
  // Controles por agendar: próximo control anotado o siguiente sesión de paquete, sin cita futura
  const controles = [];
  const ultimaPorPaciente = {};
  for (const a of atenciones) if (!ultimaPorPaciente[a.pacienteId] || a.fecha > ultimaPorPaciente[a.pacienteId].fecha) ultimaPorPaciente[a.pacienteId] = a;
  for (const a of Object.values(ultimaPorPaciente)) if (a.proximoControl && a.proximoControl <= sumarDias(f, 14) && !conCitaFutura.has(a.pacienteId)) controles.push({ p: porId[a.pacienteId], fecha: a.proximoControl, que: 'Control' });
  for (const q of paquetes.filter((q) => q.estado !== 'terminado')) {
    const e = estadoPaquete(q, atenciones.filter((a) => a.paqueteId === q.id));
    if (e.siguiente && e.siguiente <= sumarDias(f, 14) && !conCitaFutura.has(q.pacienteId) && !controles.some((x) => x.p?.id === q.pacienteId)) controles.push({ p: porId[q.pacienteId], fecha: e.siguiente, que: `${q.nombre}: sesión ${e.usadas + 1} de ${q.sesiones}` });
  }
  const ultimaCopia = await db.ajuste('ultimaCopia');
  const diasCopia = ultimaCopia ? Math.floor((Date.now() - new Date(ultimaCopia)) / 864e5) : null;
  const sinPrecio = servicios.filter((s) => !s.precio).length;
  const reponer = (await inventario()).filter((x) => x.nivel !== 'bien');
  const quedan = deHoy.filter((x) => ['pendiente', 'confirmada'].includes(x.estado)).length;
  const hechas = deHoy.filter((x) => x.estado === 'atendida').length;
  const sigue = deHoy.find((x) => ['pendiente', 'confirmada'].includes(x.estado));
  const titular = quedan ? `${quedan} cita${quedan === 1 ? '' : 's'}<br>${hechas ? 'más hoy' : 'hoy'}` : deHoy.length ? 'Día<br>completo' : 'Día<br>libre';
  return `
    <section class="portada inicio">
      <a class="pie" href="#/modelo" aria-label="Abrir el pie en 3D"><img src="pie.webp" alt="" width="678" height="818"></a>
      <p>${fechaLarga(f).replace(/^./, (l) => l.toUpperCase())}</p>
      <h1>${titular}</h1>
      <p class="sub">${sigue ? `La próxima es a las ${sigue.hora}` : deHoy.length ? 'Ya no quedan citas por atender' : 'No hay citas en la agenda'}</p>
      ${hechas ? `<div class="avance" role="img" aria-label="${hechas} de ${deHoy.length} citas atendidas">${[18, 14, 12, 10, 8].map((t, i) => `<i style="width:${t}px;height:${t}px" class="${hechas / deHoy.length > i / 5 ? 'lleno' : ''}"></i>`).join('')}</div><p aria-hidden="true">${hechas} de ${deHoy.length} atendidas</p>` : ''}
    </section>
    ${sigue ? `<div class="sigue"><b>${sigue.hora}</b><div><span>${esc(porId[sigue.pacienteId]?.nombre || '')}</span><small>${esc(nombreServicio(sigue.servicioId) || sigue.motivo || 'Consulta')}</small></div><button class="btn primario chico" data-atender="${sigue.id}">Atender</button></div>`
      : `<div class="sigue"><div><span>${pacientes.length ? '¿Agendamos a alguien?' : 'Agenda tu primera cita'}</span><small>También puede ser un paciente nuevo</small></div><button class="btn primario chico" id="agendarHoy">Agendar</button></div>`}
    <nav class="accesos" aria-label="Accesos rápidos">
      ${[['cita', 'cita', 'Cita'], ['paciente', 'persona', 'Paciente'], ['cobrar', 'cobro', 'Cobrar'], ['vender', 'caja', 'Vender']].map(([k, i, n]) => `<button data-crear="${k}"><span class="tapa">${ic(i)}</span>${n}</button>`).join('')}
    </nav>
    <div class="cifras"><a href="#/caja"><small>Cobrado hoy</small><b>${soles(cobrado)}</b></a><a href="#/caja?deudas" class="${porCobrar > 0 ? 'debe' : ''}"><small>Por cobrar</small><b>${soles(Math.max(0, porCobrar))}</b></a></div>
    ${pacientes.length && (diasCopia === null || diasCopia >= 7) ? `<a class="banda alerta-banda" href="#/copia">${diasCopia === null ? 'Aún no has guardado una copia de seguridad' : `Tu última copia es de hace ${diasCopia} días`}. Guárdala ahora: si pierdes el celular, se pierden los datos.</a>` : ''}
    ${sinPrecio ? `<a class="banda" href="#/servicios">Pon el precio de tus ${sinPrecio} servicios para que la caja calcule solo.</a>` : ''}
    ${reponer.length ? `<section class="bloque"><header><h2>Productos por reponer</h2><a href="#/productos">Ver todos</a></header>${reponer.slice(0, 4).map(lineaProducto).join('')}${reponer.length > 4 ? `<p class="ayuda">Y ${reponer.length - 4} más.</p>` : ''}</section>` : ''}
    <section class="bloque"><header><h2>Agenda de hoy</h2><a href="#/agenda">Ver agenda</a></header>
      ${deHoy.length ? deHoy.map((x) => tarjetaCita(x, porId[x.pacienteId])).join('') : '<p class="vacio">No hay citas para hoy.</p>'}
    </section>
    ${porAvisar.length ? `<section class="bloque"><header><h2>Recordar citas de mañana</h2></header>
      ${porAvisar.map((x) => `<div class="linea"><div><b>${esc(porId[x.pacienteId]?.nombre)}</b><small>${x.hora} · ${esc(nombreServicio(x.servicioId) || x.motivo)}</small></div><button class="btn wa" data-avisar="${x.id}">WhatsApp</button></div>`).join('')}</section>` : ''}
    ${controles.length ? `<section class="bloque"><header><h2>Controles por agendar</h2></header>
      ${controles.filter((x) => x.p).sort((a, b) => a.fecha.localeCompare(b.fecha)).map((x) => `<a class="linea" href="#/paciente/${x.p.id}"><div><b>${esc(x.p.nombre)}</b><small>${esc(x.que)} · ${x.fecha < f ? 'vencido el ' : ''}${fechaCorta(x.fecha)}</small></div><span class="flecha">${ic('sig')}</span></a>`).join('')}</section>` : ''}
    ${!pacientes.length ? `<section class="bloque bienvenida"><h2>Empieza aquí</h2><p>Registra a tu primer paciente o agenda una cita. Todo se guarda en este celular.</p><a class="btn primario" href="#/pacientes?nuevo">Registrar paciente</a></section>` : ''}
  `;
};
vistas.inicio.despues = () => {
  $$('.accesos [data-crear]').forEach((b) => (b.onclick = () => CREAR[b.dataset.crear]()));
  $('#agendarHoy')?.addEventListener('click', () => formCita({ fecha: hoy() }));
  $('[data-atender]')?.addEventListener('click', async (e) => { const x = await db.uno('citas', e.currentTarget.dataset.atender); formAtencion(await db.uno('pacientes', x.pacienteId), { cita: x }); });
  $$('[data-avisar]').forEach((b) => (b.onclick = () => recordar(b.dataset.avisar)));
  enlazarCitas();
};

function tarjetaCita(x, p) {
  return `<button class="cita estado-${x.estado}" data-cita="${x.id}">
    <span class="hora">${x.hora}</span>
    <span class="info"><b>${esc(p?.nombre || '¿?')}${p?.provisional ? ' <em class="nuevo">Nuevo</em>' : ''}</b><small>${esc(nombreServicio(x.servicioId) || x.motivo || 'Consulta')}</small></span>
    <span class="estado">${ESTADOS[x.estado]}</span></button>`;
}

async function recordar(citaId) {
  const x = await db.uno('citas', citaId);
  const p = await db.uno('pacientes', x.pacienteId);
  const c = await centro();
  const msg = `Hola ${p.nombre.split(' ')[0]}, le recordamos su cita en ${c.nombre} el ${fechaLarga(x.fecha)} a las ${x.hora} (${c.direccion}). Por favor confirme su asistencia. ¡Gracias!`;
  const url = enlaceWhatsApp(p.celular, msg);
  if (!url) return aviso('El paciente no tiene un celular válido');
  window.open(url, '_blank');
  x.avisado = new Date().toISOString();
  await db.guardar('citas', x);
  setTimeout(irA, 400);
}

// ---------- agenda ----------
let diaAgenda = hoy();
vistas.agenda = async () => {
  const [citas, pacientes, c] = await Promise.all([db.todos('citas'), db.todos('pacientes'), centro()]), ts = turnos(c);
  const porId = Object.fromEntries(pacientes.map((p) => [p.id, p]));
  const d = aFecha(diaAgenda);
  const lunes = sumarDias(diaAgenda, -((d.getDay() + 6) % 7));
  const semana = Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i));
  const delDia = citas.filter((x) => x.fecha === diaAgenda).sort((a, b) => a.hora.localeCompare(b.hora));
  const enTurno = (x, t) => x.hora >= t.de && x.hora < t.a, fuera = delDia.filter((x) => !ts.some((t) => enTurno(x, t)));
  const grupos = ts.length ? [...ts.map((t) => [`${t.nombre}, ${t.de} a ${t.a}`, delDia.filter((x) => enTurno(x, t))]), ['Fuera de horario', fuera]].filter(([, l]) => l.length) : [['', delDia]];
  return `
    <section class="portada corta"><header class="cabeza-agenda">
      <button class="icono" data-mover="-7" aria-label="Semana anterior">${ic('atras')}</button>
      <label class="mes">${MESES[d.getMonth()]} ${d.getFullYear()}<input type="date" id="elegirDia" value="${diaAgenda}"></label>
      <button class="icono" data-mover="7" aria-label="Semana siguiente">${ic('sig')}</button>
    </header>
    <div class="semana">${semana.map((f) => {
      const n = citas.filter((x) => x.fecha === f && x.estado !== 'cancelada').length;
      return `<button class="dia ${f === diaAgenda ? 'activo' : ''} ${f === hoy() ? 'hoy' : ''}" data-dia="${f}" aria-label="${fechaLarga(f)}, ${n} cita${n === 1 ? '' : 's'}"><small>${DIAS[aFecha(f).getDay()].slice(0, 3)}</small><b>${aFecha(f).getDate()}</b><i>${'<u></u>'.repeat(Math.min(n, 4))}</i></button>`;
    }).join('')}</div></section>
    <div class="fila-dia"><h2 class="titulo-dia">${diaAgenda === hoy() ? 'Hoy, ' : ''}${fechaLarga(diaAgenda)}</h2>${delDia.length ? `<button class="btn oscuro chico" id="nuevaCita">${ic('mas')}Cita</button>` : ''}</div>
    ${delDia.length ? grupos.map(([n, l]) => `${n ? `<h3 class="turno">${n}</h3>` : ''}${l.map((x) => tarjetaCita(x, porId[x.pacienteId])).join('')}`).join('') : `<div class="vacio-guia">${ic('cita')}<p>Este día está libre.</p><button class="btn primario" id="nuevaCita">Agendar una cita</button></div>`}`;
};
vistas.agenda.despues = () => {
  $$('[data-mover]').forEach((b) => (b.onclick = () => { diaAgenda = sumarDias(diaAgenda, +b.dataset.mover); irA(); }));
  $$('[data-dia]').forEach((b) => (b.onclick = () => { diaAgenda = b.dataset.dia; irA(); }));
  $('#elegirDia').onchange = (e) => { if (e.target.value) { diaAgenda = e.target.value; irA(); } };
  $('#nuevaCita').onclick = () => formCita({ fecha: diaAgenda });
  enlazarCitas();
};

function enlazarCitas() { $$('[data-cita]').forEach((b) => (b.onclick = () => accionesCita(b.dataset.cita))); }

async function formCita(x = {}) {
  const [pacientes, ts] = [await pacientesOrdenados(), turnos(await centro())];
  const fijo = x.pacienteId ? pacientes.find((p) => p.id === x.pacienteId) : null;
  const d = await hoja(x.id ? 'Cambiar cita' : 'Nueva cita', `
    ${fijo ? `<p class="paciente-fijo">${esc(fijo.nombre)}</p>` : `
    <div class="segmento dos"><label><input type="radio" name="quien" value="registrado" ${x.quien === 'nuevo' ? '' : 'checked'}><span>Ya registrado</span></label><label><input type="radio" name="quien" value="nuevo" ${x.quien === 'nuevo' ? 'checked' : ''}><span>Paciente nuevo</span></label></div>
    <div id="buscarPac">${campo('Paciente', `<input name="paciente" list="listaPac" autocomplete="off" placeholder="Escribe el nombre" data-nombre="Paciente">`)}
      <datalist id="listaPac">${pacientes.map((p) => `<option value="${esc(p.nombre)}${p.celular ? ' · ' + esc(p.celular) : ''}">`).join('')}</datalist></div>
    <div id="pacNuevo" hidden>${entrada('nuevoNombre', 'Nombre y apellido', x.nuevoNombre, 'required autocomplete="off"')}${entrada('nuevoCelular', 'Celular', x.nuevoCelular, 'inputmode="tel" placeholder="Para el recordatorio por WhatsApp"')}
      <p class="ayuda">Basta con esto para reservar. Su ficha se completa cuando llegue.</p></div>`}
    <div class="fila2">${entrada('fecha', 'Fecha', x.fecha || hoy(), 'type="date" required')}${entrada('hora', 'Hora', x.hora || '', 'type="time" required step="300"')}</div>
    <div id="libres"></div>
    ${campo('Servicio', `<select name="servicioId">${opcionesServicio(x.servicioId)}</select>`)}
    <div class="fila2">${entrada('duracion', 'Duración (min)', x.duracion || '', 'inputmode="numeric"')}${entrada('motivo', 'Motivo / nota', x.motivo)}</div>
  `, {
    alAbrir: (f) => {
      const sel = f.elements.servicioId;
      sel.onchange = () => { const s = servicio(sel.value); if (s && !f.elements.duracion.value) f.elements.duracion.value = s.duracion || ''; };
      // horas libres del día según el horario, la duración y las demás citas
      const marcar = () => $$('.hora-libre', f).forEach((b) => b.setAttribute('aria-pressed', b.textContent === f.elements.hora.value));
      const libres = async () => {
        const dia = f.elements.fecha.value, dur = +f.elements.duracion.value || servicio(sel.value)?.duracion || 30;
        if (!dia || !ts.length || dia < hoy()) { $('#libres', f).innerHTML = ''; return; }
        const citas = (await db.citasDe(dia)).filter((c) => c.id !== x.id);
        if (dia !== f.elements.fecha.value) return;
        const ahora = new Date().toTimeString().slice(0, 5), l = horasLibres(ts, citas, dur, dia === hoy() ? ahora : '00:00');
        $('#libres', f).innerHTML = l.length ? `<p class="ayuda">Horas libres</p><div class="horas">${l.map((h) => `<button type="button" class="hora-libre">${h}</button>`).join('')}</div>` : `<p class="recordatorio">${dia === hoy() ? 'Hoy ya no quedan horas libres.' : 'Este día no tiene horas libres.'}</p>`;
        $$('.hora-libre', f).forEach((b) => (b.onclick = () => { f.elements.hora.value = b.textContent; marcar(); }));
        marcar();
      };
      f.addEventListener('change', (e) => { if (['fecha', 'servicioId', 'duracion'].includes(e.target.name)) setTimeout(libres); else marcar(); });
      libres();
      if (!fijo) {
        const ver = () => { const n = f.elements.quien.value === 'nuevo'; $('#buscarPac', f).hidden = n; $('#pacNuevo', f).hidden = !n; };
        $$('[name=quien]', f).forEach((r) => (r.onchange = () => { ver(); f.elements[f.elements.quien.value === 'nuevo' ? 'nuevoNombre' : 'paciente'].focus(); })); ver();
      }
    },
  });
  if (!d) return;
  let pacienteId = x.pacienteId, crear = null;
  const datosCita = { fecha: d.fecha, hora: d.hora, servicioId: d.servicioId, duracion: d.duracion, motivo: d.motivo };
  if (!fijo) {
    if (d.quien === 'nuevo') {
      const cel = d.nuevoCelular.replace(/\D/g, '').slice(-9);
      const ya = pacientes.find((p) => p.nombre.toLowerCase() === d.nuevoNombre.toLowerCase() || (cel.length === 9 && (p.celular || '').replace(/\D/g, '').slice(-9) === cel));
      if (ya && confirm(`${ya.nombre} ya está en tus pacientes${ya.celular ? ' (' + ya.celular + ')' : ''}. ¿Es la misma persona?\n\nAceptar: usar su ficha. Cancelar: crear uno nuevo.`)) pacienteId = ya.id;
      else crear = { nombre: d.nuevoNombre, celular: d.nuevoCelular, provisional: true, antecedentes: {} };
    } else {
      const elegido = pacientes.find((p) => `${p.nombre}${p.celular ? ' · ' + p.celular : ''}` === d.paciente) || pacientes.find((p) => p.nombre.toLowerCase() === d.paciente.toLowerCase());
      if (!elegido) {
        if (d.paciente) { aviso('No está registrado: agrega su celular'); return formCita({ ...x, ...datosCita, quien: 'nuevo', nuevoNombre: d.paciente }); }
        aviso('Escribe el nombre del paciente'); return formCita({ ...x, ...datosCita });
      }
      pacienteId = elegido.id;
    }
  }
  const { quien, nuevoNombre, nuevoCelular, ...previa } = x;
  const cita = { ...previa, pacienteId, fecha: d.fecha, hora: d.hora, servicioId: d.servicioId, duracion: +d.duracion || servicio(d.servicioId)?.duracion || 30, motivo: d.motivo, estado: x.estado || 'pendiente' };
  if (x.id && (x.fecha !== d.fecha || x.hora !== d.hora)) cita.avisado = null;
  const choque = (await db.citasDe(cita.fecha)).find((o) => o.id !== cita.id && o.estado !== 'cancelada' && seCruzan(o, cita));
  if (choque && !confirm(`A esa hora ya hay otra cita (${choque.hora}). ¿Guardar igual?`)) return formCita({ ...x, ...datosCita, ...(crear ? { quien: 'nuevo', nuevoNombre: crear.nombre, nuevoCelular: crear.celular } : { pacienteId }) });
  if (ts.length && !enHorario(ts, cita.hora, cita.duracion) && !confirm(`La cita de las ${cita.hora} (${cita.duracion} min) queda fuera de tu horario: ${ts.map((t) => `${t.de} a ${t.a}`).join(' y ')}. ¿Guardar igual?`)) return formCita({ ...x, ...datosCita, ...(crear ? { quien: 'nuevo', nuevoNombre: crear.nombre, nuevoCelular: crear.celular } : { pacienteId }) });
  if (crear) cita.pacienteId = (await db.guardar('pacientes', crear)).id;
  await db.guardar('citas', cita);
  pedirPersistencia();
  diaAgenda = cita.fecha;
  aviso('Cita guardada');
  location.hash === '#/agenda' ? irA() : (location.hash = '#/agenda');
}

async function accionesCita(id) {
  const x = await db.uno('citas', id);
  const p = await db.uno('pacientes', x.pacienteId);
  const abierta = ['pendiente', 'confirmada'].includes(x.estado);
  const d = await hoja(p.nombre, `
    <p class="detalle-cita">${fechaLarga(x.fecha)} · ${x.hora} · ${x.duracion} min<br>${esc(nombreServicio(x.servicioId) || x.motivo || 'Consulta')}<br><span class="estado-texto">${ESTADOS[x.estado]}${x.avisado ? ' · recordatorio enviado' : ''}</span></p>
    <div class="acciones">
      ${abierta ? '<button class="btn primario" value="atender">Atender ahora</button>' : ''}
      ${x.estado === 'pendiente' ? '<button class="btn" value="confirmada">Confirmó</button>' : ''}
      ${abierta ? '<button class="btn wa" value="whatsapp">Recordar por WhatsApp</button>' : ''}
      <button class="btn" value="ficha">Ver ficha</button>
      ${abierta ? '<button class="btn" value="cambiar">Cambiar fecha u hora</button>' : ''}
      ${abierta ? '<button class="btn" value="falta">No asistió</button><button class="btn peligro-texto" value="cancelada">Cancelar cita</button>' : ''}
      ${!abierta ? '<button class="btn" value="pendiente">Volver a pendiente</button>' : ''}
    </div>`, {
    boton: null,
    alAbrir: (f) => $$('.acciones button', f).forEach((b) => (b.onclick = (e) => { e.preventDefault(); f.cerrar(b.value); })),
  });
  if (!d) return;
  if (d === 'atender') return formAtencion(p, { cita: x });
  if (d === 'whatsapp') return recordar(x.id);
  if (d === 'ficha') return (location.hash = '#/paciente/' + p.id);
  if (d === 'cambiar') return formCita(x);
  x.estado = d;
  await db.guardar('citas', x);
  irA();
}

// ---------- lista de pacientes ----------
vistas.pacientes = async (q) => {
  const [pacientes, citas] = await Promise.all([pacientesOrdenados(), db.todos('citas')]);
  const f = hoy();
  const proxima = {};
  for (const c of citas) if (c.fecha >= f && ['pendiente', 'confirmada'].includes(c.estado) && (!proxima[c.pacienteId] || c.fecha < proxima[c.pacienteId])) proxima[c.pacienteId] = c.fecha;
  setTimeout(() => q === 'nuevo' && nuevoPaciente(), 50);
  return `
    <section class="portada corta"><div class="titular"><div><h1>Pacientes</h1><p>${pacientes.length ? `${pacientes.length} registrado${pacientes.length === 1 ? '' : 's'}` : 'Aún no hay ninguno'}</p></div><button class="btn oscuro chico" id="nuevoPac">${ic('mas')}Nuevo</button></div>
      ${pacientes.length ? `<label class="buscador">${ic('lupa')}<input id="buscar" type="search" aria-label="Buscar paciente" placeholder="Nombre, DNI o celular" autocomplete="off"></label>` : ''}</section>
    ${pacientes.length ? '' : `<div class="vacio-guia">${ic('persona')}<p>Aquí estará la ficha de cada paciente: historia, fotos, recetas y pagos.</p><button class="btn primario" id="primerPac">Registrar al primero</button></div>`}
    <div id="listaPacientes" ${pacientes.length ? '' : 'hidden'}>${pacientes.map((p) => `
      <a class="linea paciente" href="#/paciente/${p.id}" data-buscar="${esc((p.nombre + ' ' + (p.dni || '') + ' ' + (p.celular || '')).toLowerCase())}">
        ${avatar(p.nombre)}
        <div><b>${esc(p.nombre)}${p.provisional ? ' <em class="nuevo">Por registrar</em>' : ''}</b>
        <small>${p.celular ? esc(p.celular) : 'Sin celular'}${proxima[p.id] ? ' · cita ' + fechaCorta(proxima[p.id]) : ''}</small>
        <span class="mini-alertas">${alertas(p)}</span></div><span class="flecha">${ic('sig')}</span></a>`).join('')}</div><p class="vacio" id="sinPac" hidden>Ningún paciente coincide.</p>`;
};
vistas.pacientes.despues = () => {
  $('#primerPac')?.addEventListener('click', nuevoPaciente);
  if ($('#buscar')) $('#buscar').oninput = (e) => {
    const t = e.target.value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    $$('#listaPacientes .paciente').forEach((a) => (a.hidden = !a.dataset.buscar.normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(t)));
    const hay = $$('#listaPacientes .paciente:not([hidden])').length; $('#listaPacientes').hidden = !hay; $('#sinPac').hidden = !!hay;
  };
  $('#nuevoPac').onclick = nuevoPaciente;
};
async function nuevoPaciente() { const p = await formPaciente(); if (p) location.hash = '#/paciente/' + p.id; }

// ---------- ficha del paciente ----------
const PESTANAS = [['resumen', 'Resumen'], ['evaluacion', 'Evaluación'], ['atenciones', 'Atenciones'], ['recetas', 'Recetas'], ['fotos', 'Fotos'], ['cuenta', 'Pagos'], ['documentos', 'Documentos']];
vistas.paciente = async (arg) => {
  const [id, pest = 'resumen'] = arg.split('/');
  const p = await db.uno('pacientes', id);
  if (!p) return '<p class="vacio">Paciente no encontrado.</p>';
  const e = edad(p.nacimiento);
  const contenido = await PEST[pest](p);
  return `
    <section class="portada corta oscura cabeza-paciente">
      <a href="#/pacientes" class="volver">${ic('atras')}Pacientes</a>
      <div class="ident">${avatar(p.nombre, ' grande')}
        <div><h1>${esc(p.nombre)}</h1><small>${[e != null ? e + ' años' : '', p.dni ? 'DNI ' + esc(p.dni) : '', p.celular ? esc(p.celular) : ''].filter(Boolean).join(' · ')}</small></div></div>
      <div class="mini-alertas">${alertas(p)}</div>
      ${p.provisional ? `<button class="btn primario ancho" id="completar">Completar registro</button>` : ''}
    </section>
    <nav class="pestanas">${PESTANAS.map(([k, n]) => `<a href="#/paciente/${id}/${k}" class="${k === pest ? 'activa' : ''}">${n}</a>`).join('')}</nav>
    <div class="contenido-pest" data-paciente="${id}">${contenido}</div>`;
};
vistas.paciente.despues = async (arg) => {
  const [id, pest = 'resumen'] = arg.split('/');
  const p = await db.uno('pacientes', id);
  if (!p) return;
  $('#completar')?.addEventListener('click', async () => { if (await formPaciente(p)) irA(); });
  $('.pestanas .activa')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  PEST[pest].despues?.(p);
};

const PEST = {};
PEST.resumen = async (p) => {
  const [citas, paquetes, atenciones, cargos, pagos, evals] = await Promise.all(['citas', 'paquetes', 'atenciones', 'cargos', 'pagos', 'evaluaciones'].map((t) => db.dePaciente(t, p.id)));
  const f = hoy();
  const prox = citas.filter((c) => c.fecha >= f && ['pendiente', 'confirmada'].includes(c.estado)).sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora))[0];
  const ultima = atenciones.sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
  const ultEval = evals.sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
  const s = saldo(cargos, pagos);
  const a = p.antecedentes || {};
  return `
    <div class="acciones-rapidas">
      <button class="btn primario" id="atender">Nueva atención</button>
      <button class="btn" id="agendar">Agendar cita</button>
      ${p.celular ? `<a class="btn wa" href="${enlaceWhatsApp(p.celular, 'Hola ' + p.nombre.split(' ')[0] + ', le escribimos de ' + (await centro()).nombre + '.') || '#'}" target="_blank" rel="noopener">WhatsApp</a>` : ''}
    </div>
    <div class="tarjetas">
      <div class="tarjeta"><small>Próxima cita</small><b class="peq">${prox ? fechaCorta(prox.fecha) + ' ' + prox.hora : '—'}</b></div>
      <div class="tarjeta ${s > 0 ? 'naranja' : ''}"><small>${s >= 0 ? 'Debe' : 'A favor'}</small><b class="peq">${soles(Math.abs(s))}</b></div>
      <div class="tarjeta"><small>Riesgo pie</small><b class="peq">${ultEval?.riesgo != null ? RIESGOS[ultEval.riesgo].nombre : '—'}</b></div>
    </div>
    ${paquetes.filter((q) => q.estado !== 'terminado').map((q) => {
      const e = estadoPaquete(q, atenciones.filter((x) => x.paqueteId === q.id));
      return `<div class="paquete"><div><b>${esc(q.nombre)}</b><small>Sesión ${e.usadas} de ${q.sesiones}${e.siguiente ? ' · siguiente: ' + fechaCorta(e.siguiente) : ''}</small></div>
        <div class="barra"><i style="width:${(e.usadas / q.sesiones) * 100}%"></i></div></div>`;
    }).join('')}
    <section class="bloque"><header><h2>Datos</h2><button class="enlace" id="editar">Editar</button></header>
      <dl class="datos">
        ${[['Nacimiento', p.nacimiento && fechaCorta(p.nacimiento)], ['Dirección', p.direccion], ['Ocupación', p.ocupacion], ['Calzado', p.calzado], ['Actividad física', p.deporte], ['Medicación', a.medicacion], ['Otros antecedentes', a.otros], ['Nota interna', p.nota]].filter(([, v]) => v).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('') || '<dd class="vacio">Sin datos adicionales.</dd>'}
      </dl></section>
    ${ultima ? `<section class="bloque"><header><h2>Última atención</h2><a href="#/paciente/${p.id}/atenciones">Ver todas</a></header>${tarjetaAtencion(ultima)}</section>` : ''}
    <button class="btn ancho boton-ia" id="resumenIA">${ic('chispa')}Resumen del paciente con IA</button>
    <button class="btn ancho" id="imprimir">Imprimir o guardar la historia en PDF</button>`;
};
PEST.resumen.despues = (p) => {
  botonesAtencion(p);
  $('#atender').onclick = () => formAtencion(p);
  $('#agendar').onclick = () => formCita({ pacienteId: p.id, fecha: hoy() });
  $('#editar').onclick = async () => { if (await formPaciente(p)) irA(); };
  $('#imprimir').onclick = () => imprimirHistoria(p);
  $('#resumenIA').onclick = () => resumenIA(p);
};

// ----- evaluación podológica -----
const UNAS = ['Normal', 'Onicomicosis', 'Onicocriptosis', 'Onicogrifosis', 'Engrosada', 'Onicólisis', 'Hematoma'];
const PIEL = ['Normal', 'Seca / xerosis', 'Hiperqueratosis', 'Helomas', 'Fisuras', 'Maceración interdigital', 'Tiña', 'Verrugas'];
const DEFORM = ['Hallux valgus', 'Dedos en garra', 'Dedos en martillo', 'Juanete de sastre', 'Prominencias óseas', 'Pie de Charcot'];
const PULSOS = [['', '—'], ['presente', 'Presente'], ['disminuido', 'Disminuido'], ['ausente', 'Ausente']];
function ladoForm(lado, v = {}) {
  return `<fieldset class="lado"><legend>Pie ${lado === 'der' ? 'derecho' : 'izquierdo'}</legend>
    ${campo('Uñas', chips(`${lado}_unas`, UNAS, v.unas))}
    ${campo('Piel', chips(`${lado}_piel`, PIEL, v.piel))}
    ${campo('Deformidades', chips(`${lado}_deform`, DEFORM, v.deform))}
    <div class="fila2">${campo('Monofilamento 10 g', `<select name="${lado}_mono">${opciones([['', '—'], ['normal', 'Siente'], ['alterado', 'No siente']], v.mono)}</select>`)}
    ${campo('Vibración (diapasón)', `<select name="${lado}_vibra">${opciones([['', '—'], ['normal', 'Normal'], ['alterado', 'Alterada']], v.vibra)}</select>`)}</div>
    <div class="fila2">${campo('Pulso pedio', `<select name="${lado}_pedio">${opciones(PULSOS, v.pedio)}</select>`)}${campo('Pulso tibial posterior', `<select name="${lado}_tibial">${opciones(PULSOS, v.tibial)}</select>`)}</div>
    <div class="fila2">${campo('Temperatura', `<select name="${lado}_temp">${opciones([['', '—'], ['normal', 'Normal'], ['fria', 'Fría'], ['caliente', 'Caliente']], v.temp)}</select>`)}
    ${campo('Tipo de pie', `<select name="${lado}_tipo">${opciones([['', '—'], 'Normal', 'Plano', 'Cavo', 'Plano-valgo'], v.tipo)}</select>`)}</div>
  </fieldset>`;
}
PEST.evaluacion = async (p) => {
  const evals = (await db.dePaciente('evaluaciones', p.id)).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado.localeCompare(a.creado));
  return `<button class="btn primario ancho" id="nuevaEval">${ic('mas')}Nueva evaluación</button>
    ${evals.length ? `<button class="btn ancho boton-ia" id="apoyoIA">${ic('chispa')}Apoyo clínico con IA</button>` : ''}
    ${evals.map((e) => `<article class="bloque eval">
      <header><h2>${fechaCorta(e.fecha)}</h2>${e.riesgo != null ? `<span class="riesgo r${e.riesgo}">Riesgo ${RIESGOS[e.riesgo].nombre.toLowerCase()}</span>` : ''}</header>
      ${anamnesisHTML(e)}
      ${(e.marcas || []).some((m) => m.p) ? `<div class="capturas" data-capturas="${e.id}"></div>` : ''}
      ${tiene2D(e.marcas) ? dibujar(e.marcas) : ''}
      ${leyendaMarcas(e.marcas)}
      ${(e.marcas || []).some((m) => m.p) ? `<button class="btn ancho" data-ver3d="${e.id}">${ic('cubo')}Girar en 3D</button>` : ''}
      ${['der', 'izq'].map((l) => resumenLado(l, e[l])).join('')}
      ${e.pisada || e.biomecanica ? `<p><b>Pisada:</b> ${esc(e.pisada || '—')}${e.biomecanica ? '<br><b>Biomecánica:</b> ' + esc(e.biomecanica) : ''}</p>` : ''}
      ${e.riesgo != null ? `<p class="fuente">Control sugerido ${RIESGOS[e.riesgo].control} (${FUENTE_IWGDF}).</p>` : ''}
      ${e.diagnostico ? `<p><b>Impresión y plan:</b> ${esc(e.diagnostico)}</p>` : ''}
    </article>`).join('') || `<div class="vacio-guia">${ic('pie')}<p>Aún no hay evaluaciones. La primera reúne la entrevista, los hallazgos sobre el pie en 3D, la sensibilidad, los pulsos y la pisada.</p></div>`}`;
};
PEST.evaluacion.despues = async (p) => {
  $('#nuevaEval').onclick = () => formEvaluacion(p);
  $('#apoyoIA')?.addEventListener('click', () => apoyoIA(p));
  $$('[data-ver3d]').forEach((b) => (b.onclick = async () => ver3D(await db.uno('evaluaciones', b.dataset.ver3d))));
  for (const d of $$('[data-capturas]')) d.innerHTML = await capturas3D((await db.uno('evaluaciones', d.dataset.capturas)).marcas);
};
const tiene2D = (m = []) => !m?.length || m.some((x) => !x.p);
const ANAMNESIS = [['motivo', 'Motivo'], ['inicio', 'Desde cuándo'], ['agravantes', 'Cuándo molesta más'], ['previos', 'Atención previa'], ['objetivo', 'Qué espera']];
const conDolor = (x) => x.dolor !== undefined && x.dolor !== '' && x.dolor !== null;
const anamnesisHTML = (e) => ANAMNESIS.filter(([k]) => e[k]).map(([k, n]) => `<p><b>${n}:</b> ${esc(e[k])}</p>`).join('') + (conDolor(e) ? `<p><b>Dolor:</b> ${e.dolor} de 10</p>` : '');
function leyendaMarcas(m = []) {
  return m.length ? `<ol class="leyenda">${m.map((x) => `<li><i style="background:${hallazgo(x.tipo).color}"></i>${esc(hallazgo(x.tipo).nombre)}, pie ${x.pie === 'der' ? 'derecho' : 'izquierdo'}${x.zona ? ` (${esc(x.zona.toLowerCase())})` : ''}${x.nota ? ': ' + esc(x.nota) : ''}</li>`).join('')}</ol>` : '';
}
function resumenLado(l, v = {}) {
  const lista = (x) => (Array.isArray(x) ? x.join(', ') : '');
  const partes = [['Uñas', lista(v.unas)], ['Piel', lista(v.piel)], ['Deformidades', lista(v.deform)], ['Monofilamento', v.mono === 'alterado' ? 'no siente' : v.mono === 'normal' ? 'siente' : ''], ['Vibración', v.vibra], ['Pulso pedio', v.pedio], ['Pulso tibial', v.tibial], ['Temperatura', v.temp], ['Tipo', v.tipo]].filter(([, x]) => x);
  return partes.length ? `<p class="lado-res"><b>${l === 'der' ? 'Derecho' : 'Izquierdo'}:</b> ${partes.map(([k, x]) => `${k} ${esc(x)}`).join(' · ')}</p>` : '';
}

// ----- modelo 3D -----
async function capturas3D(marcas = []) {
  if (!marcas?.some((m) => m.p)) return '';
  try {
    const M = await modelo3d(), vistasUsadas = new Map();
    for (const m of marcas) if (m.p) { const v = M.mejorVista(m); vistasUsadas.set(m.pie + v, [m.pie, v]); }
    return [...vistasUsadas.values()].map(([pie, v]) => { const src = M.captura(marcas, pie, v); return src ? `<figure><img src="${src}" alt=""><figcaption>${pie === 'der' ? 'Derecho' : 'Izquierdo'}, ${M.VISTAS[v][0].toLowerCase()}</figcaption></figure>` : ''; }).join('');
  } catch { return ''; }
}
const panel3D = () => `<div class="visor">
  <div class="visor-pies"><button type="button" data-pie="izq">Izquierdo</button><button type="button" data-pie="der">Derecho</button></div>
  <canvas class="lienzo3d" aria-label="Modelo 3D del pie: arrastra para girar, toca para marcar"></canvas><p class="visor-carga">Preparando el modelo…</p>
  <div class="visor-vistas">${[['planta', 'Planta'], ['dorso', 'Dorso'], ['interna', 'Interna'], ['externa', 'Externa'], ['talon', 'Talón'], ['libre', '3/4']].map(([k, n]) => `<button type="button" data-vista="${k}">${n}</button>`).join('')}</div></div>`;
async function montar3D(raiz, op) {
  const M = await modelo3d();
  await new Promise((r) => setTimeout(r, 40)); // deja pintar «Preparando el modelo»
  const cv = $('.lienzo3d', raiz);
  if (!cv) return null;
  let v;
  try { M.construirMalla(); v = M.visor(cv, op); } catch (e) { $('.visor-carga', raiz).textContent = 'Este celular no pudo abrir el modelo 3D. Usa el dibujo 2D.'; return null; }
  $('.visor-carga', raiz).remove();
  const marcar = () => $$('[data-pie]', raiz).forEach((b) => b.classList.toggle('activo', b.dataset.pie === v.pie));
  $$('[data-pie]', raiz).forEach((b) => (b.onclick = () => { v.poner(b.dataset.pie); marcar(); }));
  $$('[data-vista]', raiz).forEach((b) => (b.onclick = () => v.ir(b.dataset.vista)));
  marcar();
  return v;
}
function ver3D(e) {
  const m = e.marcas.find((x) => x.p);
  hoja('Hallazgos en 3D', `${panel3D()}${leyendaMarcas(e.marcas)}`, { boton: null, alAbrir: async (f) => { const v = await montar3D(f, { pie: m.pie, marcas: e.marcas }); v?.ir((await modelo3d()).mejorVista(m)); } });
}
vistas.modelo = async () => `${portada('#/inicio', 'Inicio', `Explícalo en 3D`, 'oscura')}
  <p class="ayuda">Arrastra para girar, separa dos dedos para acercar y toca el pie para señalar una zona. Lo que marques aquí no se guarda; para guardarlo, usa la evaluación del paciente.</p>
  ${panel3D()}<p class="zona-tocada" id="zonaTocada">Toca una zona del pie</p><button class="btn ancho" id="limpiar3d">Quitar señales</button>`;
vistas.modelo.despues = async () => {
  const marcas = [];
  const v = await montar3D(principal, { marcas, alTocar: (t) => { marcas.push({ ...t, tipo: 'dolor' }); $('#zonaTocada').textContent = t.zona; v.pintar(); }, alTocarMarca: (i) => { $('#zonaTocada').textContent = marcas[i].zona; } });
  $('#limpiar3d').onclick = () => { marcas.length = 0; $('#zonaTocada').textContent = 'Toca una zona del pie'; v?.pintar(); };
};
const escalaDolor = (v) => `<fieldset class="dolor"><legend>Dolor hoy, de 0 a 10</legend><div>${Array.from({ length: 11 }, (_, i) => `<label><input type="radio" name="dolor" value="${i}" ${String(v) === String(i) ? 'checked' : ''}><span>${i}</span></label>`).join('')}</div></fieldset>`;

async function formEvaluacion(p) {
  const evals = (await db.dePaciente('evaluaciones', p.id)).sort((a, b) => b.fecha.localeCompare(a.fecha));
  const previa = evals[0] || {};
  const marcas = []; // el visor 3D usa esta misma lista
  const diabetico = !!p.antecedentes?.diabetes;
  const d = await hoja('Evaluación podológica', `
    ${evals.length ? '<button type="button" class="enlace" id="copiarPrevia">Copiar los datos de la evaluación anterior</button>' : ''}
    ${entrada('fecha', 'Fecha', hoy(), 'type="date" required')}
    <h3>Entrevista</h3>
    ${entrada('motivo', '¿Qué le preocupa?', '', 'placeholder="Con las palabras del paciente"')}
    <details class="plegable"><summary>Más preguntas de la entrevista</summary>
      ${entrada('inicio', '¿Desde cuándo?', '', 'placeholder="Ej.: hace 3 semanas"')}
      ${entrada('agravantes', '¿Cuándo le molesta más?', '', 'placeholder="Calzado, caminar, de noche…"')}
      ${entrada('previos', '¿Se ha tratado antes? ¿Qué cambió?')}
      ${entrada('objetivo', '¿Qué espera lograr?')}</details>
    ${escalaDolor()}
    <h3>Hallazgos en el pie</h3>
    <p class="ayuda">Elige el hallazgo y toca el lugar en el pie. Toca un número para quitarlo.</p>
    <div class="segmento"><button type="button" data-modo="3d" class="activo">Modelo 3D</button><button type="button" data-modo="2d">Dibujo plantar</button></div>
    <div class="selector-hallazgo">${HALLAZGOS.map((h, i) => `<label><input type="radio" name="_tipo" value="${h.id}" ${i === 0 ? 'checked' : ''}><span><i style="background:${h.color}"></i>${h.nombre}</span></label>`).join('')}</div>
    <div id="caja3d">${panel3D()}</div><div id="lienzoPod" hidden></div><div id="leyendaPod"></div>
    ${ladoForm('der')}${ladoForm('izq')}
    <h3>Pisada y biomecánica</h3>
    ${campo('Pisada', `<select name="pisada">${opciones([['', '—'], 'Neutra', 'Pronadora', 'Supinadora', 'Mixta'], '')}</select>`)}
    ${texto('biomecanica', 'Hallazgos biomecánicos (rodilla, cadera, marcha, dismetría)')}
    <h3>Riesgo de pie diabético</h3>
    <p class="ayuda">${diabetico ? 'Paciente con diabetes.' : 'Llénalo solo si el paciente tiene diabetes.'} Clasificación del ${FUENTE_IWGDF}. La decisión es tuya.</p>
    ${marca('lops', 'Pérdida de sensibilidad protectora (LOPS)')}
    ${marca('eap', 'Enfermedad arterial periférica (EAP)')}
    ${marca('deformidad', 'Deformidad del pie')}
    ${marca('ulceraPrevia', 'Úlcera previa')}
    ${marca('amputacion', 'Amputación previa (menor o mayor)')}
    ${marca('erct', 'Enfermedad renal crónica terminal')}
    <p id="riesgoCalc" class="riesgo-calc"></p>
    ${texto('diagnostico', 'Impresión diagnóstica y plan')}
  `, {
    alAbrir: (f) => {
      let v3;
      montar3D($('#caja3d', f), { marcas, alTocar: (t) => { marcas.push({ ...t, tipo: f.elements._tipo.value }); pintar(); }, alTocarMarca: (i) => { marcas.splice(i, 1); pintar(); } }).then((v) => (v3 = v));
      $$('[data-modo]', f).forEach((b) => (b.onclick = () => {
        $$('[data-modo]', f).forEach((o) => o.classList.toggle('activo', o === b));
        $('#caja3d', f).hidden = b.dataset.modo !== '3d'; $('#lienzoPod', f).hidden = b.dataset.modo !== '2d';
      }));
      const pintar = () => {
        v3?.pintar();
        $('#lienzoPod', f).innerHTML = dibujar(marcas, { editable: true });
        $('#leyendaPod', f).innerHTML = marcas.map((m, i) => `<div class="marca-fila"><b style="background:${hallazgo(m.tipo).color}">${i + 1}</b><div><span>${esc(hallazgo(m.tipo).nombre)}, ${esc((m.zona || 'planta').toLowerCase())}, pie ${m.pie === 'der' ? 'derecho' : 'izquierdo'}</span><input data-nota="${i}" value="${esc(m.nota || '')}" placeholder="Describe el hallazgo (opcional)" aria-label="Descripción del hallazgo ${i + 1}"></div><button type="button" class="quitar" data-quitar="${i}" aria-label="Quitar hallazgo ${i + 1}">${ic('cerrar')}</button></div>`).join('');
        $$('[data-nota]', f).forEach((c) => (c.oninput = () => (marcas[+c.dataset.nota].nota = c.value.trim())));
        $$('[data-quitar]', f).forEach((c) => (c.onclick = () => { marcas.splice(+c.dataset.quitar, 1); pintar(); }));
        const svg = $('#lienzoPod svg', f);
        svg.onclick = (ev) => {
          const m = ev.target.closest('.marca');
          if (m) { marcas.splice(+m.dataset.i, 1); return pintar(); }
          const pt = puntoDelToque(svg, ev);
          marcas.push({ ...pt, tipo: f.elements._tipo.value });
          pintar();
        };
      };
      pintar();
      const calc = () => {
        const v = leer(f);
        const r = riesgoIWGDF(v);
        $('#riesgoCalc', f).innerHTML = (diabetico || ['lops', 'eap', 'deformidad', 'ulceraPrevia', 'amputacion', 'erct'].some((k) => v[k])) ? `Riesgo <b>${r.nombre.toLowerCase()}</b> (categoría ${r.nivel}): control ${r.control}.` : '';
      };
      f.addEventListener('change', (ev) => {
        if (/_mono$/.test(ev.target.name) && ev.target.value === 'alterado') f.elements.lops.checked = true;
        if (/_(pedio|tibial)$/.test(ev.target.name) && ev.target.value === 'ausente') aviso('Pulso ausente: valora si hay enfermedad arterial periférica');
        calc();
      });
      calc();
      $('#copiarPrevia', f)?.addEventListener('click', () => {
        for (const l of ['der', 'izq']) for (const [k, v] of Object.entries(previa[l] || {})) {
          if (Array.isArray(v)) $$(`[name="${l}_${k}"]`, f).forEach((c) => (c.checked = v.includes(c.value)));
          else if (f.elements[`${l}_${k}`]) f.elements[`${l}_${k}`].value = v;
        }
        for (const k of ['lops', 'eap', 'deformidad', 'ulceraPrevia', 'amputacion', 'erct']) f.elements[k].checked = !!previa.factores?.[k];
        f.elements.pisada.value = previa.pisada || '';
        f.elements.biomecanica.value = previa.biomecanica || '';
        marcas.splice(0, marcas.length, ...structuredClone(previa.marcas || []));
        pintar(); calc();
        aviso('Datos copiados: revísalos antes de guardar');
      });
    },
  });
  if (!d) return;
  const lado = (l) => ({ unas: d[`${l}_unas`], piel: d[`${l}_piel`], deform: d[`${l}_deform`], mono: d[`${l}_mono`], vibra: d[`${l}_vibra`], pedio: d[`${l}_pedio`], tibial: d[`${l}_tibial`], temp: d[`${l}_temp`], tipo: d[`${l}_tipo`] });
  const factores = Object.fromEntries(['lops', 'eap', 'deformidad', 'ulceraPrevia', 'amputacion', 'erct'].map((k) => [k, d[k]]));
  const usaRiesgo = diabetico || Object.values(factores).some(Boolean);
  await db.guardar('evaluaciones', { pacienteId: p.id, fecha: d.fecha, motivo: d.motivo, inicio: d.inicio, agravantes: d.agravantes, previos: d.previos, objetivo: d.objetivo, dolor: d.dolor ?? '', marcas, der: lado('der'), izq: lado('izq'), pisada: d.pisada, biomecanica: d.biomecanica, factores, riesgo: usaRiesgo ? riesgoIWGDF(factores).nivel : null, diagnostico: d.diagnostico });
  aviso('Evaluación guardada');
  location.hash = `#/paciente/${p.id}/evaluacion`;
  irA();
}

// ----- atenciones -----
// Al editar se conserva lo que decía antes: es una historia clínica
const CAMPOS_AT = { fecha: 'Fecha', servicioId: 'Servicio', motivo: 'Refiere', dolor: 'Dolor', hallazgos: 'Se observa', valoracion: 'Valoración', procedimiento: 'Procedimiento', indicaciones: 'Indicaciones', proximoControl: 'Próximo control', precio: 'Precio' };
const cambios = (e) => Object.entries(e.antes).map(([k, v]) => [CAMPOS_AT[k], v === '' || v == null ? 'vacío' : k === 'servicioId' ? nombreServicio(v) || 'otro servicio' : k === 'precio' ? soles(v) : /^(fecha|proximoControl)$/.test(k) ? fechaCorta(v) : String(v)]);
function tarjetaAtencion(a) {
  return `<article class="atencion">
    <header><b>${fechaCorta(a.fecha)}</b><span>${esc(nombreServicio(a.servicioId) || 'Atención')}${a.sesion ? ` · sesión ${a.sesion}` : ''}</span></header>
    ${a.motivo ? `<p><b>Refiere:</b> ${esc(a.motivo)}</p>` : ''}
    ${conDolor(a) ? `<p><b>Dolor:</b> ${a.dolor} de 10</p>` : ''}
    ${a.hallazgos ? `<p><b>Se observa:</b> ${esc(a.hallazgos)}</p>` : ''}
    ${a.valoracion ? `<p><b>Valoración:</b> ${esc(a.valoracion)}</p>` : ''}
    ${a.procedimiento ? `<p><b>Procedimiento:</b> ${esc(a.procedimiento)}</p>` : ''}
    ${a.indicaciones ? `<p><b>Indicaciones:</b> ${esc(a.indicaciones)}</p>` : ''}
    ${a.proximoControl ? `<p><b>Próximo control:</b> ${fechaCorta(a.proximoControl)}</p>` : ''}
    ${(a.correcciones || []).map((c) => `<p class="correccion"><b>Corrección ${fechaCorta(c.fecha)}:</b> ${esc(c.texto)}</p>`).join('')}
    <div class="cobro-at" data-cobro-de="${a.id}"></div>
    ${(a.ediciones || []).map((e) => `<details class="ediciones"><summary>Editada el ${fechaCorta(e.fecha)}</summary>${cambios(e).map(([k, v]) => `<p><b>${k}, antes:</b> ${esc(v)}</p>`).join('')}</details>`).join('')}
    <div class="acciones-at"><button class="enlace" data-editar-at="${a.id}">${ic('firma')}Editar atención</button><button class="enlace" data-corregir="${a.id}">Añadir corrección</button></div>
  </article>`;
}
// Dice en cada atención si se cobró, y permite cobrarla
async function pintarCobros(p) {
  const [cargos, pagos] = await Promise.all([db.dePaciente('cargos', p.id), db.dePaciente('pagos', p.id)]), falta = Object.fromEntries(pendientes(cargos, pagos).map((c) => [c.id, c.falta]));
  for (const z of $$('[data-cobro-de]')) {
    const a = await db.uno('atenciones', z.dataset.cobroDe), c = costoDe(a, cargos);
    z.innerHTML = a.sesion > 1 ? '<span class="alerta gris">Sesión del paquete</span>' : c ? (falta[c.id] ? `<span class="alerta ambar">Debe ${soles(falta[c.id])}</span><button class="btn primario chico">Cobrar</button>` : `<span class="alerta agua">Pagado, ${soles(c.monto)}</span>`)
      : `<span class="alerta ${a.sinCosto ? 'gris' : 'rojo'}">${a.sinCosto ? 'Sin costo' : 'Falta anotar el cobro'}</span><button class="${a.sinCosto ? 'enlace' : 'btn primario chico'}">Registrar cobro</button>`;
    $('button', z)?.addEventListener('click', () => (c ? cobrar(p.id) : cobrarAtencion(a.id)));
  }
}
PEST.atenciones = async (p) => {
  const lista = (await db.dePaciente('atenciones', p.id)).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado.localeCompare(a.creado));
  return `<button class="btn primario ancho" id="nuevaAt">Nueva atención</button>${lista.map(tarjetaAtencion).join('') || '<p class="vacio">Sin atenciones registradas.</p>'}
    <p class="ayuda">Las atenciones no se borran. Si algo quedó mal, tócala en «Editar atención»: se guarda también lo que decía antes.</p>`;
};
PEST.atenciones.despues = (p) => {
  $('#nuevaAt').onclick = () => formAtencion(p);
  botonesAtencion(p);
};
function botonesAtencion(p) {
  pintarCobros(p);
  $$('[data-editar-at]').forEach((b) => (b.onclick = () => editarAtencion(b.dataset.editarAt)));
  $$('[data-corregir]').forEach((b) => (b.onclick = async () => {
    const d = await hoja('Corrección', texto('texto', 'Qué se corrige y por qué', '', 'required'));
    if (!d) return;
    const a = await db.uno('atenciones', b.dataset.corregir);
    (a.correcciones ||= []).push({ fecha: hoy(), texto: d.texto });
    await db.guardar('atenciones', a);
    irA();
  }));
}

// Bloque de cobro, igual al atender que al cobrar una atención ya guardada
const bloqueCobro = (precio = '', como = 'todo') => `<div id="bloquePrecio">${entrada('precio', 'Precio (S/)', precio, 'inputmode="decimal" autocomplete="off"')}</div>
    <div class="segmento dos">${[['todo', 'Pagó todo'], ['parte', 'Una parte'], ['no', 'Aún no paga']].map(([k, n]) => `<label><input type="radio" name="cobro" value="${k}" ${k === como ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div>
    <div class="fila2"><div id="montoPago" hidden>${entrada('pago', 'Cuánto pagó (S/)', '', 'inputmode="decimal" required')}</div><div id="medioPago">${campo('Medio', `<select name="medio">${opciones(MEDIOS)}</select>`)}</div></div>
    <p class="recordatorio" id="notaCobro" role="status"></p>`;
const enCaja = (pago, fecha) => `En Caja: ${soles(pago)}${fecha < hoy() ? `, el ${fechaCorta(fecha)}` : ''}`;
const pagoDe = (d) => (d.cobro === 'todo' ? cent(d.precio) : d.cobro === 'parte' ? cent(d.pago) : 0);
function montarCobro(f) {
  // En una sesión de paquete el costo ya está anotado: no hay un «todo» que cobrar
  const [todo, , no] = $$('[name=cobro]', f);
  const cobro = () => {
    const enPaq = !!f.elements.paqueteId?.value, precio = enPaq ? 0 : cent(f.elements.precio.value);
    if (enPaq !== todo.disabled) { todo.disabled = enPaq; todo.parentElement.hidden = enPaq; (enPaq ? no : todo).checked = true; }
    const como = f.elements.cobro.value, pago = como === 'todo' ? precio : como === 'parte' ? cent(f.elements.pago.value) : 0, falta = !enPaq && !precio;
    $('#bloquePrecio', f).hidden = enPaq; $('#montoPago', f).hidden = como !== 'parte'; $('#medioPago', f).hidden = como === 'no';
    const entra = pago ? `Entra en Caja: ${soles(pago)}, ${f.elements.medio.value}.` : 'No entra nada en Caja.', nota = $('#notaCobro', f);
    nota.classList.toggle('falta-precio', falta);
    nota.textContent = enPaq ? `${entra} El costo del paquete ya está en Pagos.` : falta ? 'Falta el precio. Sin él no se anota el cobro.' : `${entra}${precio > pago ? ` Quedará debiendo ${soles(precio - pago)}.` : ''}`;
  };
  f.addEventListener('input', cobro); f.addEventListener('change', () => setTimeout(cobro));
  return cobro;
}
// Devuelve true si se guardó algo: el costo y lo pagado quedan unidos a la atención
async function guardarCobro(a, d, concepto) {
  const base = { pacienteId: a.pacienteId, fecha: d.fecha, concepto, atencionId: a.id }, pago = pagoDe(d);
  if (cent(d.precio) && !d.paqueteId && !(await esRepetido('cargos', { ...base, monto: cent(d.precio) }))) await db.guardar('cargos', { ...base, monto: cent(d.precio) });
  base.fecha = hastaHoy(d.fecha);
  if (!pago || await esRepetido('pagos', { ...base, monto: pago })) return 0;
  await db.guardar('pagos', { ...base, monto: pago, medio: d.medio });
  return pago;
}
const pagadoEn = async (a) => (await db.dePaciente('pagos', a.pacienteId)).filter((x) => !x.ventaId && (x.atencionId === a.id || (!x.atencionId && x.fecha === a.fecha))).reduce((t, x) => t + x.monto, 0);
async function editarAtencion(id) {
  const a = await db.uno('atenciones', id), p = await db.uno('pacientes', a.pacienteId);
  const [cargos, pagos, atenciones] = await Promise.all(['cargos', 'pagos', 'atenciones'].map((t) => db.dePaciente(t, p.id)));
  // Lo anotado antes de la versión 15 no está unido a la atención: solo se toma si ese día hubo una sola
  const sola = atenciones.filter((x) => x.fecha === a.fecha).length === 1, c = a.paqueteId ? cargos.find((x) => x.atencionId === a.id) : cargos.find((x) => x.atencionId === a.id) || (sola ? costoDe(a, cargos) : undefined);
  const suyos = pagos.filter((x) => !x.ventaId && (x.atencionId === a.id || (sola && !x.atencionId && c && x.fecha === a.fecha && x.concepto === c.concepto)));
  const pagado = suyos.reduce((t, x) => t + x.monto, 0), ambiguo = !a.paqueteId && !c && costoDe(a, cargos), cobrarAqui = !a.paqueteId && !c && !ambiguo, ya = cobrarAqui ? await pagadoEn(a) : 0;
  const d = await hoja('Editar atención', `<p class="paciente-fijo">${esc(p.nombre)}</p>
    ${entrada('fecha', 'Fecha', a.fecha, 'type="date" required')}
    ${a.paqueteId ? `<p class="detalle-cita">${esc(nombreServicio(a.servicioId) || 'Paquete')}, sesión ${a.sesion}</p>` : campo('Servicio', `<select name="servicioId">${opcionesServicio(a.servicioId, false)}${a.servicioId && !servicio(a.servicioId) ? `<option value="${esc(a.servicioId)}" selected>Servicio que ya no usas</option>` : ''}</select>`)}
    ${texto('motivo', 'Qué refiere el paciente', a.motivo || '')}
    ${escalaDolor(a.dolor)}
    ${texto('hallazgos', 'Qué observas', a.hallazgos || '')}
    ${texto('valoracion', 'Tu valoración', a.valoracion || '')}
    ${texto('procedimiento', 'Procedimiento realizado', a.procedimiento || '')}
    ${texto('indicaciones', 'Indicaciones al paciente', a.indicaciones || '')}
    ${entrada('proximoControl', 'Próximo control', a.proximoControl || '', 'type="date"')}
    <h3>Cobro</h3>
    ${cobrarAqui ? `${ya ? `<p class="banda">Ya hay ${soles(ya)} pagados ese día. Deja «Aún no paga» si no pagó nada más.</p>` : ''}${bloqueCobro('', ya ? 'no' : 'todo')}`
      : a.paqueteId || ambiguo ? '<p class="ayuda">El costo y los pagos se corrigen en la pestaña Pagos del paciente.</p>'
      : `${entrada('precio', 'Precio (S/)', aSoles(c.monto), 'inputmode="decimal" autocomplete="off"')}<p class="recordatorio" id="notaEdicion" role="status"></p><p class="ayuda">Para corregir lo que pagó, entra en la pestaña Pagos.</p>`}`, {
    alAbrir: (f) => {
      if (cobrarAqui) montarCobro(f)();
      const nota = $('#notaEdicion', f);
      if (nota) { const ver = () => { const n = cent(f.elements.precio.value) - pagado; nota.textContent = `Pagado: ${soles(pagado)}.${n > 0 ? ` Queda por pagar ${soles(n)}.` : n < 0 ? ` Pagó ${soles(-n)} de más.` : ''}`; }; f.addEventListener('input', ver); ver(); }
      alValidar(f, () => {
        const e = f.elements.precio; if (!e || cent(e.value)) return;
        if (c) { e.focus(); return 'Escribe el precio. Para quitar el cobro, bórralo en Pagos'; }
        if (e.value.trim() || f.elements.cobro.value === 'parte') { e.focus(); return 'Escribe el precio, por ejemplo 80'; }
      });
    },
  });
  if (!d) return;
  const nuevo = { ...a }, antes = {};
  for (const k of Object.keys(CAMPOS_AT)) if (k !== 'precio' && k in d && String(d[k] ?? '') !== String(a[k] ?? '')) { antes[k] = a[k] ?? ''; nuevo[k] = d[k]; }
  const precio = c && 'precio' in d ? cent(d.precio) : 0;
  if (precio && precio !== c.monto) antes.precio = c.monto;
  if (Object.keys(antes).length) nuevo.ediciones = [...(a.ediciones || []), { fecha: hoy(), antes }];
  if (cobrarAqui && cent(d.precio)) nuevo.sinCosto = false;
  await db.guardar('atenciones', nuevo);
  // el costo y lo que pagó ese día siguen a la atención
  const concepto = antes.servicioId !== undefined && nombreServicio(nuevo.servicioId);
  if (c) await db.guardar('cargos', { ...c, atencionId: a.id, fecha: c.fecha === a.fecha ? d.fecha : c.fecha, monto: precio || c.monto, concepto: concepto || c.concepto });
  for (const x of suyos) await db.guardar('pagos', { ...x, atencionId: a.id, fecha: x.fecha === a.fecha ? hastaHoy(d.fecha) : x.fecha, concepto: concepto && x.concepto === c?.concepto ? concepto : x.concepto });
  if (a.sesion === 1 && d.fecha !== a.fecha) { const q = await db.uno('paquetes', a.paqueteId); if (q?.inicio === a.fecha) await db.guardar('paquetes', { ...q, inicio: d.fecha }); }
  const pago = cobrarAqui && cent(d.precio) ? await guardarCobro(nuevo, d, nombreServicio(nuevo.servicioId) || 'Atención') : 0;
  aviso(pago ? `Cambios guardados. ${enCaja(pago, d.fecha)}` : 'Cambios guardados'); irA();
}
// Cobrar una atención que se guardó sin costo
async function cobrarAtencion(id) {
  const a = await db.uno('atenciones', id), p = await db.uno('pacientes', a.pacienteId), s = servicio(a.servicioId);
  const ya = await pagadoEn(a);
  const d = await hoja('Registrar cobro', `<p class="paciente-fijo">${esc(p.nombre)}</p><p class="detalle-cita">${esc(nombreServicio(a.servicioId) || 'Atención')}, ${fechaCorta(a.fecha)}</p>
    ${ya ? `<p class="banda">Ya hay ${soles(ya)} pagados ese día. Pon el precio y deja «Aún no paga» si no pagó nada más.</p>` : ''}
    ${bloqueCobro(aSoles(s?.precio), ya ? 'no' : 'todo')}
    ${entrada('fecha', 'Fecha', a.fecha, 'type="date" required')}
    <button type="button" class="enlace" id="gratis">Esta atención no tuvo costo</button>`, {
    alAbrir: (f) => {
      montarCobro(f)();
      alValidar(f, () => !cent(f.elements.precio.value) && 'Escribe el precio, por ejemplo 80');
      $('#gratis', f).onclick = async () => { a.sinCosto = true; await db.guardar('atenciones', a); f.cerrar(null); aviso('Marcada sin costo'); irA(); };
    },
  });
  if (!d) return;
  const pago = await guardarCobro(a, d, s?.nombre || 'Atención');
  aviso(pago ? enCaja(pago, d.fecha) : 'Costo anotado'); irA();
}

async function formAtencion(p, { cita } = {}) {
  if (!(p = await registrado(p))) return;
  const [paquetes, atenciones] = await Promise.all([db.dePaciente('paquetes', p.id), db.dePaciente('atenciones', p.id)]);
  const activos = paquetes.filter((q) => q.estado !== 'terminado').map((q) => ({ q, e: estadoPaquete(q, atenciones.filter((a) => a.paqueteId === q.id)) }));
  const ultima = [...atenciones].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado.localeCompare(a.creado))[0];
  const sCita = cita?.servicioId && servicio(cita.servicioId);
  const paqDeCita = sCita?.sesiones ? activos.find((x) => x.q.servicioId === sCita.id) : null;
  const d = await hoja('Nueva atención', `
    ${alertas(p) ? `<div class="mini-alertas">${alertas(p)}</div>` : ''}
    ${entrada('fecha', 'Fecha', cita && cita.fecha < hoy() ? cita.fecha : hoy(), 'type="date" required')}
    ${activos.length ? campo('¿Es sesión de un paquete?', `<select name="paqueteId"><option value="">No, servicio suelto</option>${activos.map(({ q, e }) => `<option value="${q.id}" ${paqDeCita?.q.id === q.id ? 'selected' : ''}>${esc(q.nombre)} · sesión ${e.usadas + 1} de ${q.sesiones}</option>`).join('')}</select>`) : ''}
    <div id="bloqueServicio">${campo('Servicio', `<select name="servicioId">${opcionesServicio(paqDeCita ? '' : cita?.servicioId)}</select>`)}
      <p class="ayuda" id="notaPaquete" hidden>Es un servicio por paquete: se abrirá el paquete y esta será la sesión 1.</p>
</div>
    <div class="caja-ia"><label class="campo"><span>Dictado rápido (opcional)</span><textarea name="_dictado" rows="3" placeholder="Toca el micrófono del teclado y cuenta la atención. La IA lo ordena en los campos de abajo."></textarea></label>
      <button type="button" class="btn ancho" id="ordenarIA">${ic('chispa')}Ordenar con IA</button></div>
    <h3>Evolución</h3>
    ${ultima ? `<details class="plegable"><summary>Ver la visita anterior, ${fechaCorta(ultima.fecha)}</summary>${tarjetaAtencion(ultima).replace(/<button[\s\S]*?<\/button>/g, '')}</details>` : ''}
    ${texto('motivo', ultima ? 'Qué refiere y qué cambió desde la última visita' : 'Qué refiere el paciente', cita?.motivo || '')}
    ${escalaDolor()}
    ${texto('hallazgos', 'Qué observas hoy')}
    ${texto('valoracion', 'Tu valoración')}
    ${texto('procedimiento', 'Procedimiento realizado')}
    ${texto('indicaciones', 'Indicaciones al paciente')}
    ${entrada('proximoControl', 'Próximo control', '', 'type="date"')}
    <h3>Cobro</h3>
    ${bloqueCobro()}
  `, {
    alAbrir: (f) => {
      const ajustar = () => {
        const enPaq = f.elements.paqueteId?.value;
        $('#bloqueServicio', f).hidden = !!enPaq;
        const s = servicio(f.elements.servicioId.value);
        $('#notaPaquete', f).hidden = !s?.sesiones;
        if (s && !f.elements.precio.dataset.tocado) f.elements.precio.value = s.precio ? (s.precio / 100).toFixed(2) : '';
        if (s?.sesiones && s.intervaloDias && !f.elements.proximoControl.dataset.tocado) f.elements.proximoControl.value = sumarDias(f.elements.fecha.value, s.intervaloDias);
      };
      const cobro = montarCobro(f);
      alValidar(f, () => {
        if (f.elements.paqueteId?.value || cent(f.elements.precio.value)) return;
        const e = f.elements.precio;
        if (!e.value.trim() && f.elements.cobro.value !== 'parte' && confirm('No pusiste el precio, así que no se anotará ningún cobro. ¿Esta atención fue gratis?')) { return; }
        e.focus(); return 'Escribe el precio, por ejemplo 80';
      });
      f.elements.precio.oninput = () => (f.elements.precio.dataset.tocado = 1);
      f.elements.proximoControl.oninput = () => (f.elements.proximoControl.dataset.tocado = 1);
      f.elements.servicioId.onchange = ajustar;
      f.elements.paqueteId && (f.elements.paqueteId.onchange = ajustar);
      ajustar(); cobro();
      $('#ordenarIA', f).onclick = () => ordenarNota(f, p);
    },
  });
  if (!d) return;
  let paqueteId = d.paqueteId || null;
  let sesion = null;
  let servicioId = d.servicioId;
  const s = servicio(servicioId);
  if (paqueteId) {
    const x = activos.find((y) => y.q.id === paqueteId);
    servicioId = x.q.servicioId; sesion = x.e.usadas + 1;
    if (sesion >= x.q.sesiones) { x.q.estado = 'terminado'; await db.guardar('paquetes', x.q); }
  } else if (s?.sesiones) {
    const q = await db.guardar('paquetes', { pacienteId: p.id, servicioId: s.id, nombre: s.nombre, sesiones: s.sesiones, intervaloDias: s.intervaloDias, inicio: d.fecha, precio: cent(d.precio), estado: s.sesiones === 1 ? 'terminado' : 'activo' });
    paqueteId = q.id; sesion = 1;
  }
  const at = await db.guardar('atenciones', { pacienteId: p.id, fecha: d.fecha, servicioId, paqueteId, sesion, motivo: d.motivo, dolor: d.dolor ?? '', hallazgos: d.hallazgos, valoracion: d.valoracion, procedimiento: d.procedimiento, indicaciones: d.indicaciones, proximoControl: d.proximoControl, citaId: cita?.id, sinCosto: !d.paqueteId && !cent(d.precio) });
  const pago = await guardarCobro(at, d, s?.nombre || nombreServicio(servicioId) || 'Atención');
  if (cita) { cita.estado = 'atendida'; await db.guardar('citas', cita); }
  pedirPersistencia();
  aviso(pago ? `Atención guardada. ${enCaja(pago, d.fecha)}` : 'Atención guardada, sin cobro en Caja');
  location.hash = `#/paciente/${p.id}/atenciones`;
  irA();
}

// ----- fotos -----
const urls = [];
PEST.fotos = async (p) => {
  urls.splice(0).forEach(URL.revokeObjectURL);
  const fotos = (await db.dePaciente('fotos', p.id)).filter((f) => f.clase !== 'archivo').sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado.localeCompare(a.creado));
  const u = (f) => { const x = URL.createObjectURL(f.blob); urls.push(x); return x; };
  return `<label class="btn primario ancho">Tomar o subir foto<input type="file" accept="image/*" capture="environment" id="subirFoto" hidden></label>
    <div class="galeria">${fotos.map((f) => `<figure data-foto="${f.id}"><img src="${u(f)}" alt="" loading="lazy"><figcaption><b>${esc(f.etiqueta)}</b> ${fechaCorta(f.fecha)}${f.nota ? '<br>' + esc(f.nota) : ''}</figcaption></figure>`).join('')}</div>
    ${fotos.length ? '' : `<div class="vacio-guia">${ic('pie')}<p>Guarda fotos de antes, durante y después del tratamiento para ver la evolución.</p></div>`}`;
};
PEST.fotos.despues = (p) => {
  $('#subirFoto').onchange = async (e) => {
    const archivo = e.target.files[0];
    if (!archivo) return;
    const blob = await reducirImagen(archivo);
    const d = await hoja('Guardar foto', `<img class="previa" src="${URL.createObjectURL(blob)}" alt="">
      ${campo('Momento', `<select name="etiqueta">${opciones(['Antes', 'Durante', 'Después', 'Control'])}</select>`)}
      ${entrada('nota', 'Nota (zona, pie)', '')}`);
    if (!d) return;
    await db.guardar('fotos', { pacienteId: p.id, fecha: hoy(), etiqueta: d.etiqueta, nota: d.nota, blob });
    pedirPersistencia();
    irA();
  };
  $$('[data-foto]').forEach((fig) => (fig.onclick = async () => {
    const src = $('img', fig).src;
    const r = await hoja('Foto', `<img class="foto-grande" src="${src}" alt=""><p>${$('figcaption', fig).innerHTML}</p>`, { boton: 'Borrar esta foto', peligro: true });
    if (r && confirm('¿Borrar esta foto del celular? No se puede recuperar salvo desde una copia.')) { await db.borrar('fotos', fig.dataset.foto); irA(); }
  }));
};
// Fotos livianas: máximo 1280 px y WebP (o JPEG si el celular no lo admite). Unos 100-200 KB por foto.
async function reducirImagen(archivo, max = 1280) {
  const bmp = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const webp = await new Promise((ok) => c.toBlob(ok, 'image/webp', 0.72));
  if (webp?.type === 'image/webp') return webp;
  return new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.72));
}

// ----- cuenta del paciente -----
const aSoles = (c) => (c ? (c / 100).toFixed(2) : '');
const lineaMov = (m, detalle) => `<button class="linea mov ${m.tipo}" data-mov="${m.tipo === 'pago' ? 'pagos' : 'cargos'}/${m.id}">${detalle}<span>${soles(m.monto)}</span></button>`;
PEST.cuenta = async (p) => {
  const [cargos, pagos] = await Promise.all([db.dePaciente('cargos', p.id), db.dePaciente('pagos', p.id)]);
  const s = saldo(cargos, pagos);
  const falta = Object.fromEntries(pendientes(cargos, pagos).map((c) => [c.id, c.falta]));
  const orden = (l) => l.sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado.localeCompare(a.creado));
  const estado = (c) => (!falta[c.id] ? '<span class="alerta agua">Pagado</span>' : `<span class="alerta ambar">${falta[c.id] < c.monto ? `Falta ${soles(falta[c.id])}` : 'Por cobrar'}</span>`);
  return `<div class="saldo ${s > 0 ? 'debe' : ''}"><small>${s > 0 ? 'Debe' : s < 0 ? 'Saldo a favor' : 'Al día'}</small><b>${soles(Math.abs(s))}</b></div>
    <div class="acciones-rapidas"><button class="btn primario" id="cobrar">${s > 0 ? `Cobrar ${soles(s)}` : 'Registrar pago'}</button><button class="btn" id="cargo">Añadir costo</button><button class="btn" id="venderA">Vender producto</button></div>
    ${cargos.length + pagos.length ? '<p class="ayuda">Toca un costo o un pago para corregirlo o borrarlo.</p>' : ''}
    <section class="bloque"><h2>Costos</h2>${orden(cargos).map((c) => lineaMov({ ...c, tipo: 'cargo' }, `<div><b>${esc(c.concepto)}</b><small>${fechaCorta(c.fecha)}</small>${estado(c)}</div>`)).join('') || '<p class="vacio">Sin costos. Se añaden solos al guardar una atención con precio.</p>'}</section>
    <section class="bloque"><h2>Pagos recibidos</h2>${orden(pagos).map((x) => lineaMov({ ...x, tipo: 'pago' }, `<div><b>${esc(x.concepto)}</b><small>${fechaCorta(x.fecha)}${x.medio ? ', ' + esc(x.medio) : ''}</small></div>`)).join('') || '<p class="vacio">Sin pagos.</p>'}</section>`;
};
// Avisa antes de guardar dos veces el mismo costo o pago
async function esRepetido(tabla, x) {
  const igual = (await db.dePaciente(tabla, x.pacienteId)).find((y) => y.id !== x.id && y.fecha === x.fecha && y.monto === x.monto);
  return !!igual && !confirm(`Ya hay un ${tabla === 'pagos' ? 'pago' : 'costo'} de ${soles(x.monto)} el ${fechaCorta(x.fecha)} (${igual.concepto}). ¿Añadir otro igual?`);
}
async function formMovimiento(ruta) {
  const [tabla, id] = ruta.split('/'), esPago = tabla === 'pagos', que = esPago ? 'pago' : 'costo';
  const m = await db.uno(tabla, id);
  if (!m) return;
  const suelta = m.ventaId && !m.pacienteId, venta = m.ventaId && (!esPago || suelta); // al borrar se anula la venta entera
  const d = await hoja(esPago ? 'Pago' : 'Costo', `
    ${entrada('concepto', 'Concepto', m.concepto, 'required')}
    ${entrada('monto', 'Monto (S/)', aSoles(m.monto), 'inputmode="decimal" required')}
    ${esPago ? campo('Medio', `<select name="medio">${opciones(MEDIOS, m.medio)}</select>`) : ''}
    ${entrada('fecha', 'Fecha', m.fecha, 'type="date" required')}
    <button type="button" class="btn peligro ancho" id="borrarMov">Borrar este ${que}</button>
    <p class="ayuda">${venta ? 'Es la venta de un producto: al borrarla se quita también su pago y el producto vuelve al inventario.' : esPago ? 'Al borrarlo se descuenta de la caja y el paciente vuelve a deber ese monto.' : 'Al borrarlo baja la deuda del paciente. La atención de la historia clínica no se borra.'}</p>`, {
    alAbrir: (f) => ($('#borrarMov', f).onclick = async () => {
      if (!confirm(`¿Borrar el ${que} de ${soles(m.monto)} (${m.concepto}, ${fechaCorta(m.fecha)})? No se puede deshacer.`)) return;
      if (venta) await borrarVenta(m.ventaId); else await db.borrar(tabla, m.id);
      f.cerrar(null); aviso(`${esPago ? 'Pago' : 'Costo'} borrado`); irA();
    }),
  });
  if (!d) return;
  await db.guardar(tabla, { ...m, concepto: d.concepto, monto: cent(d.monto), fecha: esPago ? hastaHoy(d.fecha) : d.fecha, ...(esPago ? { medio: d.medio } : {}) });
  // sin paciente no puede quedar deuda: el costo y el pago van iguales
  if (suelta) for (const c of (await db.todos('cargos')).filter((x) => x.ventaId === m.ventaId)) await db.guardar('cargos', { ...c, concepto: d.concepto, monto: cent(d.monto), fecha: d.fecha });
  aviso('Corregido'); irA();
}
PEST.cuenta.despues = (p) => {
  $('#cobrar').onclick = () => cobrar(p.id);
  $('#venderA').onclick = () => vender({ pacienteId: p.id });
  $$('[data-mov]').forEach((b) => (b.onclick = () => formMovimiento(b.dataset.mov)));
  $('#cargo').onclick = async () => {
    const d = await hoja('Añadir costo', `${campo('Servicio', `<select name="servicioId">${opcionesServicio('')}</select>`)}${entrada('concepto', 'Concepto', '', 'required')}${entrada('monto', 'Monto (S/)', '', 'inputmode="decimal" required')}${entrada('fecha', 'Fecha', hoy(), 'type="date"')}`, {
      alAbrir: (f) => (f.elements.servicioId.onchange = () => { const s = servicio(f.elements.servicioId.value); if (s) { f.elements.concepto.value = s.nombre; f.elements.monto.value = aSoles(s.precio); } }),
    });
    if (!d) return;
    const x = { pacienteId: p.id, fecha: d.fecha || hoy(), monto: cent(d.monto), concepto: d.concepto };
    if (await esRepetido('cargos', x)) return;
    await db.guardar('cargos', x);
    irA();
  };
};
async function cobrar(pacienteId) {
  const pacientes = pacienteId ? [] : await pacientesOrdenados();
  const d = await hoja('Registrar pago', `
    ${pacienteId ? '' : campo('Paciente', `<select name="pacienteId" required data-nombre="Paciente">${opciones([['', '— Elegir —'], ...pacientes.map((p) => [p.id, p.nombre])])}</select>`)}
    <div id="porCobrar"></div>
    <div class="fila2">${entrada('monto', 'Monto (S/)', '', 'inputmode="decimal" required')}${campo('Medio', `<select name="medio">${opciones(MEDIOS)}</select>`)}</div>
    ${entrada('concepto', 'Concepto', 'Pago a cuenta')}${entrada('fecha', 'Fecha', hoy(), 'type="date"')}`, {
    alAbrir: (f) => {
      // trae lo que el paciente debe; el monto se puede bajar si paga una parte
      const traer = async () => {
        const id = pacienteId || f.elements.pacienteId.value;
        const [cargos, pagos] = id ? await Promise.all([db.dePaciente('cargos', id), db.dePaciente('pagos', id)]) : [[], []];
        if (id !== (pacienteId || f.elements.pacienteId.value)) return;
        const l = pendientes(cargos, pagos), total = Math.max(0, saldo(cargos, pagos));
        $('#porCobrar', f).innerHTML = !id ? '' : l.length ? `<div class="recordatorio"><b>Por cobrar: ${soles(total)}</b>${l.map((c) => `<br>${esc(c.concepto)}, ${fechaCorta(c.fecha)}: ${soles(c.falta)}`).join('')}</div>` : '<p class="recordatorio">No tiene costos pendientes. Si cobras ahora, quedará como saldo a favor.</p>';
        f.elements.monto.value = aSoles(total);
        f.elements.concepto.value = l.length === 1 ? l[0].concepto : 'Pago a cuenta';
      };
      if (!pacienteId) f.elements.pacienteId.onchange = traer;
      traer();
    },
  });
  if (!d) return;
  const x = { pacienteId: pacienteId || d.pacienteId, fecha: hastaHoy(d.fecha || hoy()), monto: cent(d.monto), medio: d.medio, concepto: d.concepto || 'Pago' };
  if (await esRepetido('pagos', x)) return;
  await db.guardar('pagos', x);
  aviso('Pago registrado');
  irA();
}

// ----- recetas -----
// La especialista escribe cada medicamento y su dosis; ni la app ni la IA los sugieren.
const VIAS = ['Tópica (sobre la piel)', 'Oral', 'Otra'];
const TIPO_RECETA = { receta: 'Receta', indicaciones: 'Indicaciones de cuidado' };
const CAMPOS_MED = [['nombre', 'Medicamento (nombre genérico)'], ['presentacion', 'Concentración y forma'], ['posologia', 'Dosis y cada cuánto'], ['duracion', 'Por cuánto tiempo']];
PEST.recetas = async (p) => {
  const l = (await db.dePaciente('recetas', p.id)).sort((a, b) => b.creado.localeCompare(a.creado));
  return `<div class="acciones-rapidas"><button class="btn primario" id="recetaRapida">${ic('chispa')}Receta rápida</button><button class="btn" id="nuevaReceta">${ic('mas')}En blanco</button></div>
    ${l.map((r) => `<article class="bloque ${r.anulada ? 'anulada' : ''}"><header><h2>${TIPO_RECETA[r.tipo]}</h2><small>${fechaCorta(r.fecha)}</small></header>
      ${r.anulada ? `<p class="correccion"><b>Anulada el ${fechaCorta(r.anulada.fecha)}.</b> ${esc(r.anulada.motivo)}</p>` : ''}
      ${(r.medicamentos || []).map((m, i) => `<p><b>${i + 1}. ${esc(m.nombre)}</b>, ${esc(m.presentacion)}<br><small>${esc([m.posologia, m.duracion].filter(Boolean).join('. '))}</small></p>`).join('')}
      ${r.indicaciones ? `<p>${esc(r.indicaciones).replace(/\n/g, '<br>')}</p>` : ''}
      <button class="btn ancho" data-enviar-receta="${r.id}">Enviar o descargar PDF</button>
      <div class="pie-doc"><button class="enlace" data-copiar-receta="${r.id}">Usar como base</button>${r.anulada ? '' : `<button class="enlace peligro-texto" data-anular="${r.id}">Anular</button>`}</div></article>`).join('') || `<div class="vacio-guia">${ic('firma')}<p>Aún no hay recetas para este paciente.</p></div>`}`;
};
PEST.recetas.despues = (p) => {
  $('#nuevaReceta').onclick = () => formReceta(p);
  $('#recetaRapida').onclick = () => recetaRapida(p);
  $$('[data-enviar-receta]').forEach((b) => (b.onclick = async () => entregarReceta(await db.uno('recetas', b.dataset.enviarReceta))));
  $$('[data-copiar-receta]').forEach((b) => (b.onclick = async () => formReceta(p, await db.uno('recetas', b.dataset.copiarReceta))));
  $$('[data-anular]').forEach((b) => (b.onclick = async () => {
    const d = await hoja('Anular', `<p>El documento se conserva y su PDF sale marcado como anulado.</p>${texto('motivo', 'Motivo', '', 'required data-nombre="Motivo"')}`, { boton: 'Anular' });
    if (!d) return;
    const r = await db.uno('recetas', b.dataset.anular);
    r.anulada = { fecha: hoy(), motivo: d.motivo };
    await db.guardar('recetas', r); irA();
  }));
};
const sinTildes = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// ----- recetas rápidas: plantillas del profesional -----
// Lo que el usuario no confirmó queda vacío (null) y la app pide completarlo antes de usarlo
const MEDS_INICIALES = () => [
  { nombre: 'Clindamicina', grupo: 'antibiotico', forma: 'cápsula', mg: 300, cada: 8 },
  { nombre: 'Cefalexina', grupo: 'antibiotico', forma: 'cápsula', mg: null, cada: 8 },
  { nombre: 'Naproxeno sódico', grupo: 'dolor', forma: 'tableta', mg: 550, cada: null, dias: null }];
const CUIDADO_3 = 'Durante 3 días no comer ají, chancho, cítricos ni pescado.';
const PLANTILLAS = () => [['encarnada', 'Uña encarnada'], ['cirugia', 'Otro procedimiento quirúrgico']].map(([id, nombre]) => ({ id, nombre, meds: MEDS_INICIALES(), indicaciones: `${CUIDADO_3}\nDurante 3 días no fumar ni beber alcohol.`, indicacionesNino: CUIDADO_3, validez: null }));
const plantillas = async () => (await db.ajuste('plantillasReceta')) || PLANTILLAS();
const faltaMed = (m) => [!m.mg && 'los mg', !m.cada && 'cada cuántas horas', m.grupo === 'dolor' && !m.dias && 'el máximo de días'].filter(Boolean);
const faltaPlantilla = (t) => t.meds.filter((m) => faltaMed(m).length && !listaNino(m)).map((m) => `${m.nombre}: ${faltaMed(m).join(', ')}`);
vistas.plantillas = async () => `${portada('#/mas', 'Más', 'Recetas rápidas')}
  <p class="ayuda">Tus recetas de siempre, listas para usar. La app solo copia lo que tú escribes aquí y en los niños lo multiplica por el peso. Un médico debería aprobarlas antes de usarlas.</p>
  <button class="btn primario ancho" id="nuevaPlantilla">${ic('mas')}Añadir receta rápida</button>
  <div class="lista">${(await plantillas()).map((t) => `<button class="linea" data-plantilla="${esc(t.id)}"><div><b>${esc(t.nombre)}</b><small>${esc(t.meds.map((m) => m.nombre).join(', ') || 'Solo indicaciones')}</small>${faltaPlantilla(t).map((x) => `<small class="falta">Falta en ${esc(x)}</small>`).join('')}</div></button>`).join('')}</div>`;
vistas.plantillas.despues = async () => {
  const l = await plantillas();
  $('#nuevaPlantilla').onclick = async () => { if (await formPlantilla({ meds: [], indicaciones: '', indicacionesNino: '' })) irA(); };
  $$('[data-plantilla]').forEach((b) => (b.onclick = async () => { if (await formPlantilla(l.find((t) => t.id === b.dataset.plantilla))) irA(); }));
};
async function formPlantilla(t) {
  let meds = structuredClone(t.meds);
  const NUM = ['mg', 'cada', 'dias', 'mgkg', 'cadaNino', 'mg5ml', 'maxDia'];
  const num = (i, k, n, m) => entrada(`t${i}_${k}`, n, m[k] ?? '', 'inputmode="decimal" autocomplete="off"');
  const pinta = () => meds.map((m, i) => `<fieldset class="lado med"><legend>Medicamento ${i + 1}</legend>
    ${entrada(`t${i}_nombre`, 'Nombre genérico', m.nombre, 'required autocomplete="off"')}
    <div class="fila2">${campo('Para', `<select name="t${i}_grupo">${opciones([['antibiotico', 'Infección (se elige uno)'], ['dolor', 'Dolor']], m.grupo)}</select>`)}${campo('Forma', `<select name="t${i}_forma">${opciones([['cápsula', 'Cápsula'], ['tableta', 'Tableta']], m.forma)}</select>`)}</div>
    <h3>Adulto</h3><div class="fila2">${num(i, 'mg', 'mg de cada una', m)}${num(i, 'cada', 'Cada cuántas horas', m)}</div>
    <div data-dias="${i}" ${m.grupo === 'dolor' ? '' : 'hidden'}>${num(i, 'dias', 'Máximo de días', m)}</div>
    <details class="plegable" ${m.mgkg ? 'open' : ''}><summary>Dosis para niños, por peso</summary>
      <div class="fila2">${num(i, 'mgkg', 'mg por kilo al día', m)}${num(i, 'cadaNino', 'Cada cuántas horas', m)}</div>
      <div class="fila2">${num(i, 'maxDia', 'Máximo mg al día', m)}${num(i, 'mg5ml', 'Jarabe: mg en 5 ml', m)}</div></details>
    <button type="button" class="enlace peligro-texto" data-quitar-t="${i}">Quitar</button></fieldset>`).join('');
  const d = await hoja(t.id ? 'Receta rápida' : 'Nueva receta rápida', `${entrada('nombre', 'Nombre', t.nombre, 'required placeholder="Ej.: Uña encarnada"')}
    <div id="medsT"></div><button type="button" class="enlace" id="otroT">${ic('mas')}Añadir medicamento</button>
    ${texto('indicaciones', 'Indicaciones para adultos', t.indicaciones, 'rows="4"')}${texto('indicacionesNino', 'Indicaciones para niños', t.indicacionesNino, 'rows="4"')}
    ${entrada('validez', 'La receta vale por cuántos días (opcional)', t.validez ?? '', 'inputmode="decimal"')}
    ${t.id ? '<button type="button" class="enlace peligro-texto" id="borrarT">Borrar esta receta rápida</button>' : ''}`, {
    alAbrir: (f) => {
      const v = (i, k) => f.elements[`t${i}_${k}`].value.trim();
      const tomar = () => { meds = meds.map((_, i) => ({ nombre: v(i, 'nombre'), grupo: v(i, 'grupo'), forma: v(i, 'forma'), ...Object.fromEntries(NUM.map((k) => [k, cent(v(i, k)) / 100 || null])) })); };
      const ver = () => {
        $('#medsT', f).innerHTML = pinta();
        $$('[data-quitar-t]', f).forEach((b) => (b.onclick = () => { tomar(); meds.splice(+b.dataset.quitarT, 1); ver(); }));
        meds.forEach((_, i) => (f.elements[`t${i}_grupo`].onchange = (e) => ($(`[data-dias="${i}"]`, f).hidden = e.target.value !== 'dolor')));
      };
      ver();
      $('#otroT', f).onclick = () => { tomar(); meds.push({ grupo: 'antibiotico', forma: 'tableta' }); ver(); };
      $('#borrarT', f)?.addEventListener('click', async () => { if (!confirm(`¿Borrar «${t.nombre}»? Las recetas ya hechas no cambian.`)) return; await db.ajuste('plantillasReceta', (await plantillas()).filter((x) => x.id !== t.id)); f.cerrar(null); irA(); });
      f.addEventListener('submit', (e) => {
        const parar = (x) => { e.preventDefault(); e.stopImmediatePropagation(); aviso(x); };
        if ($$('[inputmode=decimal]', f).some((c) => c.value.trim() && !(leerMonto(c.value) > 0))) return parar('Escribe solo números, por ejemplo 8 o 12.5');
        tomar();
        for (const m of meds) {
          if ([m.cada, m.cadaNino].some((h) => h && ![4, 6, 8, 12, 24].includes(h))) return parar(`${m.nombre}: usa 4, 6, 8, 12 o 24 horas`);
          if (excedeNaproxeno(m)) return parar(`${m.nombre}: son ${m.mg * 24 / m.cada} mg al día y el máximo de la ficha es 1100`);
          if ([m.mgkg, m.cadaNino, m.mg5ml, m.maxDia].some(Boolean) && !listaNino(m)) return parar(`${m.nombre}: en niños completa mg por kilo, horas y máximo al día`);
        }
      }, { capture: true });
    },
  });
  if (!d) return;
  const l = await plantillas(), x = { id: t.id || 'p' + Date.now(), nombre: d.nombre, meds, indicaciones: d.indicaciones, indicacionesNino: d.indicacionesNino, validez: Math.round(cent(d.validez) / 100) || null };
  // el mismo medicamento en otra plantilla: completa solo lo que allí está vacío
  let otras = 0;
  const llena = (y) => ({ ...y, meds: y.meds.map((m) => {
    const o = meds.find((z) => sinTildes(z.nombre) === sinTildes(m.nombre) && z.forma === m.forma && z.grupo === m.grupo), n = { ...m };
    if (!o) return m;
    const pon = (ks) => { if (ks.some((k) => o[k] && !m[k])) { for (const k of ks) n[k] ||= o[k]; otras++; } };
    if (faltaMed(m).length) pon(['mg', 'cada', 'dias']);
    if (!m.mgkg) pon(['mgkg', 'cadaNino', 'maxDia', 'mg5ml']);
    return excedeNaproxeno(n) ? m : n;
  }) });
  await db.ajuste('plantillasReceta', t.id ? l.map((y) => (y.id === t.id ? x : llena(y))) : [...l.map(llena), x]);
  aviso(otras ? 'Guardada. También completé tus otras recetas rápidas' : 'Guardada'); return x;
}
async function recetaRapida(p) {
  if (!(p = await registrado(p))) return;
  const l = await plantillas(), a = p.antecedentes || {}, anios = edad(p.nacimiento), chico = anios != null && anios < 18;
  if (!l.length) { location.hash = '#/plantillas'; return; }
  const radio = (n, v, t, si, mal) => `<label><input type="radio" name="${n}" value="${esc(v)}" ${si ? 'checked' : ''} ${mal ? 'disabled' : ''}><span>${t}</span></label>`;
  let base;
  const d = await hoja('Receta rápida', `<p class="paciente-fijo">${esc(p.nombre)}</p>
    ${campo('Para qué', `<select name="plantilla">${opciones(l.map((t) => [t.id, t.nombre]))}</select>`)}
    <div class="segmento dos">${radio('quien', 'adulto', 'Adulto', anios != null && !chico)}${radio('quien', 'nino', 'Niño', chico)}</div>
    <p class="ayuda">${anios != null ? `Tiene ${anios} años.` : 'No tiene fecha de nacimiento en su ficha: elige tú.'}</p>
    <p class="${a.alergias ? 'banda' : 'recordatorio'}">${a.alergias ? `<b>Alergias o medicamentos que le hacen daño:</b> ${esc(a.alergias)}` : 'Sin alergias anotadas. Pregúntale antes de recetar.'}</p>
    <div id="pesoR" hidden>${entrada('peso', 'Peso de hoy (kg)', '', 'inputmode="decimal" required autocomplete="off"')}</div>
    <div id="antibR"></div>
    <div id="diasR"><p class="ayuda">Duración del antibiótico</p><div class="segmento dos">${radio('dias', '5', '5 días', false)}${radio('dias', '7', '7 días', false)}</div></div>
    <div id="dolorR"></div>
    <div class="recordatorio" id="verR" role="status"></div>`, {
    boton: 'Revisar receta',
    alAbrir: (f) => {
      const T = () => l.find((t) => t.id === f.elements.plantilla.value), nino = () => f.elements.quien.value === 'nino', lista = (m) => (nino() ? listaNino(m) : !faltaMed(m).length);
      const falta = (m) => (nino() ? 'sin dosis para niños en la plantilla' : `falta ${faltaMed(m).join(', ')}`);
      const alerta = (m) => avisosMed(m.nombre, a).map((x) => `<small class="falta">${esc(m.nombre)}: ${esc(x)}</small>`).join('');
      const pinta = () => {
        const q = f.elements.quien.value, anti = T().meds.filter((m) => m.grupo === 'antibiotico'), dol = T().meds.filter((m) => m.grupo === 'dolor');
        $('#pesoR', f).hidden = q !== 'nino';
        $('#antibR', f).innerHTML = q && anti.length ? `<p class="ayuda">Antibiótico: uno o ninguno</p><div class="opciones-med">${anti.map((m, i) => radio('anti', i, esc(m.nombre) + (lista(m) ? '' : `<small>${falta(m)}</small>`), false, !lista(m))).join('')}${radio('anti', 'no', 'Ninguno', true)}</div>${anti.map(alerta).join('')}` : '';
        $('#dolorR', f).innerHTML = q && dol.length ? `<p class="ayuda">Para el dolor</p>${dol.map((m, i) => (lista(m) ? marca('dolor' + i, m.nombre, !avisosMed(m.nombre, a).length) : `<p class="ayuda">${esc(m.nombre)}: ${falta(m)}.</p>`) + (nino() && !lista(m) ? '' : alerta(m))).join('')}` : '';
        ver();
      };
      const armar = () => {
        const n = nino(), peso = cent(f.elements.peso.value) / 100, anti = T().meds.filter((m) => m.grupo === 'antibiotico'), dol = T().meds.filter((m) => m.grupo === 'dolor'), dias = +f.elements.dias.value || 0;
        const e = f.elements.anti?.value, sel = [...(e && e !== 'no' ? [anti[+e]] : []), ...dol.filter((_, i) => f.elements['dolor' + i]?.checked)];
        return { sel, dias, peso, n, meds: n && !peso ? [] : sel.map((m) => (n ? medNino(m, peso, dias) : medAdulto(m, dias))) };
      };
      const ver = () => {
        const { sel, meds, n, peso, dias } = armar(), conAnti = sel.some((m) => m.grupo === 'antibiotico');
        $('#diasR', f).hidden = !conAnti;
        $('#verR', f).innerHTML = !f.elements.quien.value ? 'Elige adulto o niño.' : n && sel.length && !peso ? 'Escribe el peso para calcular la dosis.' : !sel.length ? 'Saldrán solo las indicaciones.' : meds.map((m, i) => `<b>${esc(m.nombre)}</b><br>${esc(m.posologia)}${m.duracion ? `, ${esc(m.duracion.toLowerCase())}` : ''}${n ? `<br><small>${sel[i].mgkg} mg por kilo al día × ${peso} kg${dosisNino(sel[i], peso).tope ? `, limitado al máximo de ${sel[i].maxDia} mg al día` : ''}</small>` : ''}`).join('<br>') + (conAnti && !dias ? '<br>Elige 5 o 7 días.' : '');
      };
      f.addEventListener('change', (e) => (['plantilla', 'quien'].includes(e.target.name) ? pinta() : ver())); f.addEventListener('input', ver);
      f.addEventListener('submit', (e) => {
        const parar = (x) => { e.preventDefault(); e.stopImmediatePropagation(); aviso(x); };
        if (!f.elements.quien.value) return parar('Elige adulto o niño');
        const r = armar();
        if (r.n && !(r.peso >= 2 && r.peso <= 150)) return parar('Escribe el peso en kilos, por ejemplo 24.5');
        if (r.sel.some((m) => m.grupo === 'antibiotico') && !r.dias) return parar('Elige 5 o 7 días');
        if (!r.n && chico && r.sel.length && !confirm(`${p.nombre} tiene ${anios} años. ¿Usar la dosis de adulto?`)) return parar('Elige «Niño» para calcular por peso');
        const mal = r.sel.flatMap((m) => avisosMed(m.nombre, a).map((x) => `${m.nombre}: ${x}`));
        if (mal.length && !confirm(`ATENCIÓN.\n${mal.join('\n')}\n¿Continuar de todos modos?`)) return parar('Revisa el medicamento');
        const t = T();
        base = { rapida: true, tipo: r.sel.length ? 'receta' : 'indicaciones', medicamentos: r.meds, indicaciones: r.n ? t.indicacionesNino : t.indicaciones, vence: t.validez ? sumarDias(hoy(), t.validez) : '', peso: r.n ? r.peso : null };
      }, { capture: true });
      pinta();
    },
  });
  if (d) await formReceta(p, base);
}
async function formReceta(p, base) {
  if (!(p = await registrado(p))) return;
  const c = await centro(), a = p.antecedentes || {};
  let meds = structuredClone(base?.medicamentos?.length ? base.medicamentos : [{}]);
  const cuidado = [a.alergias && `Alergias: ${a.alergias}`, a.medicacion && `Toma: ${a.medicacion}`, a.anticoagulantes && 'Toma anticoagulantes', a.diabetes && 'Diabetes', a.hta && 'Hipertensión', a.otros && `Otros: ${a.otros}`].filter(Boolean);
  const pintarMeds = () => meds.map((m, i) => `<fieldset class="lado med"><legend>Medicamento ${i + 1}</legend>
    ${CAMPOS_MED.slice(0, 2).map(([k, n], j) => entrada(`m${i}_${k}`, n, m[k], `required placeholder="${j ? 'Ej.: crema, tabletas, con su concentración' : 'Principio activo'}" autocomplete="off"`)).join('')}
    ${campo('Vía', `<select name="m${i}_via">${opciones(VIAS, m.via)}</select>`)}
    ${CAMPOS_MED.slice(2).map(([k, n]) => entrada(`m${i}_${k}`, n, m[k], 'required autocomplete="off"')).join('')}
    ${entrada(`m${i}_cantidad`, 'Cantidad total (opcional)', m.cantidad, 'autocomplete="off"')}
    ${meds.length > 1 ? `<button type="button" class="enlace peligro-texto" data-quitar-med="${i}">Quitar</button>` : ''}</fieldset>`).join('');
  const d = await hoja('Receta o indicaciones', `
    <div class="segmento dos"><label><input type="radio" name="tipo" value="receta" ${base?.tipo === 'indicaciones' ? '' : 'checked'}><span>Receta</span></label><label><input type="radio" name="tipo" value="indicaciones" ${base?.tipo === 'indicaciones' ? 'checked' : ''}><span>Indicaciones de cuidado</span></label></div>
    ${cuidado.length ? `<p class="banda"><b>Antes de recetar:</b> ${esc(cuidado.join('. '))}.</p>` : '<p class="recordatorio">Sin alergias ni medicación registradas. Pregúntale antes de recetar.</p>'}
    <div id="soloReceta"><p class="ayuda">En Perú solo recetan medicamentos los profesionales autorizados por ley. La farmacia puede pedir la hoja firmada y sellada.</p>
      ${c.especialista && c.colegiatura ? '' : '<p class="recordatorio">Faltan tu nombre o tu colegiatura. Complétalos en Más → Datos del centro para que salgan en la hoja.</p>'}
      <div id="meds"></div><button type="button" class="enlace" id="otroMed">${ic('mas')}Añadir otro medicamento</button>
      ${entrada('vence', 'Receta válida hasta', base?.rapida ? base.vence : '', `type="date" required min="${hoy()}"`)}</div>
    ${texto('indicaciones', 'Indicaciones', base?.indicaciones, 'rows="5" placeholder="Cuidados, curaciones, calzado, signos de alarma…" data-nombre="Indicaciones"')}
    ${entrada('control', 'Próximo control', '', 'type="date"')}`, {
    boton: 'Guardar y crear PDF',
    alAbrir: (f) => {
      const guardarMeds = () => { meds = meds.map((_, i) => Object.fromEntries([...CAMPOS_MED.map(([k]) => k), 'via', 'cantidad'].map((k) => [k, f.elements[`m${i}_${k}`].value.trim()]))); };
      const ver = () => {
        $('#meds', f).innerHTML = pintarMeds();
        $$('[data-quitar-med]', f).forEach((b) => (b.onclick = () => { guardarMeds(); meds.splice(+b.dataset.quitarMed, 1); ver(); }));
      };
      ver();
      $('#otroMed', f).onclick = () => { guardarMeds(); meds.push({}); ver(); f.elements[`m${meds.length - 1}_nombre`].focus(); };
      const tipo = () => ($('#soloReceta', f).hidden = f.elements.tipo.value !== 'receta');
      $$('[name=tipo]', f).forEach((r) => (r.onchange = tipo)); tipo();
      f.addEventListener('submit', (e) => {
        guardarMeds();
        const receta = f.elements.tipo.value === 'receta';
        const parar = (t) => { e.preventDefault(); e.stopImmediatePropagation(); aviso(t); };
        if (!receta && !f.elements.indicaciones.value.trim()) return parar('Escribe las indicaciones');
        if (receta && dosAntibioticos(meds)) return parar('Clindamicina o cefalexina, no las dos');
        const raros = noImprimibles([f.elements.indicaciones.value, ...(receta ? meds.flatMap((m) => Object.values(m)) : [])].join(' '));
        if (raros.length) return parar(`Este símbolo no se puede imprimir: ${raros.join(' ')}. Escríbelo con letras.`);
        // coincidencia directa con una alergia anotada; no reemplaza revisar la ficha
        const alergias = sinTildes(a.alergias).split(/[^a-zñ]+/).filter((x) => x.length > 4);
        const choque = receta && meds.find((m) => alergias.some((x) => sinTildes(m.nombre).includes(x.replace(/s$/, ''))));
        if (choque && !confirm(`ATENCIÓN: ${choque.nombre} coincide con una alergia anotada en su ficha (${a.alergias}). ¿Continuar de todos modos?`)) return parar('Revisa el medicamento');
      }, { capture: true });
    },
  });
  if (!d) return;
  const receta = d.tipo === 'receta';
  // se guardan también los datos con los que se emitió, para que el PDF no cambie después
  const r = await db.guardar('recetas', { pacienteId: p.id, fecha: hoy(), tipo: d.tipo, medicamentos: receta ? meds : [], vence: receta ? d.vence : '', indicaciones: d.indicaciones, control: d.control, emisor: { nombre: c.nombre, especialista: c.especialista, colegiatura: c.colegiatura, direccion: c.direccion, telefono: c.telefono }, paciente: { nombre: p.nombre, dni: p.dni, edad: edad(p.nacimiento), ...(base?.rapida && base.peso ? { peso: base.peso } : {}), alergias: a.alergias || '' } });
  aviso('Guardado'); irA();
  entregarReceta(r);
}
async function pdfReceta(r, conFirma) {
  const firma = conFirma && await firmaProf();
  const p = r.paciente, titulo = TIPO_RECETA[r.tipo];
  const limpio = (t) => { const x = String(t || ''); return noImprimibles(x).reduce((s, ch) => s.replaceAll(ch, ' '), x); }; // solo para datos del membrete y nombre
  const datos = hojaMembretada({
    centro: Object.fromEntries(Object.entries(r.emisor).map(([k, v]) => [k, limpio(v)])), logo: await cargarLogo(await logoCentro()), color: COLORES[(await marcaCentro()).color][2], sello: firma ? await cargarLogo(firma) : null, titulo, anulada: !!r.anulada,
    continuacion: `${limpio(p.nombre)}, ${fechaCorta(r.fecha)}`,
    datos: [[['Paciente', limpio(p.nombre)]], [['DNI', limpio(p.dni)], ['Edad', [p.edad != null ? `${p.edad} años` : '', p.peso ? `${p.peso} kg` : ''].filter(Boolean).join(', ')]], [['Fecha', fechaCorta(r.fecha)], ['Válida hasta', r.vence && fechaCorta(r.vence)]], [['Alergias', limpio(p.alergias)]], [['Próximo control', r.control && fechaCorta(r.control)]]],
    bloques: [
      ...r.medicamentos.map((m, i) => ({ numero: i + 1, titulo: m.nombre, lineas: [m.presentacion, `Vía: ${m.via.toLowerCase()}`, `Dosis: ${m.posologia}`, `Duración: ${m.duracion}`, m.cantidad && `Cantidad: ${m.cantidad}`] })),
      r.indicaciones && { titulo: 'Indicaciones', lineas: [r.indicaciones] },
    ].filter(Boolean),
  });
  const nombre = `${r.tipo === 'receta' ? 'Receta' : 'Indicaciones'}-${sinTildes(p.nombre).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${r.fecha}.pdf`;
  return new File([datos], nombre, { type: 'application/pdf' });
}
async function entregarReceta(r) {
  let archivo; const hayFirma = !!(await firmaProf());
  try { archivo = await pdfReceta(r, hayFirma && !r.anulada); } catch (e) { return alert('No se pudo crear el PDF: ' + e.message); }
  const p = await db.uno('pacientes', r.pacienteId), titulo = TIPO_RECETA[r.tipo];
  const msg = `Hola ${p.nombre.split(' ')[0]}, le enviamos ${r.tipo === 'receta' ? 'su receta' : 'sus indicaciones de cuidado'} de ${r.emisor.nombre}.`;
  const puede = !!navigator.canShare?.({ files: [archivo] });
  const url = enlaceWhatsApp(p.celular, msg);
  hoja(`${titulo} en PDF`, `<p>${esc(p.nombre)}${p.celular ? ', ' + esc(p.celular) : ''}</p>
    ${r.anulada ? '<p class="banda">Está anulada: el PDF sale marcado así.</p>' : ''}
    ${r.anulada ? '' : hayFirma ? marca('conFirma', 'Con mi firma y sello', true) : `<div class="sin-firma"><b>Esta hoja sale sin firma</b><p>En este celular no hay ninguna imagen de tu firma. Súbela una sola vez y saldrá en todos los documentos.</p><label class="btn oscuro ancho">${ic('firma')}Subir mi firma y sello<input type="file" accept="image/*" id="firmaAqui" hidden></label></div>`}
    <button type="button" class="btn wa ancho" id="waReceta">Enviar por WhatsApp</button>
    <p class="ayuda">${puede ? 'Elige WhatsApp, busca el chat del paciente y confirma que sea la persona correcta antes de enviar.' : 'Se descarga el PDF y se abre el chat del paciente: toca el clip y adjunta el archivo de Descargas.'}</p>
    <button type="button" class="btn ancho" id="bajarReceta">Descargar PDF</button>
    ${r.tipo === 'receta' ? '<p class="ayuda">La imagen de la firma no es una firma digital: la farmacia puede pedir la hoja firmada y sellada a mano.</p>' : ''}`, {
    boton: null,
    alAbrir: (f) => {
      const c = f.elements.conFirma;
      if (c) c.onchange = async () => {
        const b = [$('#waReceta', f), $('#bajarReceta', f)]; b.forEach((x) => (x.disabled = true)); c.disabled = true;
        try { archivo = await pdfReceta(r, c.checked); } catch (e) { alert('No se pudo crear el PDF: ' + e.message); f.cerrar(null); }
        b.forEach((x) => (x.disabled = false)); c.disabled = false;
      };
      $('#firmaAqui', f)?.addEventListener('change', async (e) => { if (await guardarFirma(e.target.files[0])) { f.cerrar(null); entregarReceta(r); } });
      $('#bajarReceta', f).onclick = () => { descargar(archivo, archivo.name); aviso('PDF en Descargas'); };
      $('#waReceta', f).onclick = async () => {
        if (puede) { try { await navigator.share({ files: [archivo], text: msg }); return; } catch (e) { if (e.name === 'AbortError') return; } }
        descargar(archivo, archivo.name);
        if (url) window.open(url, '_blank'); else aviso('PDF descargado. El paciente no tiene un celular válido');
      };
    },
  });
}

// ----- consentimientos -----
// Catálogo editable: se guarda en los ajustes, así entra en las copias
async function procedimientos() { return (await db.ajuste('procedimientos')) || structuredClone(PROCEDIMIENTOS_INICIALES); }
const CAMPOS_PROC = ['nombre', 'que', 'objetivo', 'riesgos', 'medicamentos', 'alternativas', 'pronostico', 'recomendaciones', 'nota'];
const fuentesHTML = (l = []) => (l.length ? `<h3>Fuentes consultadas por la IA</h3><ul class="fuentes">${l.map((u) => `<li><a href="${esc(u.url)}" target="_blank" rel="noopener noreferrer">${esc(u.titulo || u.url)}</a></li>`).join('')}</ul>` : '');
async function formProcedimiento(x = {}) {
  let fuentes = x.fuentes || [], conIA = false;
  const d = await hoja(x.id ? 'Editar procedimiento' : 'Añadir procedimiento', `
    <div class="caja-ia"><label class="campo"><span>Cuéntale a la IA de qué se trata</span><textarea name="_ia" rows="3" placeholder="Ej.: retiro de un quiste mucoide en el dedo gordo, con anestesia local y un punto de sutura"></textarea></label>
      <button type="button" class="btn ancho" id="redactarIA">${ic('chispa')}Buscar y redactar con IA</button>
      <p class="ayuda">Busca en internet y llena los campos de abajo. No escribas datos del paciente.</p></div>
    ${entrada('nombre', 'Nombre', x.nombre, 'required placeholder="Ej.: Retiro de quiste mucoide"')}
    ${texto('que', 'En qué consiste, en palabras sencillas', x.que)}
    ${texto('objetivo', 'Para qué se hace', x.objetivo)}
    ${texto('riesgos', 'Riesgos', x.riesgos, 'placeholder="Ej.: dolor, sangrado, infección, que vuelva a salir"')}
    ${texto('medicamentos', 'Medicamentos previstos y sus efectos adversos', x.medicamentos, 'placeholder="Anestesia, antibióticos, analgésicos… Sin dosis"')}
    ${texto('alternativas', 'Alternativas', x.alternativas)}
    ${texto('pronostico', 'Pronóstico', x.pronostico)}
    ${texto('recomendaciones', 'Recomendaciones posteriores', x.recomendaciones)}
    ${marca('cirugia', 'Es un procedimiento quirúrgico', x.cirugia)}
    ${texto('nota', 'Recordatorio para ti (no sale en el documento)', x.nota, 'rows="2"')}
    <div id="fuentesIA">${fuentesHTML(fuentes)}</div>
    <div id="revisarIA" hidden><p class="recordatorio">La IA puede equivocarse o citar una página que no dice eso. Lee cada campo, abre las fuentes y corrige lo que no corresponda a tu técnica.</p>${marca('_revisado', 'Leí el texto, abrí las fuentes y estoy de acuerdo')}</div>
    ${x.id ? '<button type="button" class="enlace peligro-texto" id="quitarProc">Quitar de la lista</button>' : ''}`, {
    alAbrir: (f) => {
      $('#quitarProc', f)?.addEventListener('click', async () => {
        if (!confirm(`¿Quitar «${x.nombre}» de la lista? Los consentimientos ya firmados no cambian.`)) return;
        await db.ajuste('procedimientos', (await procedimientos()).filter((o) => o.id !== x.id));
        f.cerrar(null); irA();
      });
      $('#redactarIA', f).onclick = async () => {
        const de = [f.elements.nombre.value.trim(), f.elements._ia.value.trim()].filter(Boolean).join(': ');
        if (de.length < 8) { f.elements._ia.focus(); return aviso('Cuéntale primero de qué se trata'); }
        if (['que', 'riesgos', 'alternativas'].some((k) => f.elements[k].value.trim()) && !confirm('La IA va a reemplazar lo que ya está escrito en los campos. ¿Continuar?')) return;
        if (!(await hayClaveIA())) return;
        const b = $('#redactarIA', f); b.disabled = true; b.textContent = 'Redactando…';
        try {
          const alias = ia.crearAlias(await pacientesOrdenados());
          const r = ia.leerJSON(await ia.preguntar([{ rol: 'user', texto: alias.ocultar(pedidoIA(de)) }], { json: true, buscar: true }));
          if (!r?.que || !r?.riesgos) throw new Error('La respuesta no trae el consentimiento completo. En Gemini, copia toda la respuesta con el botón Copiar e inténtalo de nuevo.');
          for (const k of CAMPOS_PROC) if (r[k]) f.elements[k].value = (Array.isArray(r[k]) ? r[k].join(', ') : String(r[k])).replace(/\*\*/g, '').trim();
          f.elements.cirugia.checked = r.cirugia === true || r.cirugia === 'true';
          fuentes = (Array.isArray(r.fuentes) ? r.fuentes : []).filter((u) => /^https?:\/\//i.test(u?.url)).map((u) => ({ titulo: String(u.titulo || '').slice(0, 160), url: String(u.url) })).slice(0, 10);
          conIA = true;
          $('#fuentesIA', f).innerHTML = fuentesHTML(fuentes) || '<p class="recordatorio">La IA no dio ninguna fuente. Pídele de nuevo o comprueba el contenido por tu cuenta antes de usarlo.</p>';
          $('#revisarIA', f).hidden = false; f.elements._revisado.checked = false;
          aviso('Listo: revisa cada campo'); f.elements.nombre.scrollIntoView({ block: 'center' });
        } catch (e) { alert(e.message); }
        b.disabled = false; b.innerHTML = ic('chispa') + 'Buscar y redactar con IA';
      };
      f.addEventListener('submit', (e) => {
        if (!conIA || f.elements._revisado.checked) return;
        e.preventDefault(); e.stopImmediatePropagation(); aviso('Marca que revisaste el texto y las fuentes'); $('#revisarIA', f).scrollIntoView({ block: 'center' });
      }, { capture: true });
    },
  });
  if (!d) return null;
  delete d._ia; delete d._revisado;
  const nuevo = { ...x, ...d, fuentes, ...(conIA ? { revisado: hoy() } : {}), id: x.id || db.nuevoId() };
  const lista = await procedimientos();
  const i = lista.findIndex((o) => o.id === nuevo.id);
  i < 0 ? lista.push(nuevo) : (lista[i] = nuevo);
  await db.ajuste('procedimientos', lista);
  aviso('Procedimiento guardado');
  return nuevo;
}
vistas.consentimientos = async () => {
  const lista = await procedimientos();
  return `${portada('#/mas', 'Más', `Consentimientos`)}
    <p class="ayuda">Los procedimientos que puedes elegir al hacer firmar un consentimiento. Toca uno para completarlo o redactarlo con la IA. Son borradores: ajústalos a tu técnica y, si puedes, hazlos revisar por un asesor legal.</p>
    <button class="btn primario ancho" id="nuevoProc">${ic('mas')}Añadir procedimiento</button>
    <div class="lista">${lista.map((x) => `<button class="linea" data-proc="${x.id}"><div><b>${esc(x.nombre)}</b><small>${esc(x.que || 'Falta explicar en qué consiste')}</small>${faltantes(x).length ? `<small class="falta">Falta: ${faltantes(x).join(', ')}</small>` : ''}</div>${x.cirugia ? '<span class="alerta agua">Quirúrgico</span>' : ''}</button>`).join('')}</div>`;
};
vistas.consentimientos.despues = async () => {
  const lista = await procedimientos();
  $('#nuevoProc').onclick = async () => { if (await formProcedimiento()) irA(); };
  $$('[data-proc]').forEach((b) => (b.onclick = async () => { if (await formProcedimiento(lista.find((x) => x.id === b.dataset.proc))) irA(); }));
};
const horaDe = (iso) => (iso ? new Date(iso).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }) : '');
PEST.documentos = async (p) => {
  const docs = (await db.dePaciente('consentimientos', p.id)).sort((a, b) => b.creado.localeCompare(a.creado));
  const archivos = (await db.dePaciente('fotos', p.id)).filter((f) => f.clase === 'archivo').sort((a, b) => b.creado.localeCompare(a.creado));
  const firmado = (d) => archivos.find((f) => f.consId === d.id);
  return `<button class="btn primario ancho" id="nuevoCons">${ic('firma')}Nuevo consentimiento informado</button>
    ${docs.map((d) => `<article class="bloque consentimiento"><header><h2>${esc(d.procedimiento)}</h2><small>${fechaCorta(d.fecha)}, ${horaDe(d.creado)}</small></header>
      ${d.revocado ? `<p class="correccion"><b>Retirado el ${fechaCorta(d.revocado.fecha)}.</b> ${esc(d.revocado.motivo)}</p>` : ''}
      <details class="plegable"><summary>Leer el documento</summary><div class="texto-legal">${docHTML(d.texto)}</div></details>
      ${d.enPapel ? (firmado(d) ? `<p class="recordatorio">Firmado en papel. <button class="enlace" data-abrir="${firmado(d).id}">Ver el documento firmado</button></p>` : `<p class="banda">Falta la firma y la huella en papel.</p><label class="btn ancho">${ic('clip')}Guardar foto del documento firmado<input type="file" accept="image/*,application/pdf" data-firmado="${d.id}" hidden></label>`) : ''}
      <figure class="firma">${d.firma ? `<img src="${d.firma}" alt="Firma">` : ''}<figcaption>${esc(d.firmante)}${d.dniFirmante ? ', DNI ' + esc(d.dniFirmante) : ''}${d.parentesco ? ', ' + esc(d.parentesco.toLowerCase()) : ''}</figcaption></figure>
      <div class="pie-doc"><button class="enlace" data-imprimir-doc="${d.id}">Imprimir o guardar en PDF</button>${d.revocado ? '' : `<button class="enlace peligro-texto" data-revocar="${d.id}">El paciente lo retiró</button>`}</div></article>`).join('') || `<div class="vacio-guia">${ic('firma')}<p>Aún no hay consentimientos.</p></div>`}
    <section class="bloque"><header><h2>Archivos</h2></header>
      ${archivos.map((f) => `<div class="linea"><div><b>${esc(f.nombre)}</b><small>${fechaCorta(f.fecha)}, ${mb(f.blob.size)}</small></div><button class="enlace" data-abrir="${f.id}">Abrir</button><button class="enlace peligro-texto" data-borrar="${f.id}">Borrar</button></div>`).join('') || '<p class="ayuda">Radiografías, análisis o informes en PDF o imagen.</p>'}
      <label class="btn ancho">${ic('clip')}Adjuntar archivo<input type="file" accept="application/pdf,image/*" id="subirArchivo" hidden></label></section>`;
};
PEST.documentos.despues = (p) => {
  $('#nuevoCons').onclick = () => formConsentimiento(p);
  $$('[data-imprimir-doc]').forEach((b) => (b.onclick = async () => imprimirDoc(await db.uno('consentimientos', b.dataset.imprimirDoc))));
  $$('[data-revocar]').forEach((b) => (b.onclick = async () => {
    const d = await hoja('Retiro del consentimiento', `<p>El documento firmado se conserva y queda marcado como retirado.</p>${texto('motivo', 'Qué indicó el paciente', '', 'required data-nombre="Qué indicó el paciente"')}`, { boton: 'Marcar como retirado' });
    if (!d) return;
    const c = await db.uno('consentimientos', b.dataset.revocar);
    c.revocado = { fecha: hoy(), motivo: d.motivo };
    await db.guardar('consentimientos', c); irA();
  }));
  $$('[data-firmado]').forEach((i) => (i.onchange = async () => {
    const f = i.files[0];
    if (!f) return;
    if (f.size > 10 * 1048576 && !f.type.startsWith('image/')) return aviso('El archivo pasa de 10 MB. Usa uno más liviano.');
    const blob = f.type.startsWith('image/') ? await reducirImagen(f, 1800) : f.slice(0, f.size, f.type);
    const c = await db.uno('consentimientos', i.dataset.firmado);
    await db.guardar('fotos', { pacienteId: p.id, clase: 'archivo', consId: c.id, fecha: hoy(), nombre: `Consentimiento firmado: ${c.procedimiento}`, blob });
    aviso('Documento firmado guardado'); irA();
  }));
  $('#subirArchivo').onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    if (f.size > 10 * 1048576) return aviso('El archivo pasa de 10 MB. Usa uno más liviano.');
    const blob = f.type.startsWith('image/') ? await reducirImagen(f, 1800) : f.slice(0, f.size, f.type);
    const d = await hoja('Adjuntar archivo', entrada('nombre', 'Nombre', f.name.replace(/\.\w+$/, ''), 'required'));
    if (!d) return;
    await db.guardar('fotos', { pacienteId: p.id, clase: 'archivo', fecha: hoy(), nombre: d.nombre, blob });
    aviso('Archivo guardado'); irA();
  };
  $$('[data-abrir]').forEach((b) => (b.onclick = () => {
    const w = window.open('', '_blank');
    db.uno('fotos', b.dataset.abrir).then((f) => { const u = URL.createObjectURL(f.blob); if (w) w.location = u; else descargar(f.blob, f.nombre); setTimeout(() => URL.revokeObjectURL(u), 6e5); });
  }));
  $$('[data-borrar]').forEach((b) => (b.onclick = async () => { if (confirm('¿Borrar este archivo del celular? No se puede recuperar salvo desde una copia.')) { await db.borrar('fotos', b.dataset.borrar); irA(); } }));
};
// Texto del documento a HTML: títulos en mayúsculas y etiquetas en negrita
function docHTML(t) {
  return esc(t).split('\n').map((l) => !l.trim() ? '' : /^[A-ZÁÉÍÓÚÑ ]{5,}(:|$)/.test(l) ? `<h3>${l}</h3>` : `<p>${l.replace(/^([A-ZÁÉÍÓÚÑ][^:.]{3,48}):/, '<b>$1:</b>')}</p>`).join('');
}
async function formConsentimiento(p) {
  if (!(p = await registrado(p))) return;
  const c = await centro(), anios = edad(p.nacimiento), menor = anios != null && anios < 18;
  let lista = await procedimientos(), vacio = true, firma = '', tocado = false;
  // servicios propios que no están en el catálogo
  const extra = servicios.filter((s) => !SERVICIOS_INICIALES.some((i) => i.nombre === s.nombre) && !lista.some((x) => x.nombre === s.nombre)).map((s) => ({ id: 's' + s.id, nombre: s.nombre }));
  const todosProc = () => [...lista, ...extra];
  const fichas = (sel = []) => todosProc().map((x) => `<label class="chip"><input type="checkbox" name="procs" data-grupo value="${x.id}" ${sel.includes(x.id) ? 'checked' : ''}><span>${esc(x.nombre)}</span></label>`).join('');
  const d = await hoja('Consentimiento informado', `
    <h3>Procedimiento</h3>
    <div class="chips" id="procs">${fichas()}</div>
    <button type="button" class="enlace" id="otroProc">${ic('chispa')}Añadir otro o redactarlo con IA</button>
    <div id="notasProc"></div>
    ${entrada('zona', 'Pie y dedo', '', 'placeholder="Ej.: pie derecho, hallux"')}
    ${texto('texto', 'Documento (puedes editarlo)', '', 'rows="12" data-nombre="Documento"')}
    <button type="button" class="enlace" id="rehacer" hidden>Volver a armar el texto</button>
    <p class="ayuda">Es un borrador. Explícalo de palabra y ajústalo a tu práctica antes de pedir la firma.</p>
    <h3>Firma</h3>
    <div class="segmento dos"><label><input type="radio" name="modoFirma" value="papel" checked><span>En papel, con huella</span></label><label><input type="radio" name="modoFirma" value="pantalla"><span>En la pantalla</span></label></div>
    <p class="ayuda" id="ayudaFirma"></p>
    ${menor ? '<p class="banda">El paciente es menor de edad: firma su madre, padre o tutor legal.</p>' : ''}
    <div class="fila2">${entrada('firmante', 'Nombre de quien firma', menor ? '' : p.nombre, 'required')}${entrada('dniFirmante', 'DNI', menor ? '' : p.dni, 'inputmode="numeric"')}</div>
    ${campo('Firma como', `<select name="parentesco">${opciones(menor ? ['Madre', 'Padre', 'Tutor legal'] : [['', 'El paciente'], 'Representante', 'Tutor legal'])}</select>`)}
    <div id="cajaFirma" hidden><canvas class="lienzo-firma" width="600" height="220" aria-label="Firma con el dedo aquí"></canvas>
    <button type="button" class="enlace" id="limpiarFirma">Borrar firma</button></div>`, {
    boton: 'Guardar e imprimir',
    alAbrir: (f) => {
      const elegidos = () => leer(f).procs?.map((id) => todosProc().find((x) => x.id === id)).filter(Boolean) || [];
      const armar = (forzar) => {
        const e = elegidos();
        $('#notasProc', f).innerHTML = [e.some((x) => x.cirugia) && 'Procedimiento quirúrgico: confirma que tu título, tu local y la norma vigente te permiten realizarlo.', ...e.map((x) => x.nota && `${x.nombre}: ${x.nota}`), ...e.map((x) => faltantes(x).length && `${x.nombre}: falta ${faltantes(x).join(', ')}. Complétalo en Más → Consentimientos o con la IA.`)].filter(Boolean).map((t) => `<p class="recordatorio">${esc(t)}</p>`).join('');
        if (tocado && !forzar) return void ($('#rehacer', f).hidden = false);
        tocado = false; $('#rehacer', f).hidden = true;
        f.elements.texto.value = e.length ? textoConsentimiento({ centro: c, paciente: p, edad: anios, procedimientos: e, zona: f.elements.zona.value.trim(), firmante: f.elements.firmante.value.trim(), dniFirmante: f.elements.dniFirmante.value.trim(), parentesco: f.elements.parentesco.value }) : '';
      };
      $('#procs', f).onchange = () => armar(); f.elements.zona.onchange = () => armar();
      for (const k of ['firmante', 'dniFirmante', 'parentesco']) f.elements[k].onchange = () => armar();
      const papel = () => f.elements.modoFirma.value === 'papel';
      const verFirma = () => {
        $('#cajaFirma', f).hidden = papel();
        $('#ayudaFirma', f).textContent = papel() ? 'Se imprime con espacio para firma, huella y sello. Después guarda aquí la foto del documento firmado.' : 'La norma del MINSA pide firma a mano en papel o firma digital certificada. La firma con el dedo no la reemplaza: úsala solo como respaldo.';
        $('footer .btn', f).textContent = papel() ? 'Guardar e imprimir' : 'Guardar firmado';
      };
      $$('[name=modoFirma]', f).forEach((r) => (r.onchange = verFirma)); verFirma();
      f.elements.texto.oninput = () => (tocado = true);
      $('#rehacer', f).onclick = () => armar(true);
      $('#otroProc', f).onclick = async () => {
        const n = await formProcedimiento();
        if (!n) return;
        const sel = leer(f).procs; lista = await procedimientos();
        $('#procs', f).innerHTML = fichas([...sel, n.id]); armar();
      };
      const cv = $('canvas', f), ctx = cv.getContext('2d');
      ctx.lineWidth = 3.5; ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = '#1C2836';
      let dibujando = false;
      const pos = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
      cv.onpointerdown = (e) => { dibujando = true; vacio = false; cv.setPointerCapture(e.pointerId); ctx.beginPath(); ctx.moveTo(...pos(e)); };
      cv.onpointermove = (e) => { if (dibujando) { ctx.lineTo(...pos(e)); ctx.stroke(); } };
      cv.onpointerup = () => (dibujando = false);
      $('#limpiarFirma', f).onclick = () => { ctx.clearRect(0, 0, cv.width, cv.height); vacio = true; };
      f.addEventListener('submit', (e) => {
        const falta = !elegidos().length ? ['Elige el procedimiento', $('#procs', f)] : !f.elements.texto.value.trim() ? ['Falta el texto del documento', f.elements.texto] : !papel() && vacio ? ['Falta la firma', cv] : null;
        if (falta) { e.preventDefault(); e.stopImmediatePropagation(); aviso(falta[0]); falta[1].scrollIntoView({ block: 'center' }); return; }
        firma = papel() ? '' : cv.toDataURL('image/png');
      }, { capture: true });
    },
  });
  if (!d) return;
  const nombres = d.procs.map((id) => todosProc().find((x) => x.id === id)?.nombre).filter(Boolean).join(' y ');
  const doc = await db.guardar('consentimientos', { pacienteId: p.id, fecha: hoy(), edad: anios, enPapel: d.modoFirma === 'papel', procedimiento: nombres, zona: d.zona, texto: d.texto, firmante: d.firmante, dniFirmante: d.dniFirmante, parentesco: d.parentesco, firma });
  aviso('Consentimiento guardado');
  irA();
  if (doc.enPapel) imprimirDoc(doc);
}

// ----- impresión -----
async function cabeceraImpresion() {
  const c = await centro();
  return `<header class="imp-cab"><img src="${await logoCentro()}" alt=""><div><b>${esc(c.nombre)}</b><br>${esc(c.especialista)}${c.colegiatura ? ' · ' + esc(c.colegiatura) : ''}<br>${esc(c.direccion)} · ${esc(c.telefono)}</div></header>`;
}
function imprimirHTML(html) {
  const zona = $('#impresion');
  zona.innerHTML = html;
  setTimeout(() => { window.print(); }, 300);
}
async function imprimirHistoria(p) {
  const [evals, atenciones, recetas] = await Promise.all(['evaluaciones', 'atenciones', 'recetas'].map((t) => db.dePaciente(t, p.id)));
  const a = p.antecedentes || {};
  const img = {}, firma = await firmaProf();
  for (const e of evals) img[e.id] = await capturas3D(e.marcas);
  imprimirHTML(`${await cabeceraImpresion()}
    <h1>Historia podológica</h1>
    <p><b>${esc(p.nombre)}</b> · ${[p.dni && 'DNI ' + esc(p.dni), p.nacimiento && edad(p.nacimiento) + ' años', esc(p.celular)].filter(Boolean).join(' · ')}</p>
    <p><b>Antecedentes:</b> ${[a.diabetes && 'Diabetes ' + esc(a.tipoDiabetes || ''), a.hta && 'Hipertensión', a.anticoagulantes && 'Anticoagulantes', a.circulacion && 'Problema circulatorio', a.alergias && 'Alergias: ' + esc(a.alergias), a.medicacion && 'Medicación: ' + esc(a.medicacion), a.otros && esc(a.otros)].filter(Boolean).join(' · ') || 'Ninguno registrado'}</p>
    ${evals.sort((x, y) => y.fecha.localeCompare(x.fecha)).map((e) => `<section class="imp-bloque"><h2>Evaluación ${fechaCorta(e.fecha)}${e.riesgo != null ? ' · riesgo ' + RIESGOS[e.riesgo].nombre.toLowerCase() + ' (IWGDF 2023)' : ''}</h2>
      ${anamnesisHTML(e)}<div class="imp-pod">${tiene2D(e.marcas) ? dibujar(e.marcas) : ''}<div class="capturas">${img[e.id]}</div></div>${leyendaMarcas(e.marcas)}${resumenLado('der', e.der)}${resumenLado('izq', e.izq)}
      ${e.pisada ? `<p><b>Pisada:</b> ${esc(e.pisada)}</p>` : ''}${e.biomecanica ? `<p><b>Biomecánica:</b> ${esc(e.biomecanica)}</p>` : ''}${e.diagnostico ? `<p><b>Impresión / plan:</b> ${esc(e.diagnostico)}</p>` : ''}</section>`).join('')}
    ${recetas.length ? `<h2>Recetas e indicaciones</h2>${recetas.sort((x, y) => y.creado.localeCompare(x.creado)).map((r) => `<p><b>${fechaCorta(r.fecha)}, ${TIPO_RECETA[r.tipo].toLowerCase()}${r.anulada ? ' (anulada)' : ''}:</b> ${esc([...r.medicamentos.map((m) => `${m.nombre} ${m.presentacion}, ${m.posologia}, ${m.duracion}`), r.indicaciones].filter(Boolean).join('; '))}</p>`).join('')}` : ''}
    <h2>Atenciones</h2>${atenciones.sort((x, y) => y.fecha.localeCompare(x.fecha)).map(tarjetaAtencion).join('') || '<p>Sin atenciones.</p>'}
    <div class="imp-cierre-firma">${firma ? `<img src="${firma}" alt="">` : ''}<p class="imp-firma">Firma y sello</p></div>`);
}
async function imprimirDoc(d) {
  const [c, p, firma] = await Promise.all([centro(), db.uno('pacientes', d.pacienteId), firmaProf()]);
  const celda = (k, v, ancho = 1) => `<th>${k}</th><td colspan="${ancho}">${esc(v || '')}</td>`;
  const id = `<p class="imp-id">${esc([d.procedimiento, p?.nombre, fechaCorta(d.fecha)].filter(Boolean).join(', '))}</p>`;
  const linea = (t, v = '') => `<p class="imp-dato"><span>${t}</span><i>${esc(v)}</i></p>`;
  imprimirHTML(`${await cabeceraImpresion()}<div class="imp-cons"><h1>Consentimiento informado</h1>
    <table class="imp-tabla"><tbody><tr>${celda('Procedimiento', d.procedimiento, 3)}</tr><tr>${celda('Paciente', p?.nombre)}${celda('Edad', d.edad != null ? `${d.edad} años` : '')}</tr><tr>${celda('DNI', p?.dni)}${celda('Historia clínica N.º', p?.dni)}</tr><tr>${celda('Fecha y hora', `${fechaCorta(d.fecha)}, ${horaDe(d.creado)}`, 3)}</tr></tbody></table>
    <div class="imp-texto">${docHTML(d.texto)}</div>
    <div class="imp-cierre"><div class="imp-persona"><b>${d.parentesco ? 'Representante legal' : 'Paciente'}</b><div class="imp-caja"><div class="imp-rub">${d.firma ? `<img src="${d.firma}" alt="">` : 'Firma'}</div><div class="imp-huella">Huella digital</div></div>${linea('Nombre', d.firmante)}${linea('DNI', d.dniFirmante)}${d.parentesco ? linea('Vínculo', d.parentesco) : ''}</div>
      <div class="imp-persona"><b>Profesional responsable</b><div class="imp-caja"><div class="imp-rub">${firma ? `<img src="${firma}" alt="">` : 'Firma y sello'}</div></div>${linea('Nombre', c.especialista)}${linea('Colegiatura', c.colegiatura)}</div></div>
    <section class="imp-revoca"><h3>Negativa o retiro del consentimiento</h3>${id}${d.revocado ? `<p><b>Retirado el ${fechaCorta(d.revocado.fecha)}.</b> ${esc(d.revocado.motivo)}</p>` : '<p>Después de recibir la información, decido: &nbsp; (&nbsp;&nbsp;&nbsp;) no autorizar &nbsp; (&nbsp;&nbsp;&nbsp;) retirar mi autorización. Me explicaron las consecuencias de esta decisión.</p>'}
      <div class="imp-linea2">${linea('Fecha y hora')}${linea('Firma')}${linea('DNI')}</div></section></div>`);
}

// ---------- caja ----------
let periodoCaja = 'hoy';
vistas.caja = async (q) => {
  const [pagos, gastos, cargos, pacientes, atenciones] = await Promise.all(['pagos', 'gastos', 'cargos', 'pacientes', 'atenciones'].map((t) => db.todos(t)));
  const olvidadas = sinCobro(atenciones.filter((a) => a.fecha >= sumarDias(hoy(), -30)), cargos).sort((a, b) => b.fecha.localeCompare(a.fecha));
  const avisoOlvidadas = olvidadas.length ? `<section class="bloque"><header><h2>Falta anotar el cobro</h2></header><p class="ayuda">Se guardaron sin precio, por eso no están en Caja ni en Deudas.</p>${olvidadas.map((a) => `<button class="linea" data-olvidada="${a.id}"><div><b>${esc(pacientes.find((p) => p.id === a.pacienteId)?.nombre || 'Paciente')}</b><small>${esc(nombreServicio(a.servicioId) || 'Atención')}, ${fechaCorta(a.fecha)}</small></div><span class="alerta rojo">Registrar</span></button>`).join('')}</section>` : '';
  const porId = Object.fromEntries(pacientes.map((p) => [p.id, p]));
  const f = hoy();
  const enPeriodo = (x) => (periodoCaja === 'hoy' ? x.fecha === f : x.fecha.slice(0, 7) === f.slice(0, 7));
  const ing = pagos.filter(enPeriodo), gas = gastos.filter(enPeriodo);
  const tIng = ing.reduce((s, x) => s + x.monto, 0), tGas = gas.reduce((s, x) => s + x.monto, 0);
  const porMedio = MEDIOS.map((m) => [m, ing.filter((x) => x.medio === m).reduce((s, x) => s + x.monto, 0)]).filter(([, v]) => v);
  const deudas = pacientes.map((p) => ({ p, s: saldo(cargos.filter((c) => c.pacienteId === p.id), pagos.filter((x) => x.pacienteId === p.id)) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s);
  const movs = [...ing.map((x) => ({ ...x, tipo: 'ing', nombre: x.pacienteId ? porId[x.pacienteId]?.nombre : 'Cliente sin registrar' })), ...gas.map((x) => ({ ...x, tipo: 'gas' }))].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado.localeCompare(a.creado));
  const verDeudas = q === 'deudas';
  const lineaCobro = (m) => `<button class="linea mov pago" data-mov="pagos/${m.id}"><div><b>${esc(m.pacienteId ? porId[m.pacienteId]?.nombre || 'Paciente' : 'Cliente sin registrar')}</b><small>${fechaCorta(m.fecha)} · ${m.medio || ''} · ${esc(m.concepto)}</small></div><span>+ ${soles(m.monto)}</span></button>`;
  const otrosDias = periodoCaja === 'hoy' ? pagos.filter((x) => x.fecha !== f && x.fecha >= sumarDias(f, -7)).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado.localeCompare(a.creado)) : [];
  const sinPagar = deudas.flatMap(({ p }) => pendientes(cargos.filter((c) => c.pacienteId === p.id), pagos.filter((x) => x.pacienteId === p.id)).filter(enPeriodo).map((c) => ({ ...c, p })));
  const totalDeuda = deudas.reduce((s, x) => s + x.s, 0), neto = tIng - tGas;
  const dias = Array.from({ length: 7 }, (_, i) => { const d = sumarDias(f, i - 6); return [d, pagos.filter((x) => x.fecha === d).reduce((s, x) => s + x.monto, 0)]; });
  const tope = Math.max(...dias.map(([, v]) => v), 1), grande = verDeudas ? soles(totalDeuda) : (neto < 0 ? '−' : '') + soles(Math.abs(neto));
  return `
    <section class="portada corta">
    <div class="segmento"><button data-per="hoy" class="${periodoCaja === 'hoy' && !verDeudas ? 'activo' : ''}">Hoy</button><button data-per="mes" class="${periodoCaja === 'mes' && !verDeudas ? 'activo' : ''}">Este mes</button><a href="#/caja?deudas" class="${verDeudas ? 'activo' : ''}">Deudas</a></div>
    <div class="neto"><p>${verDeudas ? 'Te deben' : periodoCaja === 'hoy' ? 'Quedó hoy en caja' : 'Quedó este mes en caja'}</p><b class="${grande.length > 9 ? 'largo' : ''}">${grande}</b>${verDeudas ? `<p>${deudas.length} paciente${deudas.length === 1 ? '' : 's'}</p>` : `<p>Entró ${soles(tIng)} y salió ${soles(tGas)}</p>`}</div>
    ${verDeudas || !dias.some(([, v]) => v) ? '' : `<div class="dias7" role="img" aria-label="Cobrado en los últimos 7 días: ${dias.map(([d, v]) => `${DIAS[aFecha(d).getDay()]} ${soles(v)}`).join(', ')}">${dias.map(([d, v]) => `<div class="${d === f ? 'hoy' : ''}"><i style="height:${Math.round((v / tope) * 82)}px"></i>${DIAS[aFecha(d).getDay()].slice(0, 3)}</div>`).join('')}</div>`}
    </section>
    ${avisoOlvidadas}
    ${verDeudas ? `<section class="bloque"><header><h2>Pacientes que deben</h2></header>
      ${deudas.map(({ p, s }) => `<a class="linea" href="#/paciente/${p.id}/cuenta"><div><b>${esc(p.nombre)}</b><small>${esc(p.celular || '')}</small></div><span class="monto-debe">${soles(s)}</span></a>`).join('') || '<p class="vacio">Nadie debe.</p>'}</section>` : `
    <div class="acciones-rapidas"><button class="btn primario" id="cobrarCaja">Cobrar</button><button class="btn" id="gasto">Gasto</button><button class="btn" id="venderCaja">Vender</button></div>
    ${porMedio.length ? `<div class="medios">${porMedio.map(([m, v]) => `<span><small>${m}</small>${soles(v)}</span>`).join('')}</div>` : ''}
    ${sinPagar.length ? `<section class="bloque"><header><h2>${periodoCaja === 'hoy' ? 'De hoy, sin cobrar' : 'Del mes, sin cobrar'}</h2></header>${sinPagar.map((c) => `<button class="linea" data-cobrar="${c.p.id}"><div><b>${esc(c.p.nombre)}</b><small>${esc(c.concepto)}, ${fechaCorta(c.fecha)}</small></div><span class="monto-debe">${soles(c.falta)}</span></button>`).join('')}<p class="ayuda">Toca a la persona para registrar su pago.</p></section>` : ''}
    <section class="bloque"><header><h2>${periodoCaja === 'hoy' ? 'Movimientos de hoy' : 'Movimientos del mes'}</h2></header>
      ${movs.map((m) => `<button class="linea mov ${m.tipo === 'ing' ? 'pago' : 'cargo'}" ${m.tipo === 'gas' ? `data-gasto="${m.id}"` : `data-mov="pagos/${m.id}"`}><div><b>${esc(m.tipo === 'ing' ? m.nombre || 'Paciente' : m.concepto)}</b><small>${fechaCorta(m.fecha)} · ${m.medio || ''} ${m.tipo === 'ing' ? '· ' + esc(m.concepto) : '· gasto'}</small></div><span>${m.tipo === 'ing' ? '+' : '−'} ${soles(m.monto)}</span></button>`).join('') || `<p class="vacio">${periodoCaja === 'hoy' ? 'Hoy no hay movimientos.' : 'Sin movimientos.'}</p>`}
    </section>
    ${otrosDias.length ? `<section class="bloque"><header><h2>Cobrado en los últimos 7 días</h2></header>${otrosDias.map(lineaCobro).join('')}<p class="ayuda">No suman en el total de hoy. Si un pago fue hoy, tócalo y cambia su fecha.</p></section>` : ''}`}`;
};
vistas.caja.despues = () => {
  $$('[data-per]').forEach((b) => (b.onclick = () => { periodoCaja = b.dataset.per; location.hash = '#/caja'; irA(); }));
  $('#cobrarCaja')?.addEventListener('click', () => cobrar());
  $('#gasto')?.addEventListener('click', () => formGasto());
  $$('[data-olvidada]').forEach((b) => (b.onclick = () => cobrarAtencion(b.dataset.olvidada)));
  $$('[data-cobrar]').forEach((b) => (b.onclick = () => cobrar(b.dataset.cobrar)));
  $('#venderCaja')?.addEventListener('click', () => vender());
  $$('[data-mov]').forEach((b) => (b.onclick = () => formMovimiento(b.dataset.mov)));
  $$('[data-gasto]').forEach((x) => (x.onclick = async () => formGasto(await db.uno('gastos', x.dataset.gasto))));
};
async function formGasto(g = {}) {
  const d = await hoja(g.id ? 'Gasto' : 'Registrar gasto', `
    ${entrada('concepto', 'Concepto', g.concepto, 'required list="tiposGasto"')}
    <datalist id="tiposGasto">${['Alquiler', 'Materiales e insumos', 'Esterilización', 'Luz y agua', 'Internet y teléfono', 'Publicidad', 'Plantillas (laboratorio)', 'Otros'].map((x) => `<option value="${x}">`).join('')}</datalist>
    <div class="fila2">${entrada('monto', 'Monto (S/)', g.monto ? (g.monto / 100).toFixed(2) : '', 'inputmode="decimal" required')}${campo('Medio', `<select name="medio">${opciones(MEDIOS, g.medio)}</select>`)}</div>
    ${entrada('fecha', 'Fecha', g.fecha || hoy(), 'type="date"')}
    ${g.id ? '<button type="button" class="enlace peligro-texto" id="borrarGasto">Borrar este gasto</button>' : ''}`, {
    alAbrir: (f) => $('#borrarGasto', f)?.addEventListener('click', async () => { if (confirm('¿Borrar este gasto?')) { await db.borrar('gastos', g.id); f.cerrar(null); irA(); } }),
  });
  if (!d || !cent(d.monto)) return;
  await db.guardar('gastos', { ...g, concepto: d.concepto, monto: cent(d.monto), medio: d.medio, fecha: d.fecha || hoy() });
  irA();
}

// ----- productos e inventario -----
async function inventario() {
  const [productos, movs] = await Promise.all([db.todos('productos'), db.todos('stock')]);
  const hay = existencias(movs), peso = { agotado: 0, poco: 1, bien: 2 };
  return productos.filter((x) => !x.oculto).map((x) => ({ ...x, hay: hay[x.id] || 0, nivel: nivelStock(hay[x.id] || 0, x.minimo) }))
    .sort((a, b) => peso[a.nivel] - peso[b.nivel] || a.nombre.localeCompare(b.nombre, 'es'));
}
const textoStock = (x) => (x.nivel === 'agotado' ? 'Agotado' : x.nivel === 'poco' ? (x.hay === 1 ? 'Queda 1' : `Quedan ${x.hay}`) : `Hay ${x.hay}`);
const fichaStock = (x) => `<span class="alerta ${{ agotado: 'rojo', poco: 'ambar', bien: 'agua' }[x.nivel]}">${textoStock(x)}</span>`;
const lineaProducto = (x) => `<a class="linea" href="#/producto?${x.id}"><div><b>${esc(x.nombre)}</b>${fichaStock(x)}</div><span class="${x.precio ? '' : 'falta'}">${x.precio ? soles(x.precio) : 'Sin precio'}</span></a>`;
// Número rojo en la pestaña Más con los productos por reponer
async function marcarStock() {
  const n = (await inventario()).filter((x) => x.nivel !== 'bien').length;
  const a = $('#botonMas');
  $('.globo', a)?.remove();
  if (n) a.insertAdjacentHTML('beforeend', `<i class="globo" aria-label="${n} productos por reponer">${n}</i>`);
}
async function avisarStock(id, listo) {
  const x = (await inventario()).find((y) => y.id === id);
  aviso(x && x.nivel !== 'bien' ? `${listo}. ${x.nombre}: ${textoStock(x).toLowerCase()}` : listo);
}
// Comprueba cantidades antes de cerrar el formulario; `revisar` devuelve el mensaje de error o nada
const alValidar = (f, revisar) => f.addEventListener('submit', (e) => { const m = revisar(); if (m) { e.preventDefault(); e.stopImmediatePropagation(); aviso(m); } }, { capture: true });
const cantidad = (etq, v = '', extra = '') => entrada('cantidad', etq, v, `inputmode="numeric" required autocomplete="off" ${extra}`);

vistas.productos = async () => {
  const l = await inventario(), bajos = l.filter((x) => x.nivel !== 'bien').length;
  return `${portada('#/mas', 'Más', `Productos`)}
    ${bajos ? `<p class="banda alerta-banda">${bajos === 1 ? 'Hay 1 producto' : `Hay ${bajos} productos`} por reponer.</p>` : ''}
    <div class="acciones-rapidas"><button class="btn primario" id="nuevoProd">${ic('mas')}Añadir producto</button>${l.length ? '<button class="btn" id="venderProd">Vender</button>' : ''}</div>
    ${l.length ? `${porTipo(l).map(([t, g]) => `<h2 class="titulo-menu">${esc(t)}</h2><div class="lista">${g.map(lineaProducto).join('')}</div>`).join('')}<p class="ayuda">Toca un producto para vender, anotar mercadería o corregir la cantidad.</p>` : `<div class="vacio-guia">${ic('caja')}<p>Añade lo que vendes o usas: cremas, plantillas, separadores. La app descuenta cada venta y te avisa cuando se acaba.</p></div>`}`;
};
vistas.productos.despues = () => {
  $('#nuevoProd').onclick = () => formProducto({});
  $('#venderProd')?.addEventListener('click', () => vender());
};
const TIPO_STOCK = { inicial: 'Cantidad inicial', compra: 'Llegó mercadería', venta: 'Venta', uso: 'Usado o perdido', ajuste: 'Conteo corregido', devolucion: 'Venta borrada' };
vistas.producto = async (id) => {
  const x = (await inventario()).find((y) => y.id === id);
  if (!x) return '<a href="#/productos" class="volver">Productos</a><p class="vacio">Producto no encontrado.</p>';
  const [movs, pacientes] = await Promise.all([db.todos('stock'), db.todos('pacientes')]);
  const nom = Object.fromEntries(pacientes.map((p) => [p.id, p.nombre]));
  const l = movs.filter((m) => m.productoId === id).sort((a, b) => b.creado.localeCompare(a.creado));
  return `${portada('#/productos', 'Productos', `${esc(x.nombre)}`)}
    <div class="saldo ${x.nivel === 'agotado' ? 'debe' : ''}"><small>En inventario</small><b>${x.hay}</b>${x.nivel === 'bien' ? '' : fichaStock(x)}</div>
    <div class="acciones-rapidas"><button class="btn primario" id="vender" ${x.hay > 0 ? '' : 'disabled'}>Vender</button><button class="btn" id="compra">Llegó mercadería</button><button class="btn" id="uso" ${x.hay > 0 ? '' : 'disabled'}>Usado o perdido</button><button class="btn" id="conteo">Corregir cantidad</button></div>
    <section class="bloque"><header><h2>Precio</h2><button class="enlace" id="editar">Editar</button></header><p><b>${x.precio ? soles(x.precio) : 'Sin precio'}</b></p><p class="ayuda">Te avisa cuando queden ${x.minimo} o menos.</p></section>
    <section class="bloque"><h2>Movimientos</h2>${l.slice(0, 60).map((m) => `<div class="linea mov ${m.cantidad > 0 ? 'pago' : 'cargo'}"><div><b>${TIPO_STOCK[m.tipo]}</b><small>${esc([fechaCorta(m.fecha), nom[m.pacienteId], m.nota].filter(Boolean).join(', '))}</small></div><span>${m.cantidad > 0 ? '+' : m.cantidad < 0 ? '−' : ''} ${Math.abs(m.cantidad)}</span></div>`).join('') || '<p class="vacio">Sin movimientos.</p>'}</section>`;
};
vistas.producto.despues = async (id) => {
  const x = (await inventario()).find((y) => y.id === id);
  if (!x) return;
  $('#vender').onclick = () => vender({ productoId: id });
  $('#editar').onclick = () => formProducto(x);
  const mover = async (tipo, n, d) => { await db.guardar('stock', { productoId: id, tipo, cantidad: n, fecha: d.fecha || hoy(), nota: d.nota || '' }); await avisarStock(id, 'Inventario actualizado'); irA(); };
  $('#compra').onclick = async () => {
    const d = await hoja('Llegó mercadería', `<p><b>${esc(x.nombre)}</b>, ${textoStock(x).toLowerCase()}</p>${cantidad('¿Cuántos llegaron?')}
      <div class="fila2">${entrada('costo', 'Pagaste en total (S/)', '', 'inputmode="decimal"')}${campo('Medio', `<select name="medio">${opciones(MEDIOS)}</select>`)}</div>
      <p class="ayuda">Si pones cuánto pagaste, se anota como gasto en la Caja. Déjalo vacío si ya lo registraste.</p>${entrada('fecha', 'Fecha', hoy(), 'type="date" required')}${entrada('nota', 'Nota (opcional)', '', 'placeholder="Proveedor, vencimiento…"')}`, { alAbrir: (f) => alValidar(f, () => !entero(f.elements.cantidad.value) && 'Escribe cuántos llegaron, con un número entero') });
    if (!d) return;
    if (cent(d.costo)) await db.guardar('gastos', { concepto: `Compra: ${x.nombre}`, monto: cent(d.costo), medio: d.medio, fecha: d.fecha });
    await mover('compra', entero(d.cantidad), d);
  };
  $('#uso').onclick = async () => {
    const d = await hoja('Usado o perdido', `<p><b>${esc(x.nombre)}</b>, ${textoStock(x).toLowerCase()}</p>${cantidad('¿Cuántos salieron?', 1)}${entrada('nota', 'Motivo', '', 'placeholder="Usado en una atención, vencido, roto…"')}<p class="ayuda">Descuenta del inventario sin cobrar nada.</p>`, {
      alAbrir: (f) => alValidar(f, () => { const n = entero(f.elements.cantidad.value); return !n ? 'Escribe un número entero' : n > x.hay && `Solo hay ${x.hay}` }),
    });
    if (d) await mover('uso', -entero(d.cantidad), d);
  };
  $('#conteo').onclick = async () => {
    const d = await hoja('Corregir cantidad', `<p>La app dice que hay <b>${x.hay}</b>. Cuenta lo que tienes de verdad.</p>${cantidad('Cantidad real', x.hay)}`, { alAbrir: (f) => alValidar(f, () => entero(f.elements.cantidad.value) == null && 'Escribe un número entero') });
    if (d && entero(d.cantidad) !== x.hay) await mover('ajuste', entero(d.cantidad) - x.hay, d);
  };
};
async function formProducto(x) {
  const otros = (await inventario()).filter((y) => y.id !== x.id);
  const d = await hoja(x.id ? 'Editar producto' : 'Nuevo producto', `
    ${entrada('nombre', 'Nombre', x.nombre, 'required placeholder="Ej.: Crema para talones 60 g"')}
    ${entrada('tipo', 'Tipo', x.id ? tipoProducto(x) : '', 'list="tiposProd" placeholder="Cremas, talcos…" autocomplete="off"')}
    <datalist id="tiposProd">${[...new Set([...otros.map(tipoProducto), ...TIPOS_PRODUCTO])].filter((t) => t !== 'Otros').sort((a, b) => a.localeCompare(b, 'es')).map((t) => `<option value="${esc(t)}">`).join('')}</datalist>
    ${entrada('precio', 'Precio de venta (S/)', aSoles(x.precio), 'inputmode="decimal"')}
    <div class="fila2">${x.id ? '' : cantidad('¿Cuántos tienes?')}${entrada('minimo', 'Avisar cuando queden', x.minimo ?? 2, 'inputmode="numeric" required')}</div>
    ${x.id ? '<button type="button" class="enlace peligro-texto" id="quitarProd">Quitar de la lista</button>' : '<p class="ayuda">Lo que solo usas y no vendes puede ir sin precio.</p>'}`, {
    alAbrir: (f) => {
      alValidar(f, () => {
        if (otros.some((y) => sinTildes(y.nombre).trim() === sinTildes(f.elements.nombre.value).trim())) return 'Ya tienes un producto con ese nombre';
        if ([f.elements.cantidad, f.elements.minimo].some((c) => c?.value.trim() && entero(c.value) == null)) return 'Las cantidades van en números enteros';
      });
      // propone el tipo según el nombre hasta que se escriba otro
      const tp = f.elements.tipo; tp.oninput = () => (tp.dataset.tocado = 1);
      f.elements.nombre.addEventListener('input', () => { if (!x.id && !tp.dataset.tocado) { const t = tipoProducto({ nombre: f.elements.nombre.value }); tp.value = t === 'Otros' ? '' : t; } });
      $('#quitarProd', f)?.addEventListener('click', async () => {
        if (!confirm(`¿Quitar «${x.nombre}» de la lista? Las ventas ya registradas no cambian.`)) return;
        await db.guardar('productos', { ...(await db.uno('productos', x.id)), oculto: true }); f.cerrar(null); location.hash = '#/productos';
      });
    },
  });
  if (!d) return;
  // «talcos» y «Talcos» son el mismo grupo
  const tipo = d.tipo && ([...otros.map(tipoProducto), ...TIPOS_PRODUCTO].find((t) => sinTildes(t).trim() === sinTildes(d.tipo).trim()) || d.tipo[0].toUpperCase() + d.tipo.slice(1));
  const p = await db.guardar('productos', { ...(x.id ? await db.uno('productos', x.id) : {}), nombre: d.nombre, tipo: tipo || '', precio: cent(d.precio), minimo: entero(d.minimo) });
  if (!x.id && entero(d.cantidad)) await db.guardar('stock', { productoId: p.id, tipo: 'inicial', cantidad: entero(d.cantidad), fecha: hoy(), nota: '' });
  aviso('Producto guardado'); irA();
}
// Una venta crea el costo, el pago si se cobró y la salida del inventario, unidos por `ventaId`
async function vender({ productoId, pacienteId } = {}) {
  const [l, pacientes] = [(await inventario()).filter((x) => x.hay > 0), await pacientesOrdenados()];
  if (!l.length) { aviso('No hay productos en inventario. Añádelos en Más → Productos'); return; }
  const prod = (f) => l.find((x) => x.id === f.elements.productoId.value);
  const d = await hoja('Vender producto', `
    ${campo('Producto', `<select name="productoId" required data-nombre="Producto"><option value="">— Elegir —</option>${porTipo(l).map(([t, g]) => `<optgroup label="${esc(t)}">${opciones(g.map((x) => [x.id, `${x.nombre} (${textoStock(x).toLowerCase()})`]), productoId)}</optgroup>`).join('')}</select>`)}
    ${campo('Paciente', `<select name="pacienteId">${opciones([['', 'Cliente sin registrar'], ...pacientes.map((p) => [p.id, p.nombre])], pacienteId)}</select>`)}
    <div class="fila2">${cantidad('Cantidad', 1)}${entrada('precio', 'Precio por unidad (S/)', '', 'inputmode="decimal" required')}</div>
    <div class="fila2">${campo('Cobro', '<select name="cobro"><option value="si">Ya pagó</option><option value="no">Queda debiendo</option></select>')}${campo('Medio', `<select name="medio">${opciones(MEDIOS)}</select>`)}</div>
    <p class="recordatorio" id="totalVenta"></p>`, {
    boton: 'Registrar venta',
    alAbrir: (f) => {
      const total = () => { const n = entero(f.elements.cantidad.value) || 0; $('#totalVenta', f).innerHTML = `<b>Total: ${soles(n * cent(f.elements.precio.value))}</b>`; };
      const elegir = () => { f.elements.precio.value = aSoles(prod(f)?.precio); total(); };
      f.elements.productoId.onchange = elegir; f.addEventListener('input', total); elegir();
      alValidar(f, () => {
        const n = entero(f.elements.cantidad.value), x = prod(f);
        if (x && !n) return 'Escribe la cantidad en números enteros';
        if (x && n > x.hay) return `Solo ${x.hay === 1 ? 'queda' : 'quedan'} ${x.hay} en inventario`;
        if (f.elements.cobro.value === 'no' && !f.elements.pacienteId.value) return 'Para dejar deuda, elige un paciente registrado';
      });
    },
  });
  if (!d) return;
  const x = l.find((y) => y.id === d.productoId), n = entero(d.cantidad), ventaId = db.nuevoId();
  const base = { pacienteId: d.pacienteId, fecha: hoy(), monto: n * cent(d.precio), concepto: n > 1 ? `${x.nombre} × ${n}` : x.nombre, ventaId };
  if (d.pacienteId && await esRepetido('cargos', base)) return;
  await db.guardar('stock', { productoId: x.id, tipo: 'venta', cantidad: -n, fecha: hoy(), pacienteId: d.pacienteId, nota: '', ventaId });
  await db.guardar('cargos', { ...base });
  if (d.cobro === 'si') await db.guardar('pagos', { ...base, fecha: hastaHoy(base.fecha), medio: d.medio });
  await avisarStock(x.id, 'Venta registrada'); irA();
}
// Borra la venta completa y devuelve el producto al inventario
async function borrarVenta(ventaId) {
  const de = async (t) => (await db.todos(t)).filter((x) => x.ventaId === ventaId);
  for (const t of ['pagos', 'cargos']) for (const x of await de(t)) await db.borrar(t, x.id);
  for (const s of await de('stock')) if (s.tipo === 'venta') {
    await db.guardar('stock', { productoId: s.productoId, tipo: 'devolucion', cantidad: -s.cantidad, fecha: hoy(), pacienteId: s.pacienteId, nota: '' });
    delete s.ventaId; await db.guardar('stock', s);
  }
}

// ---------- más ----------
const VERSION_APP = '17'; // igual que el número de VERSION en sw.js
let eventoInstalar = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); eventoInstalar = e; });
vistas.mas = async () => {
  const instalada = matchMedia('(display-mode: standalone)').matches;
  const porReponer = (await inventario()).filter((x) => x.nivel !== 'bien').length;
  const op = (href, i, t, d) => `<a href="#/${href}">${ic(i)}<span><b>${t}</b><small>${d}</small></span></a>`;
  return `${portada('', '', 'Más')}
    <h2 class="titulo-menu">Tu consultorio</h2><nav class="menu">
      ${op('servicios', 'lista', 'Servicios y precios', 'Lo que ofreces, duración y paquetes')}
      ${op('productos', 'caja', 'Productos e inventario', porReponer ? `<span class="alerta rojo">${porReponer} por reponer</span>` : 'Precios, ventas y cuánto queda')}
      ${op('plantillas', 'lista', 'Recetas rápidas', 'Tus recetas de siempre, para adulto y niño')}
      ${op('consentimientos', 'firma', 'Consentimientos', 'Procedimientos, riesgos y textos')}
      ${op('modelo', 'pie', 'Pie en 3D', 'Para explicarle al paciente')}
      ${op('ia', 'chispa', 'Inteligencia artificial', 'Asistente con Gemini')}</nav>
    <h2 class="titulo-menu">Tu marca y tus datos</h2><nav class="menu">
      ${op('centro', 'casa', 'Datos y marca del centro', 'Logotipo, color, firma y dirección')}
      ${op('copia', 'copia', 'Copia y Excel', 'Guardar, recuperar o exportar los datos')}
      ${op('seguridad', 'candado', 'Bloqueo con PIN', 'Pide un código al abrir')}
      ${instalada ? '' : op('instalar', 'celular', 'Instalar en el celular', 'Ícono en la pantalla de inicio')}
    </nav>
    <p class="ayuda centro">Los datos se guardan solo en este celular. Haz copias seguido.</p>
    <p class="ayuda centro">Versión ${VERSION_APP}<br><button class="enlace" id="actualizar">Buscar actualización</button></p>`;
};
vistas.mas.despues = () => {
  $('#actualizar').onclick = async () => {
    if (!navigator.onLine) return aviso('Conéctate a internet para actualizar');
    aviso('Buscando la última versión…');
    // trae los archivos nuevos sin tocar los datos de los pacientes
    try {
      const r = await navigator.serviceWorker?.getRegistration();
      await r?.update();
      const nuevo = r?.installing || r?.waiting;
      if (!nuevo) return aviso('Ya tienes la última versión');
      await Promise.race([new Promise((ok) => nuevo.addEventListener('statechange', () => nuevo.state === 'activated' && ok())), new Promise((ok) => setTimeout(ok, 20000))]);
      location.reload();
    } catch { aviso('No se pudo actualizar. Revisa tu internet e inténtalo de nuevo'); }
  };
};

vistas.servicios = async () => `${portada('#/mas', 'Más', `Servicios y precios`)}
  <div class="lista">${servicios.map((s) => `<button class="linea" data-serv="${s.id}"><div><b>${esc(s.nombre)}</b><small>${s.duracion} min${s.sesiones ? ` · paquete de ${s.sesiones} sesiones cada ${s.intervaloDias} días` : ''}</small></div><span class="${s.precio ? '' : 'falta'}">${s.precio ? soles(s.precio) : 'Sin precio'}</span></button>`).join('')}</div>
  <button class="btn ancho" id="nuevoServ">Añadir servicio</button>
  <p class="ayuda">Los paquetes son tratamientos por sesiones (por ejemplo, hongos en 6 sesiones). El precio de un paquete es el total; se cobra al abrirlo.</p>`;
vistas.servicios.despues = () => {
  $$('[data-serv]').forEach((b) => (b.onclick = () => formServicio(servicio(b.dataset.serv))));
  $('#nuevoServ').onclick = () => formServicio({ orden: servicios.length, duracion: 30, sesiones: 0 });
};
async function formServicio(s) {
  const d = await hoja(s.id ? 'Servicio' : 'Nuevo servicio', `
    ${entrada('nombre', 'Nombre', s.nombre, 'required')}
    <div class="fila2">${entrada('precio', 'Precio (S/)', s.precio ? (s.precio / 100).toFixed(2) : '', 'inputmode="decimal"')}${entrada('duracion', 'Duración (min)', s.duracion, 'inputmode="numeric"')}</div>
    <div class="fila2">${entrada('sesiones', 'Sesiones (0 = suelto)', s.sesiones || 0, 'inputmode="numeric"')}${entrada('intervaloDias', 'Cada cuántos días', s.intervaloDias || '', 'inputmode="numeric"')}</div>
    ${s.id ? '<button type="button" class="enlace peligro-texto" id="ocultar">Dejar de ofrecer este servicio</button>' : ''}`, {
    alAbrir: (f) => $('#ocultar', f)?.addEventListener('click', async () => { s.oculto = true; await db.guardar('servicios', s); await cargarServicios(); f.cerrar(null); irA(); }),
  });
  if (!d) return;
  Object.assign(s, { nombre: d.nombre, precio: cent(d.precio), duracion: +d.duracion || 30, sesiones: +d.sesiones || 0, intervaloDias: +d.intervaloDias || 0 });
  await db.guardar('servicios', s);
  await cargarServicios();
  irA();
}

vistas.centro = async () => {
  const [c, firma, m] = await Promise.all([centro(), firmaProf(), marcaCentro()]);
  return `${portada('#/mas', 'Más', `Datos del centro`)}
  <form id="formCentro" class="bloque">
    ${entrada('nombre', 'Nombre del centro', c.nombre)}${entrada('especialista', 'Especialista', c.especialista, 'placeholder="Nombre del podólogo(a)"')}
    ${entrada('colegiatura', 'Colegiatura', c.colegiatura, 'placeholder="Ej.: CTMP 0000"')}${entrada('direccion', 'Dirección', c.direccion)}${entrada('telefono', 'Teléfono', c.telefono)}
    <h3>Horario de atención</h3>
    <div class="fila2">${entrada('manana1', 'Mañana, desde', c.manana1, 'type="time"')}${entrada('manana2', 'hasta', c.manana2, 'type="time"')}</div>
    <div class="fila2">${entrada('tarde1', 'Tarde, desde', c.tarde1, 'type="time"')}${entrada('tarde2', 'hasta', c.tarde2, 'type="time"')}</div>
    <p class="ayuda">Se usa para ofrecer las horas libres al agendar. Si no atiendes en un turno, déjalo vacío.</p>
    <button class="btn primario ancho">Guardar</button></form>
  <section class="bloque"><h2>Logotipo y color</h2>
    <div class="vista-logo"><img src="${m.logo || 'logo.png'}" alt="Logotipo del centro"></div>
    <label class="btn ancho">${ic('clip')}Cambiar el logotipo<input type="file" accept="image/*" id="subirLogo" hidden></label>
    ${m.logo ? '<button class="enlace" id="quitarLogo">Volver al logotipo de PodoVital</button>' : ''}
    <div class="colores" role="radiogroup" aria-label="Color de la app">${Object.entries(COLORES).map(([k, v]) => `<label><input type="radio" name="colorMarca" value="${k}" aria-label="${v[4]}" ${k === m.color ? 'checked' : ''}><span style="--c:${v[0]}">${ic('listo')}</span></label>`).join('')}</div>
    <p class="ayuda">El logotipo sale en la app, las recetas, los consentimientos y la historia impresa. El ícono del celular no cambia.</p></section>
  <section class="bloque"><h2>Firma y sello</h2>
    ${firma ? `<img class="vista-firma" src="${firma}" alt="Firma y sello guardados">` : '<p>Sube una foto de la firma con el sello, sobre papel blanco. La app quita el fondo.</p>'}
    <label class="btn ancho">${ic('clip')}${firma ? 'Cambiar la imagen' : 'Subir la imagen'}<input type="file" accept="image/*" id="subirFirma" hidden></label>
    ${firma ? '<button class="enlace peligro-texto" id="quitarFirma">Quitar la firma</button>' : ''}
    <p class="ayuda">Sale en recetas, indicaciones, consentimientos y la historia impresa. Se guarda solo en este celular y en tus copias de seguridad.</p></section>
  <p class="ayuda">Aparecen en los recordatorios, la historia impresa, los consentimientos y las recetas.</p>`;
};
vistas.centro.despues = () => { $('#formCentro').onsubmit = async (e) => { e.preventDefault(); const d = leer(e.target);
    if ([[d.manana1, d.manana2], [d.tarde1, d.tarde2]].some(([a, b]) => !a !== !b || (a && a >= b)) || (d.manana2 && d.tarde1 && d.tarde1 < d.manana2)) return aviso('Revisa el horario: cada turno necesita su inicio y su fin, en orden');
    await db.ajuste('centro', d); await aplicarMarca(); aviso('Datos guardados'); };
  const guardarMarca = async (x) => { await db.ajuste('marca', { ...(await marcaCentro()), ...x }); await aplicarMarca(); colorBarra(); };
  $$('[name=colorMarca]').forEach((r) => (r.onchange = () => guardarMarca({ color: r.value })));
  $('#subirLogo').onchange = async (e) => { const a = e.target.files[0]; if (!a) return; try { await guardarMarca({ logo: await prepararLogo(a) }); aviso('Logotipo guardado'); irA(); } catch (x) { alert(x.message || 'No se pudo leer la imagen.'); } };
  $('#quitarLogo')?.addEventListener('click', async () => { if (confirm('¿Quitar este logotipo y volver al de PodoVital?')) { await guardarMarca({ logo: '' }); irA(); } });
  $('#subirFirma').onchange = async (e) => {
    if (await guardarFirma(e.target.files[0])) irA();
  };
  $('#quitarFirma')?.addEventListener('click', async () => { if (confirm('¿Quitar la firma de los documentos?')) { await db.ajuste('firmaProf', ''); irA(); } });
};

async function crearExcel() {
  const T = {};
  for (const t of ['pacientes', 'citas', 'atenciones', 'evaluaciones', 'pagos', 'cargos', 'gastos', 'paquetes', 'recetas', 'productos', 'stock']) T[t] = await db.todos(t);
  const nom = Object.fromEntries(T.pacientes.map((p) => [p.id, p.nombre]));
  nom[''] = 'Cliente sin registrar';
  const hayProd = existencias(T.stock), prodNom = Object.fromEntries(T.productos.map((p) => [p.id, p.nombre]));
  const si = (v) => (v ? 'Sí' : '');
  const S = (c) => c / 100;
  const orden = (l) => l.sort((a, b) => (a.fecha || '').localeCompare(b.fecha || '') || (a.hora || '').localeCompare(b.hora || ''));
  const lista = (v) => (Array.isArray(v) ? v.join(', ') : v || '');
  const lado = (v = {}) => [lista(v.unas), lista(v.piel), lista(v.deform), v.mono === 'alterado' ? 'No siente' : v.mono === 'normal' ? 'Siente' : '', v.pedio || '', v.tibial || '', v.tipo || ''];
  const encLado = (l) => ['Uñas', 'Piel', 'Deformidades', 'Monofilamento', 'Pulso pedio', 'Pulso tibial', 'Tipo de pie'].map((x) => `${x} ${l}`);
  return libro([
    { nombre: 'Pacientes', filas: [['Nombre', 'DNI', 'Celular', 'Nacimiento', 'Edad', 'Sexo', 'Dirección', 'Ocupación', 'Calzado', 'Actividad física', 'Diabetes', 'Tipo diabetes', 'Hipertensión', 'Anticoagulantes', 'Circulatorio', 'Alergias', 'Medicación', 'Otros antecedentes', 'Nota', 'Registrado'],
      ...T.pacientes.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')).map((p) => { const a = p.antecedentes || {}; return [p.nombre, p.dni || '', p.celular || '', p.nacimiento || '', edad(p.nacimiento) ?? '', p.sexo || '', p.direccion || '', p.ocupacion || '', p.calzado || '', p.deporte || '', si(a.diabetes), a.tipoDiabetes || '', si(a.hta), si(a.anticoagulantes), si(a.circulacion), a.alergias || '', a.medicacion || '', a.otros || '', p.nota || '', (p.creado || '').slice(0, 10)]; })] },
    { nombre: 'Citas', filas: [['Fecha', 'Hora', 'Paciente', 'Servicio', 'Motivo', 'Estado', 'Recordatorio enviado'], ...orden(T.citas).map((c) => [c.fecha, c.hora, nom[c.pacienteId] || '', nombreServicio(c.servicioId), c.motivo || '', ESTADOS[c.estado] || c.estado, c.avisado ? 'Sí' : ''])] },
    { nombre: 'Atenciones', filas: [['Fecha', 'Paciente', 'Servicio', 'Sesión', 'Refiere', 'Dolor (0-10)', 'Se observa', 'Valoración', 'Procedimiento', 'Indicaciones', 'Próximo control', 'Correcciones', 'Texto anterior a una edición'], ...orden(T.atenciones).map((a) => [a.fecha, nom[a.pacienteId] || '', nombreServicio(a.servicioId), a.sesion || '', a.motivo || '', a.dolor ?? '', a.hallazgos || '', a.valoracion || '', a.procedimiento || '', a.indicaciones || '', a.proximoControl || '', (a.correcciones || []).map((c) => `${c.fecha}: ${c.texto}`).join(' | '), (a.ediciones || []).map((e) => `${e.fecha}: ${cambios(e).map(([k, v]) => `${k}: ${v}`).join('; ')}`).join(' | ')])] },
    { nombre: 'Evaluaciones', filas: [['Fecha', 'Paciente', 'Motivo', 'Desde cuándo', 'Cuándo molesta más', 'Atención previa', 'Qué espera', 'Dolor (0-10)', 'Riesgo pie diabético (IWGDF 2023)', 'Hallazgos del podograma', ...encLado('der.'), ...encLado('izq.'), 'Pisada', 'Biomecánica', 'Impresión y plan'],
      ...orden(T.evaluaciones).map((e) => [e.fecha, nom[e.pacienteId] || '', e.motivo || '', e.inicio || '', e.agravantes || '', e.previos || '', e.objetivo || '', e.dolor ?? '', e.riesgo != null ? RIESGOS[e.riesgo].nombre : '', (e.marcas || []).map((m, i) => `${i + 1}. ${hallazgo(m.tipo).nombre} (${m.pie === 'der' ? 'D' : 'I'}${m.zona ? ', ' + m.zona : ''})${m.nota ? ' ' + m.nota : ''}`).join('; '), ...lado(e.der), ...lado(e.izq), e.pisada || '', e.biomecanica || '', e.diagnostico || ''])] },
    { nombre: 'Recetas', filas: [['Fecha', 'Paciente', 'Tipo', 'Medicamentos', 'Válida hasta', 'Indicaciones', 'Próximo control', 'Anulada'], ...orden(T.recetas).map((r) => [r.fecha, nom[r.pacienteId] || '', TIPO_RECETA[r.tipo], r.medicamentos.map((m) => [m.nombre, m.presentacion, m.via, m.posologia, m.duracion, m.cantidad].filter(Boolean).join(', ')).join('; '), r.vence || '', r.indicaciones || '', r.control || '', r.anulada ? `${r.anulada.fecha}: ${r.anulada.motivo}` : ''])] },
    { nombre: 'Pagos', filas: [['Fecha', 'Paciente', 'Concepto', 'Medio', 'Monto (S/)'], ...orden(T.pagos).map((p) => [p.fecha, nom[p.pacienteId] || '', p.concepto || '', p.medio || '', S(p.monto)])] },
    { nombre: 'Cargos', filas: [['Fecha', 'Paciente', 'Concepto', 'Monto (S/)'], ...orden(T.cargos).map((c) => [c.fecha, nom[c.pacienteId] || '', c.concepto || '', S(c.monto)])] },
    { nombre: 'Saldos', filas: [['Paciente', 'Cargos (S/)', 'Pagos (S/)', 'Debe (S/)'], ...T.pacientes.map((p) => { const c = T.cargos.filter((x) => x.pacienteId === p.id), g = T.pagos.filter((x) => x.pacienteId === p.id); return [p.nombre, S(c.reduce((s, x) => s + x.monto, 0)), S(g.reduce((s, x) => s + x.monto, 0)), S(saldo(c, g))]; }).filter((f) => f[1] || f[2])] },
    { nombre: 'Paquetes', filas: [['Inicio', 'Paciente', 'Tratamiento', 'Sesiones', 'Hechas', 'Precio (S/)', 'Estado'], ...orden(T.paquetes.map((q) => ({ ...q, fecha: q.inicio }))).map((q) => [q.inicio, nom[q.pacienteId] || '', q.nombre, q.sesiones, T.atenciones.filter((a) => a.paqueteId === q.id).length, S(q.precio || 0), q.estado === 'terminado' ? 'Terminado' : 'En curso'])] },
    { nombre: 'Productos', filas: [['Tipo', 'Producto', 'Precio (S/)', 'Hay', 'Avisar en', 'Estado'], ...T.productos.filter((p) => !p.oculto).sort((a, b) => tipoProducto(a).localeCompare(tipoProducto(b), 'es') || a.nombre.localeCompare(b.nombre, 'es')).map((p) => { const n = hayProd[p.id] || 0; return [tipoProducto(p), p.nombre, S(p.precio || 0), n, p.minimo, { agotado: 'Agotado', poco: 'Por agotarse', bien: 'Bien' }[nivelStock(n, p.minimo)]]; })] },
    { nombre: 'Inventario', filas: [['Fecha', 'Producto', 'Movimiento', 'Cantidad', 'Paciente', 'Nota'], ...orden(T.stock).map((m) => [m.fecha, prodNom[m.productoId] || '', TIPO_STOCK[m.tipo], m.cantidad, m.pacienteId ? nom[m.pacienteId] || '' : '', m.nota || ''])] },
    { nombre: 'Gastos', filas: [['Fecha', 'Concepto', 'Medio', 'Monto (S/)'], ...orden(T.gastos).map((g) => [g.fecha, g.concepto, g.medio || '', S(g.monto)])] },
  ]);
}
const mb = (b) => (b / 1048576).toLocaleString('es-PE', { maximumFractionDigits: 1 }) + ' MB';
function descargar(blob, nombre) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = nombre; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
vistas.copia = async () => {
  const ultima = await db.ajuste('ultimaCopia');
  const [pacientes, fotos] = await Promise.all([db.todos('pacientes'), db.todos('fotos')]);
  const pesoFotos = fotos.reduce((s, f) => s + (f.blob?.size || 0), 0);
  const est = await navigator.storage?.estimate?.().catch(() => null);
  return `${portada('#/mas', 'Más', `Copia y exportar`)}
    <section class="bloque"><h2>Copia de seguridad</h2>
    <p>Todo (pacientes, historias, fotos, agenda y caja) vive solo en este celular. Si se pierde, se roba o se borra el navegador, sin copia se pierde todo.</p>
    <p><b>Última copia:</b> ${ultima ? fechaCorta(ultima.slice(0, 10)) : 'nunca'} · ${pacientes.length} pacientes</p>
    <button class="btn primario ancho" id="exportar">Guardar copia ahora</button>
    <p class="ayuda">Se guarda comprimida en <b>Descargas</b>. Súbela a tu Google Drive o envíala a tu correo (no a un chat compartido): tiene datos de salud. Lo ideal: una copia cada semana.</p></section>
    <section class="bloque"><h2>Exportar a Excel</h2>
    <p class="ayuda">Un archivo con una hoja por tema: pacientes, citas, atenciones, evaluaciones, pagos, cargos, saldos, paquetes, recetas, productos, inventario y gastos. Sirve para revisar o imprimir; para recuperar datos usa la copia de seguridad.</p>
    <button class="btn ancho" id="excel">Descargar Excel</button></section>
    <section class="bloque"><h2>Espacio usado</h2>
    <p>${est?.usage ? `La app ocupa <b>${mb(est.usage)}</b> en este celular.` : ''} ${fotos.length} fotos (${mb(pesoFotos)}). Las fotos se reducen y comprimen al guardarlas; el texto casi no ocupa.</p></section>
    <section class="bloque"><h2>Recuperar una copia</h2><p class="ayuda">Úsalo en un celular nuevo o si se borraron los datos.</p>
    <label class="btn ancho">Elegir archivo de copia<input type="file" id="importar" hidden></label></section>`;
};
vistas.copia.despues = () => {
  $('#exportar').onclick = async () => {
    const blob = await db.exportar();
    const comprimida = blob.type === 'application/gzip';
    descargar(blob, `PodoVital-copia-${hoy()}.${comprimida ? 'podovital' : 'json'}`);
    await db.ajuste('ultimaCopia', new Date().toISOString());
    aviso(`Copia guardada en Descargas (${mb(blob.size)})`); setTimeout(irA, 600);
  };
  $('#excel').onclick = async () => { descargar(await crearExcel(), `PodoVital-${hoy()}.xlsx`); aviso('Excel guardado en Descargas'); };
  $('#importar').onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const txt = await db.leerCopia(f);
      let n;
      try { n = await db.importar(txt); } catch (err) {
        if (!/reemplazar/.test(err.message)) throw err;
        if (!confirm('Este celular ya tiene pacientes. Si recuperas la copia, se REEMPLAZA todo lo actual por lo de la copia. ¿Continuar?')) return;
        n = await db.importar(txt, { reemplazar: true });
      }
      await cargarServicios(); await corregirFechasPago(); await aplicarMarca();
      aviso(`Copia recuperada: ${n} pacientes`);
      location.hash = '#/inicio';
    } catch (err) { alert(err.message); }
  };
};

// ---------- PIN ----------
async function hash(t) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('podovital:' + t)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); }
vistas.seguridad = async () => {
  const tiene = !!(await db.ajuste('pin'));
  return `${portada('#/mas', 'Más', `Bloqueo con PIN`)}
    <section class="bloque"><p>${tiene ? 'El PIN está activado: se pide al abrir y tras 5 minutos fuera de la app.' : 'Pide un código de 4 a 6 números al abrir la app, por si alguien más usa el celular.'}</p>
    <button class="btn primario ancho" id="ponerPin">${tiene ? 'Cambiar PIN' : 'Activar PIN'}</button>
    ${tiene ? '<button class="btn ancho" id="quitarPin">Quitar PIN</button>' : ''}
    <p class="ayuda">El PIN evita miradas curiosas, pero no cifra los datos. Usa también el bloqueo de pantalla del celular.</p></section>`;
};
vistas.seguridad.despues = () => {
  $('#ponerPin').onclick = async () => {
    const d = await hoja('Nuevo PIN', `${entrada('a', 'PIN (4 a 6 números)', '', 'type="password" inputmode="numeric" pattern="[0-9]*" required')}${entrada('b', 'Repite el PIN', '', 'type="password" inputmode="numeric" required')}`);
    if (!d) return;
    if (!/^\d{4,6}$/.test(d.a) || d.a !== d.b) return aviso('Los PIN no coinciden o no son de 4 a 6 números');
    await db.ajuste('pin', await hash(d.a)); aviso('PIN activado'); irA();
  };
  $('#quitarPin')?.addEventListener('click', async () => { await db.ajuste('pin', null); aviso('PIN quitado'); irA(); });
};
async function pedirPin() {
  const guardado = await db.ajuste('pin');
  if (!guardado) return;
  const capa = $('#bloqueo');
  capa.hidden = false;
  const inp = $('input', capa);
  inp.value = ''; setTimeout(() => inp.focus(), 100);
  await new Promise((ok) => {
    $('form', capa).onsubmit = async (e) => {
      e.preventDefault();
      if ((await hash(inp.value)) === guardado) { capa.hidden = true; ok(); } else { inp.value = ''; $('.error', capa).textContent = 'PIN incorrecto'; }
    };
  });
}
let ocultoDesde = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) ocultoDesde = Date.now();
  else if (ocultoDesde && Date.now() - ocultoDesde > 5 * 60e3) pedirPin();
});

vistas.instalar = async () => {
  const ios = /iphone|ipad/i.test(navigator.userAgent);
  const android = `<h2>En Android</h2><ol><li>Abre <b>manuql14-boop.github.io/podovital</b> en <b>Chrome</b>.</li><li>Toca los <b>tres puntos ⋮</b> arriba a la derecha.</li><li>Elige <b>Instalar app</b> (o <b>Agregar a la pantalla principal</b>) y confirma.</li><li>Busca el ícono de PodoVital en tu pantalla de inicio.</li></ol>`;
  const iphone = `<h2>En iPhone</h2><ol><li>Abre <b>manuql14-boop.github.io/podovital</b> en <b>Safari</b> (no en Chrome).</li><li>Toca <b>Compartir</b> (el cuadrado con la flecha hacia arriba).</li><li>Baja y elige <b>Agregar a inicio</b> → <b>Agregar</b>.</li></ol>`;
  return `${portada('#/mas', 'Más', `Instalar en el celular`)}
    ${eventoInstalar ? '<button class="btn primario ancho" id="instalarYa">Instalar PodoVital ahora</button>' : ''}
    <section class="bloque">${ios ? iphone + android : android + iphone}</section>
    <section class="bloque"><h2>Después de instalar</h2><ol><li>Abre PodoVital desde su ícono, siempre en el mismo celular.</li><li><b>Más → Datos del centro</b> y <b>Servicios y precios</b>.</li><li><b>Más → Bloqueo con PIN</b>.</li><li>Cada semana: <b>Más → Copia y Excel → Guardar copia ahora</b> y súbela a tu Drive.</li></ol>
    <p class="ayuda">Funciona sin internet. No borres los datos de navegación de Chrome o Safari para este sitio: ahí están tus pacientes.</p></section>`;
};
vistas.instalar.despues = () => { $('#instalarYa')?.addEventListener('click', async () => { eventoInstalar.prompt(); await eventoInstalar.userChoice; eventoInstalar = null; irA(); }); };

// ---------- inteligencia artificial ----------
const sinEtiquetas = (h) => h.replace(/<br>/g, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
// texto de la IA a HTML seguro (negritas, listas, saltos)
function formatoIA(t) {
  return esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').split('\n').map((l) => /^\s*[-*•]\s+/.test(l) ? `<li>${l.replace(/^\s*[-*•]\s+/, '')}</li>` : l.trim() ? `<p>${l}</p>` : '').join('').replace(/(<li>.*?<\/li>)+/g, (m) => `<ul>${m}</ul>`);
}
const AVISO_IA = '<p class="fuente">Generado con IA (Gemini). Puede equivocarse: revisa antes de usarlo. No reemplaza tu criterio.</p>';
async function hayClaveIA() {
  if ((await ia.modo()) === 'plan' || (await ia.clave())) return true;
  if (confirm('Para usar la IA primero hay que pegar tu clave de Gemini. ¿Ir a configurarla?')) location.hash = '#/ia';
  return false;
}
function alertasTexto(p) {
  const a = p.antecedentes || {};
  return [a.diabetes && 'diabetes ' + (a.tipoDiabetes || ''), a.hta && 'hipertensión', a.anticoagulantes && 'anticoagulado', a.circulacion && 'problema circulatorio', a.alergias && 'alergias: ' + a.alergias, a.medicacion && 'medicación: ' + a.medicacion, a.otros && 'otros: ' + a.otros].filter(Boolean).join('; ') || 'sin antecedentes registrados';
}
async function historiaTexto(p, alias) {
  const [evals, atenciones, paquetes] = await Promise.all(['evaluaciones', 'atenciones', 'paquetes'].map((t) => db.dePaciente(t, p.id)));
  const e = edad(p.nacimiento);
  const l = [`${alias.de(p.id)}: ${e != null ? e + ' años' : 'edad no registrada'}${p.sexo ? ', ' + (p.sexo === 'F' ? 'mujer' : 'varón') : ''}. Calzado: ${p.calzado || '—'}. Actividad: ${p.deporte || '—'}. Ocupación: ${p.ocupacion || '—'}.`, `Antecedentes: ${alertasTexto(p)}.`];
  for (const v of evals.sort((a, b) => a.fecha.localeCompare(b.fecha))) {
    l.push(`\nEvaluación ${v.fecha}: ${ANAMNESIS.filter(([k]) => v[k]).map(([k, n]) => `${n.toLowerCase()}: ${v[k]}`).join('; ') || 'motivo —'}${conDolor(v) ? `; dolor ${v.dolor}/10` : ''}. Hallazgos marcados: ${(v.marcas || []).map((m) => `${hallazgo(m.tipo).nombre} pie ${m.pie === 'der' ? 'derecho' : 'izquierdo'}${m.zona ? ', ' + m.zona : ''}${m.nota ? ' (' + m.nota + ')' : ''}`).join(', ') || 'sin marcas'}. ${sinEtiquetas(resumenLado('der', v.der))} ${sinEtiquetas(resumenLado('izq', v.izq))} Pisada: ${v.pisada || '—'}. Biomecánica: ${v.biomecanica || '—'}. Factores IWGDF: ${Object.entries(v.factores || {}).filter(([, x]) => x).map(([k]) => k).join(', ') || 'ninguno marcado'}${v.riesgo != null ? `; riesgo ${RIESGOS[v.riesgo].nombre}` : ''}. Impresión: ${v.diagnostico || '—'}.`);
  }
  for (const a of atenciones.sort((x, y) => x.fecha.localeCompare(y.fecha))) l.push(`Atención ${a.fecha} (${nombreServicio(a.servicioId)}${a.sesion ? ', sesión ' + a.sesion : ''}): motivo ${a.motivo || '—'}${conDolor(a) ? `; dolor ${a.dolor}/10` : ''}${a.hallazgos ? '; hallazgos ' + a.hallazgos : ''}${a.valoracion ? '; valoración ' + a.valoracion : ''}; procedimiento ${a.procedimiento || '—'}; indicaciones ${a.indicaciones || '—'}${a.proximoControl ? '; próximo control ' + a.proximoControl : ''}${(a.correcciones || []).map((c) => '; corrección: ' + c.texto).join('')}.`);
  for (const q of paquetes) l.push(`Paquete ${q.nombre}: ${atenciones.filter((a) => a.paqueteId === q.id).length} de ${q.sesiones} sesiones, ${q.estado === 'terminado' ? 'terminado' : 'en curso'}.`);
  return alias.ocultar(l.join('\n'));
}
// Con el plan de Gemini: copiar la consulta, preguntar en Gemini y pegar aquí la respuesta
ia.usarPuente(async (texto) => {
  const d = await hoja('Preguntar en tu Gemini', `<p class="ayuda">Usa tu plan de Gemini, sin pagos nuevos. El texto va sin nombre, DNI ni celular del paciente.</p>
    <h3>1. Copia y pregunta</h3>
    <a class="btn primario ancho" id="irGemini" href="https://gemini.google.com/app" target="_blank" rel="noopener">Copiar y abrir Gemini</a>
    <p class="ayuda">En Gemini, mantén el dedo en el cuadro de texto, toca Pegar y envía.</p>
    <details class="plegable"><summary>Ver lo que se envía</summary><textarea rows="6" readonly id="textoIA">${esc(texto)}</textarea></details>
    <h3>2. Trae la respuesta</h3>
    <p class="ayuda">En Gemini, toca el botón Copiar bajo la respuesta y vuelve a PodoVital.</p>
    <button type="button" class="btn ancho" id="pegarIA">Pegar respuesta</button>
    <label class="campo"><span>Respuesta de Gemini</span><textarea name="respuesta" rows="5" required data-nombre="la respuesta de Gemini"></textarea></label>`, {
    boton: 'Usar esta respuesta',
    alAbrir: (f) => {
      const manual = () => { $('.plegable', f).open = true; $('#textoIA', f).select(); aviso('No se pudo copiar solo: copia el texto marcado'); };
      $('#irGemini', f).onclick = (e) => { if (!navigator.clipboard) { e.preventDefault(); return manual(); } navigator.clipboard.writeText(texto).then(() => aviso('Consulta copiada'), manual); };
      $('#pegarIA', f).onclick = async () => {
        try { const t = await navigator.clipboard.readText(); if (!t.trim() || t.trim() === texto.trim()) return aviso('Primero copia la respuesta en Gemini'); f.elements.respuesta.value = t; }
        catch { f.elements.respuesta.focus(); aviso('Mantén el dedo en el cuadro y toca Pegar'); }
      };
    },
  });
  return d?.respuesta;
});
async function mostrarIA(titulo, promesa, alias) {
  const fondo = hoja(titulo, `<div class="respuesta-ia"><p class="pensando">Pensando…</p></div>`, { boton: null });
  const caja = () => [...document.querySelectorAll('.respuesta-ia')].at(-1);
  try { const t = await promesa; caja() && (caja().innerHTML = formatoIA(alias ? alias.mostrar(t) : t) + AVISO_IA); }
  catch (e) { caja() && (caja().innerHTML = `<p class="error-ia">${esc(e.message)}</p>`); }
  return fondo;
}
async function resumenIA(p) {
  if (!(await hayClaveIA())) return;
  const alias = ia.crearAlias([p]);
  const h = await historiaTexto(p, alias);
  mostrarIA('Resumen con IA', ia.preguntar([{ rol: 'user', texto: `Haz un resumen clínico breve para la especialista antes de atender a ${alias.de(p.id)}: antecedentes que importan, hallazgos principales, evolución, tratamientos en curso, pendientes y qué vigilar hoy. Usa viñetas cortas.\n\n${h}` }]), alias);
}
async function apoyoIA(p) {
  if (!(await hayClaveIA())) return;
  const alias = ia.crearAlias([p]);
  const h = await historiaTexto(p, alias);
  mostrarIA('Apoyo clínico con IA', ia.preguntar([{ rol: 'user', texto: `Con la última evaluación y los antecedentes de ${alias.de(p.id)}, como apoyo para la podóloga: 1) diagnósticos podológicos posibles, del más al menos probable, con lo que los apoya; 2) qué falta explorar o preguntar; 3) opciones de manejo podológico y de seguimiento, citando la guía o fuente (IWGDF 2023 si hay diabetes); 4) signos de alarma para derivar a medicina. Sin dosis de medicamentos.\n\n${h}` }]), alias);
}
async function ordenarNota(f, p) {
  if (!(await hayClaveIA())) return;
  const dictado = [f.elements._dictado.value, f.elements.motivo.value && 'Motivo: ' + f.elements.motivo.value, f.elements.hallazgos.value && 'Hallazgos: ' + f.elements.hallazgos.value, f.elements.valoracion.value && 'Valoración: ' + f.elements.valoracion.value, f.elements.procedimiento.value && 'Procedimiento: ' + f.elements.procedimiento.value, f.elements.indicaciones.value && 'Indicaciones: ' + f.elements.indicaciones.value].filter(Boolean).join('\n');
  if (!dictado.trim()) return aviso('Primero escribe o dicta algo');
  const alias = ia.crearAlias([p]);
  const b = $('#ordenarIA', f); b.disabled = true; b.textContent = 'Ordenando…';
  try {
    const t = await ia.preguntar([{ rol: 'user', texto: `Ordena este dictado de una atención podológica en JSON con las claves "motivo" (lo que refiere el paciente), "hallazgos" (lo que la especialista observa), "valoracion" (su valoración, solo si la dijo), "procedimiento", "indicaciones" (texto para el paciente, claro y amable) y "controlEnDias" (número o null). Corrige la redacción y usa términos podológicos correctos, pero NO agregues nada que no se haya dicho: si algo no se menciona, deja "" o null. No incluyas dosis.\n\nDictado:\n${alias.ocultar(dictado)}` }], { json: true });
    const r = ia.leerJSON(t);
    if (!r) throw new Error('La IA respondió en un formato que no entendí. Intenta de nuevo.');
    for (const k of ['motivo', 'hallazgos', 'valoracion', 'procedimiento', 'indicaciones']) if (r[k]) f.elements[k].value = alias.mostrar(String(r[k]));
    if (Number.isFinite(+r.controlEnDias) && +r.controlEnDias > 0 && +r.controlEnDias < 400) { f.elements.proximoControl.value = sumarDias(f.elements.fecha.value, +r.controlEnDias); f.elements.proximoControl.dataset.tocado = 1; }
    aviso('Listo: revisa lo que escribió la IA');
  } catch (e) { alert(e.message); }
  b.disabled = false; b.innerHTML = ic('chispa') + 'Ordenar con IA';
}

// Asistente: preguntas sobre agenda, caja, pacientes; redacta mensajes
async function contextoGeneral(alias, pacientes) {
  const f = hoy();
  const [citas, pagos, cargos, gastos, atenciones, paquetes] = await Promise.all(['citas', 'pagos', 'cargos', 'gastos', 'atenciones', 'paquetes'].map((t) => db.todos(t)));
  const c = await centro();
  const mes = f.slice(0, 7);
  const sum = (l) => l.reduce((s, x) => s + x.monto, 0);
  const l = [`Hoy es ${fechaLarga(f)} (${f}). Centro: ${c.nombre}, ${c.direccion}. Horario de atención: ${turnos(c).map((t) => `${t.de} a ${t.a}`).join(' y ') || 'sin definir'}.`, ...[0, 1, 2].map((i) => { const d = sumarDias(f, i); return `Horas libres ${['hoy', 'mañana', 'pasado mañana'][i]} (${DIAS[aFecha(d).getDay()]} ${d}, citas de 30 min): ${horasLibres(turnos(c), citas.filter((x) => x.fecha === d), 30, i ? '00:00' : new Date().toTimeString().slice(0, 5)).join(', ') || 'ninguna'}`; }), '\nCITAS (desde hace 7 días hasta 30 días adelante):'];
  for (const x of citas.filter((x) => x.fecha >= sumarDias(f, -7) && x.fecha <= sumarDias(f, 30)).sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora))) l.push(`${x.fecha} ${DIAS[aFecha(x.fecha).getDay()]} ${x.hora} · ${alias.de(x.pacienteId)} · ${nombreServicio(x.servicioId) || x.motivo || 'consulta'} · ${ESTADOS[x.estado]}${x.avisado ? ' · recordatorio enviado' : ''}`);
  l.push('\nCAJA:', `Cobrado hoy ${soles(sum(pagos.filter((x) => x.fecha === f)))}. Este mes: ingresos ${soles(sum(pagos.filter((x) => x.fecha.startsWith(mes))))} (${MEDIOS.map((m) => `${m} ${soles(sum(pagos.filter((x) => x.fecha.startsWith(mes) && x.medio === m)))}`).join(', ')}), gastos ${soles(sum(gastos.filter((x) => x.fecha.startsWith(mes))))}.`);
  l.push('\nPRODUCTOS (lo que hay en inventario):', ...(await inventario()).map((x) => `${tipoProducto(x)}, ${x.nombre}: ${x.hay}${x.nivel === 'agotado' ? ', agotado' : x.nivel === 'poco' ? ', por agotarse' : ''}, ${soles(x.precio || 0)}`));
  l.push('\nDEUDAS:');
  for (const p of pacientes) { const s = saldo(cargos.filter((x) => x.pacienteId === p.id), pagos.filter((x) => x.pacienteId === p.id)); if (s > 0) l.push(`${alias.de(p.id)} debe ${soles(s)}`); }
  l.push('\nPACIENTES (alertas, última atención, próximo control, paquetes):');
  for (const p of pacientes) {
    const ats = atenciones.filter((a) => a.pacienteId === p.id).sort((a, b) => b.fecha.localeCompare(a.fecha));
    const u = ats[0];
    const paq = paquetes.filter((q) => q.pacienteId === p.id && q.estado !== 'terminado').map((q) => { const e = estadoPaquete(q, atenciones.filter((a) => a.paqueteId === q.id)); return `${q.nombre} ${e.usadas}/${q.sesiones}${e.siguiente ? ' siguiente ' + e.siguiente : ''}`; });
    const e = edad(p.nacimiento);
    l.push(`${alias.de(p.id)}${e != null ? ` (${e} años)` : ''}${p.provisional ? ' [nuevo, por registrar]' : ''}: ${alertasTexto(p)}${u ? `; última atención ${u.fecha} ${nombreServicio(u.servicioId)}` : '; sin atenciones'}${u?.proximoControl ? `; próximo control ${u.proximoControl}` : ''}${paq.length ? '; paquetes: ' + paq.join(', ') : ''}`);
  }
  return l.join('\n');
}
let charla = [];
async function abrirAsistente() {
  if (!(await hayClaveIA())) return;
  const pacientes = await pacientesOrdenados();
  const alias = ia.crearAlias(pacientes);
  const pintar = (f) => {
    $('.chat', f).innerHTML = charla.map((m) => `<div class="msg ${m.rol}">${m.rol === 'user' ? esc(m.visto) : formatoIA(m.visto)}${m.rol === 'model' ? `<button type="button" class="copiar" data-t="${esc(m.visto)}">Copiar</button>` : ''}</div>`).join('') || `<p class="ayuda">Pregúntame por tu agenda, la caja o tus pacientes, o pídeme que redacte un mensaje.</p>
      <div class="sugerencias">${['¿Quién viene mañana?', '¿Quién me debe?', '¿Cuánto cobré este mes?', '¿A quién le toca control esta semana?', 'Escribe un mensaje para recordar los controles pendientes'].map((t) => `<button type="button" class="chip-sug">${t}</button>`).join('')}</div>`;
    $$('.chip-sug', f).forEach((b) => (b.onclick = () => { f.elements.q.value = b.textContent; enviar(f); }));
    $$('.copiar', f).forEach((b) => (b.onclick = () => navigator.clipboard?.writeText(b.dataset.t).then(() => aviso('Copiado'))));
    const c = $('.chat', f); c.scrollTop = c.scrollHeight;
  };
  const enviar = async (f) => {
    const q = f.elements.q.value.trim();
    if (!q) return;
    f.elements.q.value = '';
    charla.push({ rol: 'user', visto: q, texto: alias.ocultar(q) });
    charla.push({ rol: 'model', visto: 'Pensando…', pendiente: true });
    pintar(f);
    try {
      const ctx = await contextoGeneral(alias, pacientes);
      const hist = charla.filter((m) => !m.pendiente).slice(-10).map((m) => ({ rol: m.rol, texto: m.texto }));
      const t = await ia.preguntar(hist, { sistema: `${ia.REGLAS}\nSi te piden un mensaje para WhatsApp, escríbelo listo para copiar, cordial y corto, firmado por ${(await centro()).nombre}.\n\nDATOS ACTUALES DEL CENTRO:\n${ctx}` });
      charla[charla.length - 1] = { rol: 'model', visto: alias.mostrar(t), texto: t };
    } catch (e) { charla[charla.length - 1] = { rol: 'model', visto: e.message, texto: '', pendiente: true }; }
    if ($('.chat', f)) pintar(f);
  };
  hoja('Asistente', `<div class="chat"></div>
    <div class="escribir"><textarea name="q" rows="2" placeholder="Escribe o dicta tu pregunta"></textarea><button type="button" class="btn primario" id="enviarIA">Enviar</button></div>
    ${charla.length ? '<button type="button" class="enlace" id="nuevaCharla">Empezar otra conversación</button>' : ''}
    <p class="fuente">Los nombres, DNI, celulares y direcciones no se envían: la IA ve «Paciente 1, 2…».</p>`, {
    boton: null,
    alAbrir: (f) => {
      pintar(f);
      $('#enviarIA', f).onclick = () => enviar(f);
      f.elements.q.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar(f); } });
      $('#nuevaCharla', f)?.addEventListener('click', () => { charla = []; pintar(f); });
    },
  });
}
$('#botonIA').onclick = abrirAsistente;
const CREAR = { cita: () => formCita({ fecha: location.hash === '#/agenda' ? diaAgenda : hoy() }), paciente: () => nuevoPaciente(), cobrar: () => cobrar(), vender: () => vender(), gasto: () => formGasto(), modelo: () => (location.hash = '#/modelo') };
$('#botonCrear').onclick = async () => {
  const k = await hoja('¿Qué hacemos?', `<div class="crear">${[['cita', 'cita', 'Agendar cita'], ['paciente', 'persona', 'Nuevo paciente'], ['cobrar', 'cobro', 'Cobrar'], ['vender', 'caja', 'Vender producto'], ['gasto', 'recibo', 'Anotar gasto'], ['modelo', 'pie', 'Pie en 3D']].map(([c, i, n]) => `<button type="button" data-crear="${c}">${ic(i)}${n}</button>`).join('')}</div>`, { boton: null, alAbrir: (f) => $$('[data-crear]', f).forEach((b) => (b.onclick = () => f.cerrar(b.dataset.crear))) });
  if (k) CREAR[k]();
};

vistas.ia = async () => {
  const [k, modo, usos, modelo] = await Promise.all([ia.clave(), ia.modo(), db.ajuste('iaUsos'), db.ajuste('iaModelo')]);
  const plan = modo === 'plan';
  return `${portada('#/mas', 'Más', `Inteligencia artificial`)}
    <p class="ayuda">Responde preguntas de tu agenda y caja, ordena lo que dictas, resume la historia y da apoyo clínico. Toca la estrella de arriba para empezar.</p>
    <div class="segmento"><button type="button" data-modo-ia="plan" class="${plan ? 'activo' : ''}">Mi plan de Gemini</button><button type="button" data-modo-ia="clave" class="${plan ? '' : 'activo'}">Con una clave</button></div>
    ${plan ? `<section class="bloque"><h2>Tu plan de Gemini, sin pagos nuevos</h2>
      <p>No hay nada que configurar. En cada consulta la app prepara el texto sin nombres, abre tu Gemini para que lo pegues y tú traes la respuesta.</p>
      <p class="ayuda">Entra en Gemini con la cuenta en la que tienes tu plan.</p></section>`
    : `<section class="bloque"><h2>Clave de Google AI Studio</h2><p class="ayuda">La respuesta llega sola, sin copiar ni pegar. Google la maneja aparte de tu plan de Gemini: si te pide pagar o activar la facturación, no hace falta aceptar; vuelve a «Mi plan de Gemini».</p>
      <p><b>Estado:</b> ${k ? `clave guardada${modelo ? ' (' + esc(modelo) + ')' : ''}, ${usos || 0} consultas` : 'sin clave'}</p>
      <ol><li>En Chrome, entra a <b>aistudio.google.com/api-keys</b>.</li><li>Crea la clave en un <b>proyecto nuevo</b>, sin activar la facturación, y cópiala.</li><li>Pégala aquí y toca <b>Guardar y probar</b>.</li></ol>
      <form id="formIA">${campo('Clave de Gemini', `<input name="k" type="password" autocomplete="off" placeholder="${k ? 'Guardada (escribe otra para cambiarla)' : 'Pega aquí tu clave'}">`)}
      <button class="btn primario ancho">Guardar y probar</button></form>
      ${k ? '<button class="btn ancho" id="probarIA">Probar la conexión</button><button class="enlace peligro-texto" id="quitarIA">Quitar la clave de este celular</button>' : ''}
      <p class="ayuda">La clave se guarda solo en este celular y no entra en las copias ni en el Excel. No la compartas.</p></section>`}
    <section class="bloque"><h2>Privacidad</h2><p class="ayuda">La app cambia los nombres por «Paciente 1, 2…» y quita DNI, celular, dirección y fecha de nacimiento. Sí se envían edad, antecedentes y datos clínicos. ${plan ? 'Google puede guardar tus conversaciones de Gemini y algunas pueden ser revisadas por personas; se controla en Gemini, en la configuración de actividad.' : 'Con una clave gratis, Google puede usar lo enviado para mejorar sus productos y personas de Google pueden revisarlo.'} Son datos de salud (Ley 29733): no escribas datos personales en las preguntas.</p>
    <p class="ayuda">La IA puede equivocarse. No da dosis ni decide por ti.</p></section>`;
};
vistas.ia.despues = () => {
  const probar = async () => {
    try { const t = await ia.preguntar([{ rol: 'user', texto: 'Responde solo: «Conexión correcta».' }]); aviso(t.slice(0, 60)); } catch (e) { alert(e.message); }
    irA();
  };
  $$('[data-modo-ia]').forEach((b) => (b.onclick = async () => { await db.ajuste('iaModo', b.dataset.modoIa); irA(); }));
  $('#formIA')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const k = e.target.elements.k.value.trim();
    if (!k) return aviso('Pega la clave primero');
    await db.ajuste('iaClave', k); await db.ajuste('iaModelo', null);
    aviso('Clave guardada. Probando…');
    probar();
  });
  $('#probarIA')?.addEventListener('click', probar);
  $('#quitarIA')?.addEventListener('click', async () => { if (confirm('¿Quitar la clave de Gemini de este celular?')) { await db.ajuste('iaClave', null); irA(); } });
};

// ---------- navegación ----------
async function irA() {
  const [ruta, q] = (location.hash.slice(2) || 'inicio').split('?');
  const [nombre, ...resto] = ruta.split('/');
  const vista = vistas[nombre] || vistas.inicio;
  const arg = nombre === 'paciente' ? resto.join('/') : q;
  const misma = irA.ultima === location.hash, turno = (irA.turno = (irA.turno || 0) + 1), html = await vista(arg);
  if (turno !== irA.turno) return; // ya se pidió otra pantalla
  const seccion = { paciente: 'pacientes', servicios: 'mas', productos: 'mas', producto: 'mas', centro: 'mas', copia: 'mas', seguridad: 'mas', instalar: 'mas', ia: 'mas', plantillas: 'mas', consentimientos: 'mas', modelo: 'inicio' }[nombre] || nombre;
  const pintar = () => {
    const y = misma ? scrollY : 0;
    principal.innerHTML = html; document.body.dataset.vista = nombre;
    $$('.barra-inferior a').forEach((a) => { const si = a.dataset.sec === seccion; a.classList.toggle('activo', si); si ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
    nombre === 'mas' ? $('#botonMas').setAttribute('aria-current', 'page') : $('#botonMas').removeAttribute('aria-current');
    colorBarra(); scrollTo(0, y);
  };
  if (!misma && irA.ultima && document.startViewTransition && !document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const t = document.startViewTransition(pintar); t.ready.catch(() => {}); t.finished.catch(() => {});
    await t.updateCallbackDone;
  } else pintar();
  irA.ultima = location.hash;
  marcarStock();
  await vista.despues?.(arg);
}
// La franja del sistema (hora y batería) sigue el color de la cabecera
const colorBarra = () => { $('meta[name=theme-color]').content = ['paciente', 'modelo'].includes(document.body.dataset.vista) ? '#1D232B' : getComputedStyle(document.documentElement).getPropertyValue('--marca').trim(); };
window.addEventListener('hashchange', irA);
window.addEventListener('scroll', () => document.body.classList.toggle('bajo', scrollY > 6), { passive: true });

(async function iniciar() {
  await cargarServicios();
  await corregirFechasPago();
  await aplicarMarca();
  await pedirPin();
  await irA();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
