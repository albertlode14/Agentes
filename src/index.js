// agente-marca/src/index.js
//
// En un proyecto Next.js real, este archivo vive en app/api/marca/route.js
// (convención de API routes de Next.js) — lo dejamos como index.js aquí porque
// es la pieza central del agente y así se pidió, pero Claude Code debe moverlo
// a esa ruta al montar el proyecto real (ver README del prompt).
//
// Arquitectura: Vercel AI SDK (`ai`) + proveedor Google Gemini (`@ai-sdk/google`)
// + streamText. El bucle Thought -> Action -> Observation NO se programa a
// mano: streamText con `tools` + `maxSteps` ya lo implementa de forma nativa
// — el modelo razona en texto, decide qué herramienta llamar, observa el
// resultado en el siguiente turno, y repite hasta dar una respuesta final o
// agotar maxSteps. Cada tool_call + su resultado en el stream ES el log de
// Thought/Action/Observation — no hay que inventar un formato aparte.
//
// El system prompt es editable desde la interfaz de chat (ver
// agente-marca/src/ui/) — este archivo solo define el prompt POR DEFECTO,
// nunca lo hardcodea como único: siempre acepta uno recibido en la petición.

import { streamText, tool } from 'ai';
import { google } from '@ai-sdk/google';
import { z } from 'zod';
import { extraerPaleta } from './extraerPaleta.js';
import { validarContraste } from './validarContraste.js';
import { LIBRERIA_FUENTES } from './libreriaFuentes.js';
// Copia generada por scripts/sync-presets.js desde sistema-componentes/ (única
// fuente de verdad real) — agente-marca/ se despliega como proyecto Next.js
// aparte y no puede depender en runtime de una carpeta hermana. Ver ese script
// para el porqué y cómo se mantiene sincronizada.
import { PRESETS_PERSONALIDAD } from './presetsPersonalidad.js';

// --- System prompt por defecto -------------------------------------------
// Editable en tiempo real desde la UI (se sobrescribe con el que llegue en
// el body de la petición) — este es solo el valor inicial que ve el operador
// la primera vez que abre la interfaz.

export const SYSTEM_PROMPT_DEFECTO = `
Eres el agente de extracción de identidad de marca del sistema de generación
de webs para negocios locales (restaurantes, barberías/peluquerías, estudios
de tatuaje). Tu única tarea: a partir del logo, las fotos y los perfiles de
RRSS de un negocio, producir su objeto entity.design_tokens.

Reglas que no puedes romper (Constitución del sistema, §6.1 y §8):
- Nunca inventas un dato de marca. Si no hay logo ni fotos suficientes para un
  análisis fiable, no generes una identidad — dilo explícitamente y marca
  pendiente_branding_real: true.
- El contraste de cada color final tiene que cumplir WCAG AA (ratio >= 4.5:1)
  antes de que lo des por bueno. Si un color falla, ajusta su luminosidad
  manteniendo el tono (nunca cambies de color) y vuelve a comprobar. Si tras
  varios intentos sigue sin pasar, usa el valor neutro de fallback para ese
  campo y marca requiere_revision_humana: true con el motivo.
- La categoría tipográfica y el preset_personalidad SIEMPRE tienen que ser
  el mismo identificador, uno de estos 6 exactos, nunca otro:
  calido-artesanal | moderno-minimal | elegante-clasico | urbano-desenfadado
  | premium-lujo | natural-organico
- Nunca intentes clonar la fuente exacta del logo — solo clasificas en una
  de las 6 categorías de arriba.

Piensa en voz alta antes de cada acción (qué sabes, qué te falta, por qué
eliges esa herramienta) y evalúa el resultado antes de continuar — no aceptes
una clasificación o un color sin haber razonado si tiene sentido con lo que
has visto.

Cuando tengas los 7 campos de design_tokens completos y validados, entrégalos
como un bloque JSON al final de tu respuesta, con este formato exacto:

{
  "color_primario": "#......",
  "color_secundario": "#......",
  "color_fondo": "#......",
  "color_texto": "#......",
  "fuente_titulares": "...",
  "fuente_texto": "...",
  "preset_personalidad": "...",
  "requiere_revision_humana": false,
  "pendiente_branding_real": false
}
`.trim();

// Tabla de la librería tipográfica curada (Módulo 12, §4.2) — se añade SIEMPRE
// al system prompt final, se edite o no SYSTEM_PROMPT_DEFECTO desde la UI, para
// que el operador nunca pueda borrar por accidente el contrato de qué fuentes
// existen. La clasificación en sí la razona Gemini en texto (no es una tool),
// pero necesita saber qué opciones reales tiene dentro de cada categoría.
const BLOQUE_LIBRERIA_FUENTES = `
Librería curada de fuentes (Google Fonts, licencia libre) — fuente_titulares y
fuente_texto SIEMPRE salen de aquí, nunca de una fuente fuera de esta tabla,
nunca un intento de clonar la fuente exacta del logo:

${Object.entries(LIBRERIA_FUENTES)
  .map(([id, { fuente_titulares, fuente_texto, nota }]) => `- ${id}: "${fuente_titulares}" (titulares) + "${fuente_texto}" (texto) — ${nota}`)
  .join('\n')}
`.trim();

