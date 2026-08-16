// src/extraerPaleta.js
//
// Módulo 12, §4.1: extracción de color dominante y de acento del logo y las
// fotos — análisis de color ESTÁNDAR sobre los píxeles reales de la imagen,
// nunca generativo (nunca se le pide a un modelo que "invente" una paleta).
//
// node-vibrant hace cuantización de color real (algoritmo MMCQ) y devuelve
// hasta 6 swatches con nombre fijo (Vibrant, Muted, DarkVibrant, DarkMuted,
// LightVibrant, LightMuted) — de ahí sale la paleta que la tool le entrega al
// modelo para que él (no nosotros) decida cuáles son primario/secundario.

import { Vibrant } from 'node-vibrant/node';

/**
 * @param {string} imagenUrl URL del logo o de una foto del negocio.
 * @returns {Promise<{ nombre: string, hex: string, poblacion: number }[]>}
 *   Hasta 4 colores en hex, ordenados por población de píxeles (más
 *   representativo primero). Array vacío si la imagen no se pudo procesar —
 *   el agente debe razonar sobre eso, nunca se rellena con un color inventado.
 */
export async function extraerPaleta(imagenUrl) {
  let paleta;
  try {
    paleta = await Vibrant.from(imagenUrl).getPalette();
  } catch (error) {
    return {
      colores: [],
      error: `No se pudo analizar la imagen (${error.message}) — no hay base fiable para extraer color de aquí.`,
    };
  }

  const colores = Object.entries(paleta)
    .filter(([, swatch]) => swatch !== null)
    .map(([nombre, swatch]) => ({
      nombre,
      hex: swatch.hex,
      poblacion: swatch.population,
    }))
    .sort((a, b) => b.poblacion - a.poblacion)
    .slice(0, 4);

  return { colores, error: null };
}
