// src/validarContraste.js
//
// Módulo 12, §4.3: ningún color final se escribe en design_tokens sin cumplir
// WCAG AA (ratio >= 4.5:1) contra el fondo en el que se usa. Fórmula real de
// luminancia relativa (WCAG 2.x, no una aproximación tipo "brillo percibido").
// https://www.w3.org/TR/WCAG21/#dfn-relative-luminance
//
// Si falla, se sugiere el mismo color con la luminosidad (L de HSL) ajustada
// manteniendo tono (H) y saturación (S) — nunca se sustituye por un color
// genérico distinto. El bucle de reintento lo gestiona el propio agente
// (maxSteps de streamText), esta función solo calcula y sugiere.

const MINIMO_WCAG_AA = 4.5;

function hexARgb(hex) {
  const limpio = hex.replace('#', '');
  const normalizado =
    limpio.length === 3
      ? limpio.split('').map((c) => c + c).join('')
      : limpio;
  const entero = parseInt(normalizado, 16);
  return {
    r: (entero >> 16) & 255,
    g: (entero >> 8) & 255,
    b: entero & 255,
  };
}

function rgbAHex({ r, g, b }) {
  const componente = (n) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, '0');
  return `#${componente(r)}${componente(g)}${componente(b)}`;
}

// Luminancia relativa WCAG: cada canal se pasa a espacio lineal (sRGB -> linear)
// antes de aplicar los pesos de percepción humana (0.2126/0.7152/0.0722).
function luminanciaRelativa({ r, g, b }) {
  const linealizar = (canal) => {
    const c = canal / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  const R = linealizar(r);
  const G = linealizar(g);
  const B = linealizar(b);
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
}

function ratioContraste(colorA, colorB) {
  const lA = luminanciaRelativa(hexARgb(colorA));
  const lB = luminanciaRelativa(hexARgb(colorB));
  const claro = Math.max(lA, lB);
  const oscuro = Math.min(lA, lB);
  return (claro + 0.05) / (oscuro + 0.05);
}

function rgbAHsl({ r, g, b }) {
  const R = r / 255, G = g / 255, B = b / 255;
  const max = Math.max(R, G, B), min = Math.min(R, G, B);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  switch (max) {
    case R: h = (G - B) / d + (G < B ? 6 : 0); break;
    case G: h = (B - R) / d + 2; break;
    default: h = (R - G) / d + 4; break;
  }
  return { h: h / 6, s, l };
}

function hslARgb({ h, s, l }) {
  if (s === 0) {
    const v = Math.round(l * 255);
    return { r: v, g: v, b: v };
  }
  const hue2rgb = (p, q, t) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return {
    r: Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    g: Math.round(hue2rgb(p, q, h) * 255),
    b: Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
  };
}

/**
 * Busca, manteniendo tono y saturación, la luminosidad más cercana a la
 * original que sí cumple el ratio mínimo contra colorFijo. Prueba tanto
 * oscurecer como aclarar y se queda con el ajuste que cambia menos el color.
 */
function sugerirAjuste(colorAAjustar, colorFijo) {
  const hsl = rgbAHsl(hexARgb(colorAAjustar));
  const PASO = 0.02;

  const probar = (direccion) => {
    let l = hsl.l;
    for (let i = 0; i < 50; i += 1) {
      l = Math.min(1, Math.max(0, l + direccion * PASO));
      const candidato = rgbAHex(hslARgb({ ...hsl, l }));
      if (ratioContraste(candidato, colorFijo) >= MINIMO_WCAG_AA) {
        return { hex: candidato, l, pasos: i + 1 };
      }
      if (l === 0 || l === 1) break;
    }
    return null;
  };

  const oscurecido = probar(-1);
  const aclarado = probar(1);

  const candidatos = [oscurecido, aclarado].filter(Boolean);
  if (candidatos.length === 0) return null;

  candidatos.sort((a, b) => Math.abs(a.l - hsl.l) - Math.abs(b.l - hsl.l));
  return candidatos[0];
}

/**
 * @param {string} colorTexto hex, ej. "#111111"
 * @param {string} colorFondo hex, ej. "#ffffff"
 */
export function validarContraste(colorTexto, colorFondo) {
  const ratio = ratioContraste(colorTexto, colorFondo);
  const cumple = ratio >= MINIMO_WCAG_AA;

  const resultado = {
    colorTexto,
    colorFondo,
    ratio: Math.round(ratio * 100) / 100,
    minimoRequerido: MINIMO_WCAG_AA,
    cumpleWCAG_AA: cumple,
  };

  if (cumple) return resultado;

  const sugerencia = sugerirAjuste(colorTexto, colorFondo);
  return {
    ...resultado,
    sugerencia: sugerencia
      ? {
          colorTextoAjustado: sugerencia.hex,
          nota: 'Mismo tono y saturación, luminosidad ajustada — vuelve a llamar a validarContraste con este valor.',
        }
      : {
          colorTextoAjustado: null,
          nota:
            'No existe ninguna luminosidad de este tono que alcance 4.5:1 contra ese fondo. ' +
            'Usa el valor neutro de fallback para este campo y marca requiere_revision_humana: true.',
        },
  };
}
