// Base de datos local en el celular (IndexedDB). Nada sale del teléfono.
const NOMBRE = 'podovital';
const VERSION = 3; // 2: recetas. 3: productos y stock
export const TABLAS = ['pacientes', 'citas', 'atenciones', 'evaluaciones', 'fotos', 'paquetes',
  'cargos', 'pagos', 'gastos', 'servicios', 'consentimientos', 'recetas', 'productos', 'stock', 'ajustes'];

let conexion;
function abrir() {
  if (conexion) return conexion;
  conexion = new Promise((ok, mal) => {
    const pet = indexedDB.open(NOMBRE, VERSION);
    pet.onupgradeneeded = () => {
      const db = pet.result;
      for (const t of TABLAS) {
        if (db.objectStoreNames.contains(t)) continue;
        const s = db.createObjectStore(t, { keyPath: 'id' });
        if (!['servicios', 'ajustes', 'gastos', 'productos', 'stock'].includes(t)) s.createIndex('pacienteId', 'pacienteId');
        if (t === 'citas') s.createIndex('fecha', 'fecha');
      }
    };
    pet.onblocked = () => alert('Cierra las otras ventanas de PodoVital para terminar de actualizar.');
    pet.onsuccess = () => { pet.result.onversionchange = () => { pet.result.close(); location.reload(); }; ok(pet.result); };
    pet.onerror = () => mal(pet.error);
  });
  return conexion;
}

function req(p) { return new Promise((ok, mal) => { p.onsuccess = () => ok(p.result); p.onerror = () => mal(p.error); }); }
async function tienda(t, modo = 'readonly') { return (await abrir()).transaction(t, modo).objectStore(t); }

export const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export async function todos(t) { return req((await tienda(t)).getAll()); }
export async function uno(t, id) { return id ? req((await tienda(t)).get(id)) : undefined; }
export async function dePaciente(t, pacienteId) { return req((await tienda(t)).index('pacienteId').getAll(pacienteId)); }
export async function citasDe(fecha) { return req((await tienda('citas')).index('fecha').getAll(fecha)); }
export async function guardar(t, obj) {
  if (!obj.id) obj.id = nuevoId();
  if (!obj.creado) obj.creado = new Date().toISOString();
  await req((await tienda(t, 'readwrite')).put(obj));
  return obj;
}
// Solo para datos no clínicos (citas, gastos, servicios). Lo clínico no se borra.
export async function borrar(t, id) { return req((await tienda(t, 'readwrite')).delete(id)); }

export async function ajuste(clave, valor) {
  if (valor === undefined) return (await uno('ajustes', clave))?.valor;
  await guardar('ajustes', { id: clave, valor });
}

// ---- Copia de seguridad: un archivo .json con todo (las fotos van dentro) ----
const aTexto = (blob) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob); });
const aBlob = async (url) => (await fetch(url)).blob();

export async function exportar() {
  const datos = { app: 'PodoVital', version: VERSION, fecha: new Date().toISOString(), tablas: {} };
  for (const t of TABLAS) {
    const filas = await todos(t);
    if (t === 'fotos') for (const f of filas) f.blob = await aTexto(f.blob);
    datos.tablas[t] = t === 'ajustes' ? filas.filter((a) => !a.id.startsWith('ia')) : filas; // la clave de IA no sale del celular
  }
  const json = new Blob([JSON.stringify(datos)], { type: 'application/json' });
  if (typeof CompressionStream === 'undefined') return json;
  // Comprimida con gzip: ocupa mucho menos
  return new Response(json.stream().pipeThrough(new CompressionStream('gzip'))).blob().then((b) => new Blob([b], { type: 'application/gzip' }));
}

// Lee una copia, comprimida o no
export async function leerCopia(archivo) {
  const cab = new Uint8Array(await archivo.slice(0, 2).arrayBuffer());
  if (cab[0] === 0x1f && cab[1] === 0x8b) {
    if (typeof DecompressionStream === 'undefined') throw new Error('Este navegador no puede abrir copias comprimidas. Actualiza Chrome o Safari.');
    return new Response(archivo.stream().pipeThrough(new DecompressionStream('gzip'))).text();
  }
  return archivo.text();
}

export async function hayPacientes() { return (await todos('pacientes')).length > 0; }

// Recupera una copia. Comprueba el archivo antes de tocar nada.
export async function importar(texto, { reemplazar = false } = {}) {
  let datos;
  try { datos = JSON.parse(texto); } catch { throw new Error('El archivo no es una copia de PodoVital.'); }
  if (datos?.app !== 'PodoVital' || !datos.tablas?.pacientes) throw new Error('El archivo no es una copia de PodoVital.');
  if (!reemplazar && await hayPacientes()) throw new Error('El celular ya tiene pacientes. Confirma que quieres reemplazarlos.');
  for (const f of datos.tablas.fotos || []) f.blob = await aBlob(f.blob);
  const conservar = (await todos('ajustes')).filter((a) => a.id.startsWith('ia'));
  datos.tablas.ajustes = [...(datos.tablas.ajustes || []).filter((a) => !a.id.startsWith('ia')), ...conservar];
  const db = await abrir();
  const tx = db.transaction(TABLAS, 'readwrite');
  for (const t of TABLAS) {
    const s = tx.objectStore(t);
    s.clear();
    for (const fila of datos.tablas[t] || []) s.put(fila);
  }
  await new Promise((ok, mal) => { tx.oncomplete = ok; tx.onerror = () => mal(tx.error); });
  return datos.tablas.pacientes.length;
}
