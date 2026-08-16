// src/libreriaFuentes.js
//
// Módulo 12, §4.2: librería curada de fuentes con licencia libre (Google
// Fonts, todas SIL Open Font License) — nunca clonación de la fuente exacta
// del logo, solo selección dentro de esta tabla cerrada.
//
// Las claves son EXACTAMENTE los 6 identificadores de PRESETS_PERSONALIDAD
// (src/presetsPersonalidad.js, generado desde sistema-componentes/) — así la
// categoría tipográfica que razona Gemini y el preset_personalidad que
// confirma resolverPresetPersonalidad quedan siempre coherentes entre sí.

export const LIBRERIA_FUENTES = {
  'calido-artesanal': {
    fuente_titulares: 'Amatic SC',
    fuente_texto: 'Nunito',
    nota: 'Trazo con carácter manual (rótulo pintado a mano) + texto cálido y muy legible.',
  },
  'moderno-minimal': {
    fuente_titulares: 'Inter',
    fuente_texto: 'Inter',
    nota: 'Geométrica, neutra, sin adornos — misma familia en titulares y texto para máxima limpieza.',
  },
  'elegante-clasico': {
    fuente_titulares: 'Playfair Display',
    fuente_texto: 'Lora',
    nota: 'Serif de alto contraste para titulares + serif de lectura para texto — registro editorial clásico.',
  },
  'urbano-desenfadado': {
    fuente_titulares: 'Poppins',
    fuente_texto: 'Work Sans',
    nota: 'Geométrica redondeada con energía + texto sans neutro para no competir.',
  },
  'premium-lujo': {
    fuente_titulares: 'Cormorant Garamond',
    fuente_texto: 'Montserrat',
    nota: 'Serif estilizada y fina (joyería, alta gama) + sans geométrica sobria para el cuerpo.',
  },
  'natural-organico': {
    fuente_titulares: 'Fraunces',
    fuente_texto: 'Karla',
    nota: 'Serif contemporánea con trazo orgánico + sans cálida y de bajo contraste.',
  },
};

/**
 * @param {string} identificador uno de los 6 de PRESETS_PERSONALIDAD.
 * @returns {{ fuente_titulares: string, fuente_texto: string } | null}
 */
export function resolverParejaTipografica(identificador) {
  const entrada = LIBRERIA_FUENTES[identificador];
  if (!entrada) return null;
  const { fuente_titulares, fuente_texto } = entrada;
  return { fuente_titulares, fuente_texto };
}
