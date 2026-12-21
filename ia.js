// Inteligencia artificial con Gemini (Google AI Studio). La clave vive solo en el celular.
// Antes de enviar, los pacientes se convierten en "Paciente 1, 2..." y no salen DNI, celular, dirección ni fecha de nacimiento.
import * as db from './db.js';

const URL_API = 'https://generativelanguage.googleapis.com/v1beta';
const MODELO_INICIAL = 'gemini-flash-latest';

export const REGLAS = `Eres el asistente de PodoVital, un centro de podología y biomecánica en Perú atendido por una sola especialista.
Responde en español, breve y claro, como una colega de apoyo.
Usa solo los datos que se te dan; si algo no está en los datos, dilo. Nunca inventes pacientes, citas, montos ni resultados.
Los pacientes vienen como "Paciente N": usa exactamente esos rótulos.
No indiques dosis de medicamentos ni recetas. No des un diagnóstico definitivo: ofrece posibilidades y opciones, con la guía o fuente en la que te basas (por ejemplo IWGDF para pie diabético), y señala signos de alarma que requieran derivar a medicina.
La especialista revisa y decide siempre. Montos en soles (S/).`;

export async function clave() { return db.ajuste('iaClave'); }
// 'plan': la especialista copia la consulta a su app de Gemini y pega la respuesta (usa su suscripción, sin API ni pagos).
// 'clave': la app consulta sola con una clave de Google AI Studio.
export async function modo() { return (await db.ajuste('iaModo')) === 'clave' ? 'clave' : 'plan'; }
let puente; // lo pone app.js: muestra la consulta y devuelve la respuesta pegada
export function usarPuente(f) { puente = f; }
export function textoParaPlan(mensajes, sistema, json) {
  const previos = mensajes.slice(0, -1).map((m) => `${m.rol === 'user' ? 'Especialista' : 'Asistente'}: ${m.texto}`).join('\n\n');
  return `${sistema}${previos ? `\n\nCONVERSACIÓN ANTERIOR:\n${previos}` : ''}\n\nCONSULTA:\n${mensajes.at(-1).texto}${json ? '\n\nResponde solo con el JSON, dentro de un bloque de código.' : ''}`;
}

// ---------- anonimizar ----------
export function crearAlias(pacientes) {
  const porId = {}, porAlias = {};
  pacientes.forEach((p, i) => { const a = `Paciente ${i + 1}`; porId[p.id] = a; porAlias[a] = p; });
  return {
    de: (id) => porId[id] || 'Paciente ?',
    // cambia los nombres escritos por el usuario por su rótulo
    ocultar(texto) {
      let t = texto;
      for (const p of [...pacientes].sort((a, b) => b.nombre.length - a.nombre.length)) {
        const partes = p.nombre.split(/\s+/).filter((x) => x.length > 2);
        const nombres = [p.nombre, partes.slice(0, 2).join(' ')].filter((x) => x.includes(' '));
        for (const n of nombres) t = t.replace(new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), porId[p.id]);
      }
      return t.replace(/\b\d{8}\b/g, '[DNI]').replace(/\b9\d{2}\s?\d{3}\s?\d{3}\b/g, '[celular]');
    },
    // vuelve a poner los nombres en la respuesta, solo en el celular
    mostrar(texto) { return texto.replace(/Paciente (\d+)/g, (m) => porAlias[m]?.nombre || m); },
  };
}

// ---------- llamada ----------
async function pedir(modelo, cuerpo, k) {
  const r = await fetch(`${URL_API}/models/${modelo}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': k },
    body: JSON.stringify(cuerpo),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error?.message || `Error ${r.status}`); e.status = r.status; throw e; }
  const texto = (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').trim();
  if (!texto) throw new Error(j.promptFeedback?.blockReason ? 'La IA no quiso responder a esto.' : 'La IA no devolvió texto.');
  return texto;
}

// Busca un modelo Flash disponible si el alias no existe
async function elegirModelo(k) {
  const r = await fetch(`${URL_API}/models?pageSize=200`, { headers: { 'x-goog-api-key': k } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error?.message || `Error ${r.status}`);
  const ok = (j.models || []).filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
    .map((m) => m.name.replace(/^models\//, ''))
    .filter((n) => /flash/.test(n) && !/(image|tts|live|audio|embed|thinking|exp)/.test(n));
  const estables = ok.filter((n) => !/preview/.test(n));
  const lista = (estables.length ? estables : ok).sort((a, b) => b.localeCompare(a, 'en', { numeric: true }));
  const sinLite = lista.filter((n) => !/lite/.test(n));
  if (!lista.length) throw new Error('Tu clave no tiene modelos Gemini Flash disponibles.');
  return sinLite[0] || lista[0];
}

// mensajes: [{ rol: 'user'|'model', texto }]
export async function preguntar(mensajes, { sistema = REGLAS, json = false, buscar = false } = {}) {
  if ((await modo()) === 'plan') {
    const t = await puente(textoParaPlan(mensajes, sistema, json));
    if (!t?.trim()) throw new Error('Consulta cancelada: no se pegó ninguna respuesta.');
    return t.trim();
  }
  const k = await clave();
  if (!k) throw new Error('Primero pega tu clave de Gemini en Más → Inteligencia artificial.');
  if (!navigator.onLine) throw new Error('La IA necesita internet. El resto de la app sigue funcionando sin conexión.');
  const cuerpo = {
    systemInstruction: { parts: [{ text: sistema }] },
    contents: mensajes.map((m) => ({ role: m.rol, parts: [{ text: m.texto }] })),
    // con búsqueda no se puede forzar el formato JSON: se pide en el texto
    ...(buscar ? { tools: [{ google_search: {} }] } : { generationConfig: json ? { responseMimeType: 'application/json' } : {} }),
  };
  let modelo = (await db.ajuste('iaModelo')) || MODELO_INICIAL;
  let texto;
  try { texto = await pedir(modelo, cuerpo, k); } catch (e) {
    if (![400, 404].includes(e.status) || /api key/i.test(e.message)) throw traducir(e);
    modelo = await elegirModelo(k).catch((x) => { throw traducir(x); });
    texto = await pedir(modelo, cuerpo, k).catch((x) => { throw traducir(x); });
  }
  await db.ajuste('iaModelo', modelo);
  await db.ajuste('iaUsos', ((await db.ajuste('iaUsos')) || 0) + 1);
  return texto;
}

function traducir(e) {
  if (/api key|API_KEY/i.test(e.message) || e.status === 401 || e.status === 403) return new Error('La clave de Gemini no es válida o no tiene permiso. Revísala en Más → Inteligencia artificial.');
  if (e.status === 402 || /prepay|prepaid|billing|credits? (are|is) depleted|payment/i.test(e.message)) return new Error('Google pide un pago para esta clave porque su proyecto está en modo prepago. No hace falta pagar: en Más → Inteligencia artificial elige «Mi plan de Gemini».');
  if (e.status === 429) return new Error('Llegaste al límite de consultas gratis de Gemini por ahora. Espera un rato e intenta de nuevo.');
  if (e instanceof TypeError) return new Error('No se pudo conectar con Gemini. Revisa tu internet.');
  return e;
}

export function leerJSON(texto) {
  texto = texto.replace(/\s*\[cite[^\]]*\]/g, '');
  const limpio = texto.slice(texto.indexOf('{'), texto.lastIndexOf('}') + 1); // ignora comillas o texto alrededor
  try { return JSON.parse(limpio); } catch { return null; }
}
