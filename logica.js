// Lógica pura (sin pantalla), probada con `npm test`.

// Riesgo de úlcera en pie diabético: sistema de estratificación IWGDF 2023
// (International Working Group on the Diabetic Foot, guía de prevención, tabla 1).
// La podóloga decide; esto solo ordena los datos que ella marca.
export const FUENTE_IWGDF = 'IWGDF 2023, guía de prevención de úlceras (iwgdfguidelines.org)';
export const RIESGOS = [
  { nivel: 0, nombre: 'Muy bajo', control: 'una vez al año', meses: 12 },
  { nivel: 1, nombre: 'Bajo', control: 'cada 6 a 12 meses', meses: 6 },
  { nivel: 2, nombre: 'Moderado', control: 'cada 3 a 6 meses', meses: 3 },
  { nivel: 3, nombre: 'Alto', control: 'cada 1 a 3 meses', meses: 1 },
];
export function riesgoIWGDF({ lops = false, eap = false, deformidad = false, ulceraPrevia = false, amputacion = false, erct = false } = {}) {
  let nivel = 0;
  if ((lops || eap) && (ulceraPrevia || amputacion || erct)) nivel = 3;
  else if ((lops && eap) || (lops && deformidad) || (eap && deformidad)) nivel = 2;
  else if (lops || eap) nivel = 1;
  return RIESGOS[nivel];
}

// Dinero en céntimos para no perder decimales.
// Acepta «80», «12,50», «S/ 80», «80 soles» y «1,200.50». Devuelve null si no se entiende, para avisar y no perder el monto.
export function leerMonto(v) {
  let t = String(v ?? '').trim().replace(/^s\/\.?\s*/i, '').replace(/\s*soles?$/i, '');
  if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(t)) t = t.replace(/,/g, '');
  else if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
  else t = t.replace(',', '.');
  return /^(\d+(\.\d{0,2})?|\.\d{1,2})$/.test(t) ? Math.round(Number(t) * 100) : null;
}
export const cent = (v) => leerMonto(v) ?? 0;
export const soles = (c) => 'S/ ' + (c / 100).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Inventario: lo que hay es la suma de los movimientos (entradas positivas, salidas negativas)
export const existencias = (movs) => movs.reduce((o, m) => { o[m.productoId] = (o[m.productoId] || 0) + m.cantidad; return o; }, {});
export const nivelStock = (hay, minimo = 2) => (hay <= 0 ? 'agotado' : hay <= minimo ? 'poco' : 'bien');
export const entero = (v) => (/^\d{1,6}$/.test(String(v ?? '').trim()) ? Number(v) : null);

// Reparte lo pagado entre los costos: cada pago cubre primero su atención y lo que sobra, lo más antiguo. Devuelve los que faltan cobrar.
export function pendientes(cargos, pagos) {
  const l = [...cargos].sort((a, b) => a.fecha.localeCompare(b.fecha) || (a.creado || '').localeCompare(b.creado || '')).map((c) => ({ ...c, falta: c.monto || 0 }));
  const cubrir = (c, m) => { const x = Math.min(m, c.falta); c.falta -= x; return m - x; };
  let sobra = 0;
  for (const p of pagos) {
    const suyo = l.find((c) => (p.atencionId && c.atencionId === p.atencionId) || (p.ventaId && c.ventaId === p.ventaId));
    sobra += suyo ? cubrir(suyo, p.monto || 0) : p.monto || 0;
  }
  for (const c of l) sobra = cubrir(c, sobra);
  return l.filter((c) => c.falta > 0);
}

export function saldo(cargos, pagos) {
  const debe = cargos.reduce((s, c) => s + (c.monto || 0), 0);
  const pagado = pagos.reduce((s, p) => s + (p.monto || 0), 0);
  return debe - pagado; // positivo: el paciente debe
}

// Fechas locales en formato AAAA-MM-DD
export function hoy(d = new Date()) {
  const z = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}
export function sumarDias(fecha, dias) {
  const [a, m, d] = fecha.split('-').map(Number);
  return hoy(new Date(a, m - 1, d + dias));
}
export function sumarMeses(fecha, meses) {
  const [a, m, d] = fecha.split('-').map(Number);
  const r = new Date(a, m - 1 + meses, 1);
  const ultimo = new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate();
  r.setDate(Math.min(d, ultimo));
  return hoy(r);
}
export function edad(nacimiento, ref = new Date()) {
  if (!nacimiento) return null;
  const [a, m, d] = nacimiento.split('-').map(Number);
  let e = ref.getFullYear() - a;
  if (ref.getMonth() + 1 < m || (ref.getMonth() + 1 === m && ref.getDate() < d)) e--;
  return e;
}

