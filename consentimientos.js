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
const edadMenor = (e) => e != null && e < 18;

// Texto del documento para uno o varios procedimientos
export function textoConsentimiento({ centro: c, paciente: p, edad, procedimientos, zona = '' }) {
  const a = p.antecedentes || {};
  const quien = c.especialista ? `${c.especialista}${c.colegiatura ? ` (${c.colegiatura})` : ''}, de ${c.nombre},` : `El/la podólogo(a) de ${c.nombre}`;
  const bloques = procedimientos.map((x) => [
    `PROCEDIMIENTO: ${x.nombre}${zona ? `. Zona: ${zona}` : ''}.`,
    x.que && `En qué consiste: ${x.que.replace(/\.?\s*$/, '.')}`,
    `Riesgos: ${minus(x.riesgos || 'dolor o molestia temporal, sangrado leve, infección, inflamación y que el problema vuelva a aparecer')}.`,
    `Alternativas: ${minus(x.alternativas || 'las que me explicaron')}, o no tratarme, con la posibilidad de que el problema continúe o empeore.`,
  ].filter(Boolean).join('\n'));
  const propios = [a.diabetes && 'diabetes', a.circulacion && 'problemas de circulación', a.anticoagulantes && 'uso de anticoagulantes'].filter(Boolean);
  return [
    edadMenor(edad)
      ? `Autorizo la atención del paciente menor de edad ${p.nombre}${p.dni ? `, con DNI ${p.dni}` : ''}, de quien soy madre, padre o tutor legal.`
      : `Yo, ${p.nombre}${p.dni ? `, con DNI ${p.dni}` : ''}, declaro lo siguiente.`,
    `${quien} me explicó en palabras sencillas lo que se va a realizar:`,
    ...bloques,
    propios.length ? `En ${edadMenor(edad) ? 'su' : 'mi'} caso, por ${propios.join(', ')}, puede haber más riesgo de ${[a.anticoagulantes && 'sangrado', (a.diabetes || a.circulacion) && 'infección y demora en cicatrizar'].filter(Boolean).join(', ')}.` : '',
    `Informé las enfermedades, alergias y medicamentos conocidos${a.alergias ? ` (alergias: ${a.alergias})` : ''}. Pude hacer preguntas y me las respondieron.`,
    `Autorizo ${procedimientos.length > 1 ? 'los procedimientos indicados' : 'el procedimiento indicado'} y el registro de los datos de salud y fotografías en la historia clínica de ${c.nombre}, solo para la atención. Sé que puedo retirar esta autorización en cualquier momento antes de que se realice.`,
  ].filter(Boolean).join('\n\n');
}