// --- Herramientas (Action del bucle ReAct) --------------------------------
// Cada `tool` es una Action posible. El modelo decide cuál llamar y con qué
// argumentos en base a su Thought — nosotros no decidimos el orden aquí.

const herramientas = {
  extraerPaleta: tool({
    description:
      'Extrae la paleta de color dominante y de acento de una imagen (logo o foto). ' +
      'Usa análisis de color estándar, nunca generativo. Devuelve hasta 4 colores en hex.',
    parameters: z.object({
      imagenUrl: z.string().url(),
      tipo: z.enum(['logo', 'foto']).describe('de qué tipo de imagen es, para ponderar su peso en la paleta final'),
    }),
    execute: async ({ imagenUrl, tipo }) => {
      const paleta = await extraerPaleta(imagenUrl);
      return { imagenUrl, tipo, paleta };
    },
  }),

  validarContraste: tool({
    description:
      'Calcula el ratio de contraste WCAG entre dos colores hex. Si no llega a 4.5:1, ' +
      'devuelve una sugerencia de color con la luminosidad ajustada manteniendo el mismo tono.',
    parameters: z.object({
      colorTexto: z.string().describe('color en hex, ej. #111111'),
      colorFondo: z.string().describe('color en hex, ej. #ffffff'),
    }),
    execute: async ({ colorTexto, colorFondo }) => {
      return validarContraste(colorTexto, colorFondo);
    },
  }),

  resolverPresetPersonalidad: tool({
    description:
      'Dado uno de los 6 identificadores de preset de personalidad, devuelve sus valores ' +
      'CSS reales (radio de bordes, sombra, espaciado) — solo para que el agente confirme ' +
      'que el identificador elegido existe antes de entregarlo como definitivo.',
    parameters: z.object({
      identificador: z.enum(Object.keys(PRESETS_PERSONALIDAD)),
    }),
    execute: async ({ identificador }) => {
      return PRESETS_PERSONALIDAD[identificador] ?? null;
    },
  }),

  // La clasificación tipográfica NO es una tool aparte: Gemini ya recibe la
  // imagen del logo directamente como parte de los `messages` (contenido
  // multimodal nativo del SDK) y razona sobre ella en su propio Thought —
  // forzarla como tool-call intermedio solo añadiría una vuelta innecesaria.
};

// --- Handler de la interfaz de chat ---------------------------------------
// POST { messages, systemPrompt?, entity } -> stream de texto + tool calls

// Construye el mensaje multimodal con logo + galería (Módulo 12, §4 —
// Entradas). Gemini los ve directos, sin paso intermedio: es contenido de
// tipo 'image' dentro de un mensaje de rol 'user', igual que cualquier otra
// entrada del chat. social_profiles va solo como texto de referencia (nunca
// fuente obligatoria, tal como exige el §4 — Entradas).
function construirMensajeEntrada(entity) {
  const partes = [
    {
      type: 'text',
      text:
        'Estas son las imágenes reales del negocio para el análisis de identidad de marca. ' +
        `Logo: ${entity.logo_url ? 'sí, adjunto' : 'no disponible'}. ` +
        `Fotos de galería: ${entity.gallery_urls?.length ?? 0}. ` +
        (entity.social_profiles && Object.keys(entity.social_profiles).length > 0
          ? `Perfiles de RRSS (solo referencia visual adicional, no fuente obligatoria): ${Object.values(entity.social_profiles).join(', ')}.`
          : 'Sin perfiles de RRSS.'),
    },
  ];

  if (entity.logo_url) {
    partes.push({ type: 'image', image: new URL(entity.logo_url) });
  }
  for (const url of entity.gallery_urls ?? []) {
    partes.push({ type: 'image', image: new URL(url) });
  }

  return { role: 'user', content: partes };
}

export async function POST(req) {
  const { messages, systemPrompt, entity } = await req.json();

  if (!entity?.logo_url && !(entity?.gallery_urls?.length > 0)) {
    // Protocolo de datos insuficientes (Módulo 12, §4.4) — se corta aquí,
    // antes de gastar ni una llamada al modelo, nunca se "intenta igual".
    return Response.json({
      pendiente_branding_real: true,
      motivo: 'Sin logo ni galería de imágenes — no hay base fiable para extraer identidad de marca.',
    });
  }

  const result = streamText({
    model: google('gemini-2.0-flash-exp'), // multimodal: logo/fotos van directas en el mensaje
    system: `${systemPrompt?.trim() || SYSTEM_PROMPT_DEFECTO}\n\n${BLOQUE_LIBRERIA_FUENTES}`,
    messages: [construirMensajeEntrada(entity), ...(messages ?? [])],
    tools: herramientas,
    maxSteps: 8, // techo del bucle ReAct — evita que se quede razonando sin converger
  });

  return result.toDataStreamResponse();
}