// Celular peruano a enlace de WhatsApp (lo envía una persona, nunca la app sola)
export function enlaceWhatsApp(celular, texto) {
  let n = String(celular || '').replace(/\D/g, '');
  if (n.length === 9 && n.startsWith('9')) n = '51' + n;
  if (n.length < 11) return null;
  return `https://wa.me/${n}?text=${encodeURIComponent(texto)}`;
}

// Paquete de sesiones: cuántas quedan y fecha sugerida de la siguiente
export function estadoPaquete(paq, sesionesHechas) {
  const usadas = sesionesHechas.length;
  const quedan = Math.max(0, paq.sesiones - usadas);
  const ultima = sesionesHechas.map((s) => s.fecha).sort().at(-1) || paq.inicio;
  const siguiente = quedan > 0 && paq.intervaloDias ? sumarDias(ultima, usadas ? paq.intervaloDias : 0) : null;
  return { usadas, quedan, terminado: quedan === 0, siguiente };
}

// ----- tipos de producto -----
// Se deduce del nombre lo que no tiene tipo puesto; gana la palabra que aparece primero («Plantillas de gel» son plantillas)
const TIPOS = [['Cremas', 'crema|unguento|pomada|balsamo|hidratante'], ['Talcos', 'talco|polvo'], ['Plantillas', 'plantilla|taloner'], ['Separadores y protectores', 'separador|protector|corrector|dedil|ortesis|almohadilla'], ['Aerosoles', 'spray|aerosol|desodorante'], ['Geles', 'gel'], ['Esmaltes', 'esmalte|laca|barniz'], ['Jabones', 'jabon|shampoo|champu'], ['Aceites', 'aceite'], ['Medias', 'media|calcet'], ['Limas y utensilios', 'lima|cortauna|alicate|piedra|escofina'], ['Curación', 'gasa|venda|parche|aposito|esparadrapo|alcohol|antiseptico']];
export const TIPOS_PRODUCTO = TIPOS.map(([n]) => n);
export function tipoProducto({ tipo, nombre = '' }) {
  if (tipo) return tipo;
  const t = nombre.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const l = TIPOS.map(([n, r]) => [n, t.search(new RegExp(`\\b(${r})`))]).filter(([, i]) => i >= 0).sort((a, b) => a[1] - b[1]);
  return l[0]?.[0] || 'Otros';
}
// [[tipo, productos]] en orden alfabético, con «Otros» al final; respeta el orden de la lista dentro de cada grupo
export function porTipo(lista) {
  const g = {};
  for (const x of lista) (g[tipoProducto(x)] ||= []).push(x);
  return Object.entries(g).sort(([a], [b]) => (a === 'Otros') - (b === 'Otros') || a.localeCompare(b, 'es'));
}

// ----- horario de atención -----
export const minutos = (h) => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
const aHora = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const seCruzan = (a, b) => minutos(a.hora) < minutos(b.hora) + (b.duracion || 30) && minutos(b.hora) < minutos(a.hora) + (a.duracion || 30);
// Turnos del centro; uno sin horas significa que no se atiende en ese turno
export const turnos = (c) => [['Mañana', c.manana1, c.manana2], ['Tarde', c.tarde1, c.tarde2]].filter(([, a, b]) => a && b).map(([nombre, de, a]) => ({ nombre, de, a }));
export const enHorario = (ts, hora, duracion = 30) => ts.some((t) => minutos(hora) >= minutos(t.de) && minutos(hora) + duracion <= minutos(t.a));
export function horasLibres(ts, citas, duracion = 30, desde = '00:00', paso = 30) {
  const ocupadas = citas.filter((c) => c.estado !== 'cancelada'), r = [];
  for (const t of ts) for (let m = minutos(t.de); m + duracion <= minutos(t.a); m += paso) {
    const x = { hora: aHora(m), duracion };
    if (x.hora >= desde && !ocupadas.some((c) => seCruzan(c, x))) r.push(x.hora);
  }
  return r;
}

// ----- cobro de cada atención -----
// Costo anotado de una atención: el que nació con ella o uno puesto a mano ese mismo día
export const costoDe = (a, cargos) => cargos.find((c) => c.atencionId === a.id) || cargos.find((c) => c.pacienteId === a.pacienteId && !c.atencionId && !c.ventaId && c.fecha === a.fecha);
// Atenciones que quedaron sin cobro anotado. Las sesiones siguientes de un paquete ya están pagadas en él
export const sinCobro = (atenciones, cargos) => atenciones.filter((a) => !a.sinCosto && !(a.sesion > 1) && !costoDe(a, cargos));

