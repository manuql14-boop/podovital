// Procedimientos para el consentimiento informado. Son borradores: la especialista los revisa y edita en Más → Consentimientos.
// nota: recordatorio solo para la profesional (no sale en el documento).
export const PROCEDIMIENTOS_INICIALES = [
  { id: 'quiropodia', nombre: 'Quiropodia (podología clínica)', que: 'Corte y pulido de uñas, retiro de durezas y callos con instrumental estéril.', riesgos: 'pequeños cortes o sangrado leve, sensibilidad en la zona por unos días y que la dureza vuelva a formarse', alternativas: 'cuidado en casa, cambio de calzado o plantillas' },
  { id: 'encarnada', nombre: 'Uña encarnada (retiro de espícula)', que: 'Retiro del borde de uña que se clava en la piel, limpieza y curación.', riesgos: 'dolor, sangrado leve, infección y que la uña vuelva a encarnarse', alternativas: 'reeducación de la uña con ortonixia o tratamiento quirúrgico' },
  { id: 'matricectomia', nombre: 'Matricectomía parcial', cirugia: true, que: 'Retiro del borde de la uña y de la parte de la matriz que lo produce, para que ese borde no vuelva a crecer.', riesgos: 'dolor, sangrado, infección, secreción por algunas semanas, uña más angosta de forma permanente y que el borde vuelva a crecer', alternativas: 'retiro simple de la espícula u ortonixia, con mayor posibilidad de que se repita' },
  { id: 'verruga', nombre: 'Tratamiento de verruga plantar', que: 'Aplicación por sesiones de un tratamiento local para eliminar la verruga.', riesgos: 'dolor, ampolla o herida en la zona, infección, cambio de color o cicatriz y que la verruga reaparezca', alternativas: 'otros tratamientos locales, consulta con dermatología u observación' },
  { id: 'onicomicosis', nombre: 'Tratamiento de hongos en las uñas', que: 'Limpieza y rebajado de la uña por sesiones, junto con las medidas que se le indiquen.', riesgos: 'sensibilidad o sangrado leve al rebajar la uña, respuesta lenta e incompleta y que los hongos vuelvan', alternativas: 'tratamiento indicado por un médico o solo cuidado periódico' },
  { id: 'ortonixia', nombre: 'Ortonixia (corrección de la uña)', que: 'Colocación de un dispositivo sobre la uña para corregir poco a poco su curvatura.', riesgos: 'molestia o presión, que el dispositivo se despegue, daño leve de la uña y que la curvatura vuelva', alternativas: 'corte periódico, retiro de espícula o cirugía' },
  { id: 'exostosis', nombre: 'Exostosis subungueal', cirugia: true, que: 'Retiro del crecimiento de hueso que está debajo de la uña y limpieza de su base. Puede ser necesario retirar toda la uña o una parte.', riesgos: 'dolor, sangrado, infección de la piel o del hueso, uña deformada o que no vuelva a crecer normal, cicatriz, demora en cicatrizar y que la lesión reaparezca', alternativas: 'observación, calzado que no presione o evaluación por traumatología', nota: 'Confirma con radiografía antes de retirarla.' },
  { id: 'fibroqueratoma', nombre: 'Fibroqueratoma', cirugia: true, que: 'Retiro completo, desde su base, de una lesión benigna de la piel que se forma en el dedo o cerca de la uña.', riesgos: 'dolor, sangrado, infección, cicatriz, surco o deformidad de la uña y que la lesión reaparezca', alternativas: 'observación o evaluación por dermatología', nota: 'Envía la pieza a estudio de patología: puede parecerse a otras lesiones.' },
  { id: 'koenen', nombre: 'Tumor de Koenen (fibroma periungueal)', cirugia: true, que: 'Retiro de uno o más fibromas benignos que crecen alrededor o debajo de la uña.', riesgos: 'dolor, sangrado, infección, cicatriz, daño permanente de la uña y una posibilidad alta de que vuelvan a salir', alternativas: 'observación o tratamiento por dermatología', nota: 'Se asocia a esclerosis tuberosa: si no está estudiado, deriva a evaluación médica. Envía la pieza a patología.' },
];

const minus = (t) => t.charAt(0).toLowerCase() + t.slice(1).replace(/\.\s*$/, '');
const frase = (t) => t.trim().replace(/\.?\s*$/, '.');
const edadMenor = (e) => e != null && e < 18;
// Lo que pide la NTS 139-MINSA/2018 (numeral 16) y todavía no tiene el procedimiento
export const faltantes = (x) => [['que', 'descripción'], ['riesgos', 'riesgos'], ['medicamentos', 'efectos de los medicamentos'], ['pronostico', 'pronóstico'], ['recomendaciones', 'recomendaciones posteriores']].filter(([k]) => !x[k]?.trim()).map(([, n]) => n);

