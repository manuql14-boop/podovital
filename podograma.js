// Podograma: dibujo de las plantas de los pies donde se tocan los hallazgos.
export const HALLAZGOS = [
  { id: 'hiperqueratosis', nombre: 'Hiperqueratosis', color: '#E0A100' },
  { id: 'heloma', nombre: 'Heloma (callo)', color: '#B45309' },
  { id: 'onicomicosis', nombre: 'Onicomicosis', color: '#65A30D' },
  { id: 'onicocriptosis', nombre: 'Uña encarnada', color: '#DC2626' },
  { id: 'verruga', nombre: 'Verruga plantar', color: '#7C3AED' },
  { id: 'ulcera', nombre: 'Úlcera / herida', color: '#991B1B' },
  { id: 'fisura', nombre: 'Fisura / grieta', color: '#0E7490' },
  { id: 'ampolla', nombre: 'Ampolla', color: '#2563EB' },
  { id: 'deformidad', nombre: 'Deformidad (hallux, garra)', color: '#475569' },
  { id: 'dolor', nombre: 'Zona de dolor', color: '#EA580C' },
  { id: 'exostosis', nombre: 'Exostosis', color: '#0F766E' },
  { id: 'tumor', nombre: 'Fibroma o fibroqueratoma', color: '#BE185D' },
  { id: 'paroniquia', nombre: 'Infección alrededor de la uña', color: '#C2410C' },
  { id: 'otro', nombre: 'Otro', color: '#111827' },
];
export const hallazgo = (id) => HALLAZGOS.find((h) => h.id === id) || HALLAZGOS.at(-1);

// Pie derecho en vista plantar, dedo gordo hacia el centro (a la izquierda del dibujo).
const PLANTA = 'M60 256 C42 256 30 242 30 220 C30 198 40 184 42 164 C44 146 30 128 26 104 C22 80 36 54 62 52 C86 50 106 60 108 80 C110 100 100 120 98 146 C96 172 96 196 94 220 C92 244 80 256 60 256 Z';
const DEDOS = [[38, 31, 13, 17], [60, 22, 8.5, 10], [76, 24, 8, 9.5], [90, 30, 7, 8.5], [102, 40, 6, 7.5]];
function pie() {
  return `<path d="${PLANTA}"/>` + DEDOS.map(([x, y, rx, ry]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>`).join('');
}

// marcas: [{pie:'der'|'izq', x, y, tipo, nota}]
export function dibujar(marcas = [], { editable = false } = {}) {
  const puntos = marcas.map((m, i) => {
    if (m.p) return ''; // las del modelo 3D se dibujan aparte
    const h = hallazgo(m.tipo);
    return `<g class="marca" data-i="${i}"><circle cx="${m.x}" cy="${m.y}" r="7" fill="${h.color}" stroke="#fff" stroke-width="2"/><text x="${m.x}" y="${m.y + 3}" text-anchor="middle" font-size="8" fill="#fff" font-weight="700">${i + 1}</text></g>`;
  }).join('');
  return `<svg class="podograma${editable ? ' editable' : ''}" viewBox="0 0 290 290" role="img" aria-label="Podograma, vista plantar">
    <g class="pies" fill="#FFF1E6" stroke="#E8762A" stroke-width="2">
      <g transform="translate(140,10) scale(-1,1)">${pie()}</g>
      <g transform="translate(150,10)">${pie()}</g>
    </g>
    <text x="145" y="10" text-anchor="middle" class="rotulo">Vista plantar</text>
    <text x="70" y="286" text-anchor="middle" class="rotulo">Izquierdo</text>
    <text x="220" y="286" text-anchor="middle" class="rotulo">Derecho</text>
    ${puntos}
  </svg>`;
}

// Convierte un toque en la pantalla a coordenadas del dibujo
export function puntoDelToque(svg, evento) {
  const p = svg.createSVGPoint();
  p.x = evento.clientX; p.y = evento.clientY;
  const r = p.matrixTransform(svg.getScreenCTM().inverse());
  return { x: Math.round(r.x), y: Math.round(r.y), pie: r.x < 145 ? 'izq' : 'der' };
}