// ----- fecha de los pagos -----
// Nadie paga en el futuro: un pago con fecha posterior al día en que se anotó entró ese día. Devuelve la fecha correcta.
export function fechaCobro(p) {
  const anotado = p.creado ? hoy(new Date(p.creado)) : '';
  return anotado && p.fecha > anotado ? anotado : p.fecha;
}

// ----- recetas rápidas -----
// La app solo multiplica lo que el profesional escribió en su plantilla: no trae dosis propias.
export const listaAdulto = (m) => !!(m.mg > 0 && m.cada > 0);
export const listaNino = (m) => !!(m.mgkg > 0 && m.cadaNino > 0 && m.maxDia > 0);
export function medAdulto(m, dias) {
  const tomas = 24 / m.cada, dolor = m.grupo === 'dolor', n = dolor ? m.dias : dias;
  return { nombre: m.nombre, presentacion: `${m.forma === 'cápsula' ? 'Cápsulas' : 'Tabletas'} de ${m.mg} mg`, via: 'Oral', posologia: `1 ${m.forma} cada ${m.cada} horas${dolor ? ', solo si hay dolor' : ''}`, duracion: n ? `${dolor ? 'Máximo ' : ''}${n} ${n === 1 ? 'día' : 'días'}` : '', cantidad: n ? `${Math.ceil(tomas * n)} ${m.forma}s` : '' };
}
// Por toma y siempre hacia abajo, sin pasar el máximo diario de la plantilla
export function dosisNino(m, peso) {
  const dia = Math.min(peso * m.mgkg, m.maxDia), exacta = dia / (24 / m.cadaNino), conc = m.mg5ml > 0 ? m.mg5ml / 5 : 0;
  const ml = conc ? Math.floor(exacta / conc * 10 + 1e-6) / 10 : 0;
  return { mg: ml ? Math.round(ml * conc * 10) / 10 : Math.floor(exacta + 1e-6), ml, tope: peso * m.mgkg > m.maxDia };
}
export function medNino(m, peso, dias) {
  const d = dosisNino(m, peso), dolor = m.grupo === 'dolor', n = dolor ? m.dias : dias;
  return { nombre: m.nombre, presentacion: m.mg5ml > 0 ? `Suspensión de ${m.mg5ml} mg en 5 ml` : '', via: 'Oral', posologia: `${d.ml ? `${d.ml} ml (${d.mg} mg)` : `${d.mg} mg`} cada ${m.cadaNino} horas${dolor ? ', solo si hay dolor' : ''}`, duracion: n ? `${dolor ? 'Máximo ' : ''}${n} ${n === 1 ? 'día' : 'días'}` : '', cantidad: d.ml && n ? `${Math.ceil(d.ml * (24 / m.cadaNino) * n)} ml` : '' };
}
const plano = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
// Lo anotado en la ficha que choca con un medicamento; no reemplaza preguntar al paciente
export function avisosMed(nombre, a = {}) {
  const n = plano(nombre), ficha = plano(`${a.alergias || ''} ${a.otros || ''}`), r = [];
  if (n.length > 4 && ficha.includes(n.slice(0, 5))) r.push('anotado en su ficha como alergia o que le hace daño');
  if (/^cef/.test(n) && /penicil|amoxi|ampicil|cefa/.test(ficha) && !r.length) r.push('alergia anotada a un antibiótico parecido');
  if (/naprox|ibupro|diclof|ketor|melox/.test(n)) {
    if (/aine|aspirin|ibupro|diclof|naprox|ketor/.test(ficha) && !r.length) r.push('alergia anotada a un antiinflamatorio');
    if (/ulcera|gastritis|renal|rinon|embaraz|gestante/.test(ficha)) r.push('úlcera, riñón o embarazo en su ficha');
    if (a.anticoagulantes) r.push('toma anticoagulantes: riesgo de sangrado');
    if (a.hta) r.push('tiene hipertensión');
  }
  return r;
}
export const dosAntibioticos = (meds) => meds.some((m) => /clindamic/.test(plano(m.nombre))) && meds.some((m) => /cefal/.test(plano(m.nombre)));
// 1100 mg al día: máximo de mantenimiento de la ficha del naproxeno sódico (DailyMed)
export const excedeNaproxeno = (m) => /naproxeno/.test(plano(m.nombre)) && m.mg > 0 && m.cada > 0 && m.mg * 24 / m.cada > 1100;
