// ⚠️ GENERADO por scripts/sync-presets.js — NO EDITAR A MANO.
// Fuente única de verdad: C:/Yo/Eleva/seo/sistema-componentes/src/layouts/presetsPersonalidad.js
// Se regenera en cada "npm run dev" / "npm run build" (ver package.json).
// Si necesitas cambiar un preset, edita el origen, nunca esta copia.

// presetsPersonalidad.js
// Módulo 12, §4.2: "preset de personalidad — combinación coherente de radio de
// bordes, sombra y espaciado... derivada de la misma clasificación visual" que
// decide la pareja tipográfica (agente-marca/src/libreriaFuentes.js).
//
// ÚNICA fuente de verdad de los identificadores válidos de preset_personalidad
// en todo el sistema — BaseLayout.astro importa esto mismo, así que el agente
// de marca y el layout nunca pueden desincronizarse en los nombres (mismo
// principio ya aplicado a design_tokens: una sola fuente, nunca dos copias).
//
// Si el agente de marca (agente-marca/src/libreriaFuentes.js) añade una
// categoría tipográfica nueva, su identificador tiene que añadirse aquí
// también — son las dos mitades del mismo mapeo de clasificación visual.

export const PRESETS_PERSONALIDAD = {
  'calido-artesanal': {
    radioBordes: '10px',
    sombra: '0 4px 12px rgba(0, 0, 0, 0.12)',
    espaciadoBase: '1.15rem',
  },
  'moderno-minimal': {
    radioBordes: '2px',
    sombra: '0 1px 2px rgba(0, 0, 0, 0.06)',
    espaciadoBase: '1rem',
  },
  'elegante-clasico': {
    radioBordes: '0px',
    sombra: '0 2px 8px rgba(0, 0, 0, 0.08)',
    espaciadoBase: '1.25rem',
  },
  'urbano-desenfadado': {
    radioBordes: '16px',
    sombra: '0 6px 16px rgba(0, 0, 0, 0.16)',
    espaciadoBase: '0.9rem',
  },
  'premium-lujo': {
    radioBordes: '1px',
    sombra: '0 3px 10px rgba(0, 0, 0, 0.10)',
    espaciadoBase: '1.4rem',
  },
  'natural-organico': {
    radioBordes: '20px',
    sombra: '0 4px 14px rgba(0, 0, 0, 0.10)',
    espaciadoBase: '1.1rem',
  },
};

/**
 * Resuelve un identificador de preset a sus valores CSS concretos.
 * Devuelve null si el identificador no existe en la tabla — quien lo consuma
 * (BaseLayout) debe caer entonces al fallback neutro de tokens.css, nunca
 * inventar un valor intermedio (Constitución §6.1, §8).
 */
export function resolverPreset(identificador) {
  return PRESETS_PERSONALIDAD[identificador] ?? null;
}