// Texto del documento para uno o varios procedimientos. Las líneas en mayúsculas son títulos.
export function textoConsentimiento({ centro: c, paciente: p, edad, procedimientos, zona = '', firmante = '', dniFirmante = '', parentesco = '' }) {
  const a = p.antecedentes || {}, menor = edadMenor(edad), varios = procedimientos.length > 1;
  const quien = c.especialista ? `${c.especialista}${c.colegiatura ? ` (${c.colegiatura})` : ''}, de ${c.nombre},` : `el/la profesional responsable de ${c.nombre}`;
  const conDni = (n, d) => `${n || '______________________________'}, con DNI N.º ${d || '______________'}`;
  const representa = menor || parentesco;
  const vinculo = parentesco ? `en calidad de ${parentesco.toLowerCase()}` : 'en calidad de madre, padre o tutor legal';
  const declarante = representa
    ? `Yo, ${conDni(firmante === p.nombre ? '' : firmante, firmante === p.nombre ? '' : dniFirmante)}, ${vinculo} ${menor ? 'del/de la menor de edad ' : 'de '}${p.nombre}${p.dni ? `, con DNI N.º ${p.dni}` : ''}, de manera libre y voluntaria declaro que ${quien} me informó en términos sencillos sobre lo siguiente:`
    : `Yo, ${conDni(p.nombre, p.dni)}, de manera libre y voluntaria declaro que ${quien} me informó en términos sencillos sobre lo siguiente:`;
  const bloques = procedimientos.map((x) => [
    `PROCEDIMIENTO: ${x.nombre}`,
    zona && `Zona: ${zona}.`,
    x.que?.trim() && `Descripción: ${frase(x.que)}`,
    x.objetivo?.trim() && `Objetivo y beneficios esperados: ${frase(x.objetivo)}`,
    `Riesgos y posibles complicaciones: ${minus(x.riesgos || 'dolor o molestia temporal, sangrado leve, infección, inflamación y que el problema vuelva a aparecer')}.`,
    x.medicamentos?.trim() && `Medicamentos previstos y sus efectos adversos: ${frase(x.medicamentos)}`,
    `Alternativas: ${minus(x.alternativas || 'las que me explicaron')}. También puedo decidir no tratarme, con la posibilidad de que el problema continúe o empeore.`,
    x.pronostico?.trim() && `Pronóstico: ${frase(x.pronostico)}`,
    x.recomendaciones?.trim() && `Recomendaciones posteriores: ${frase(x.recomendaciones)}`,
  ].filter(Boolean).join('\n'));
  const propios = [a.diabetes && 'diabetes', a.circulacion && 'problemas de circulación', a.anticoagulantes && 'uso de anticoagulantes'].filter(Boolean);
  const condiciones = [
    propios.length && `En ${representa ? 'su' : 'mi'} caso, por ${propios.join(', ')}, puede haber más riesgo de ${[a.anticoagulantes && 'sangrado', (a.diabetes || a.circulacion) && 'infección y demora en cicatrizar'].filter(Boolean).join(', ')}.`,
    a.alergias && `Alergias informadas: ${frase(a.alergias)}`,
    a.medicacion && `Medicación actual informada: ${frase(a.medicacion)}`,
  ].filter(Boolean).join('\n');
  return [
    declarante, ...bloques,
    condiciones && `CONDICIONES PARTICULARES DEL PACIENTE\n${condiciones}`,
    `DECLARACIONES\n1. Informé las enfermedades, alergias y medicamentos conocidos.\n2. Pude hacer preguntas y fueron respondidas con claridad.\n3. Comprendo que no se me puede garantizar un resultado.\n4. Sé que puedo negarme, o retirar esta autorización en cualquier momento antes de que se realice, sin que ello afecte mi atención.`,
    `AUTORIZACIÓN\nAutorizo que se realice${varios ? 'n los procedimientos indicados' : ' el procedimiento indicado'}, y el registro de los datos de salud y fotografías en la historia clínica de ${c.nombre}, solo para la atención.`,
  ].filter(Boolean).join('\n\n');
}

// Pedido a la IA: solo describe el procedimiento, nunca al paciente
export function pedidoIA(descripcion) {
  return `Busca en internet información actual y confiable sobre este procedimiento podológico y redacta con ella el contenido de un consentimiento informado para Perú.

PROCEDIMIENTO DESCRITO POR LA ESPECIALISTA:
${descripcion}

FUENTES: usa guías clínicas, sociedades profesionales, revistas científicas, hospitales o ministerios de salud. No uses foros, tiendas ni publicidad. Incluye solo páginas que hayas abierto de verdad.

ESTILO: español formal y claro que entienda un paciente sin estudios de salud; explica los términos técnicos; frases completas, sin viñetas ni negritas ni marcas de cita dentro del texto. No escribas nombres de personas. No indiques dosis. No prometas resultados. No inventes porcentajes: pon una cifra solo si está en una de las fuentes. Respeta la técnica que describió la especialista; si falta un dato importante, dilo en "nota".

Responde con un JSON con estas claves, todas de texto salvo las indicadas:
"nombre": nombre formal y corto del procedimiento
"que": en qué consiste, paso a paso, en términos sencillos
"objetivo": para qué se hace y qué beneficio se espera
"riesgos": riesgos reales y potenciales, primero los frecuentes y luego los poco frecuentes pero serios, en una sola lista separada por comas
"medicamentos": efectos adversos posibles de la anestesia, antibióticos, analgésicos u otros productos que se usarían, sin dosis; si no se usa ninguno, "no se prevé usar medicamentos"
"alternativas": otras opciones de tratamiento
"pronostico": evolución esperada y posibilidad de que reaparezca
"recomendaciones": cuidados posteriores y signos de alarma por los que debe volver o acudir a emergencia
"cirugia": true o false
"nota": recordatorio solo para la especialista (estudios previos, cuándo derivar, dudas o datos que faltan)
"fuentes": lista de objetos con "titulo" y "url"`;
}
