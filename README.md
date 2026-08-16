# agente-marca

Agente de extracción de identidad de marca — lee `logo_url`, `gallery_urls` y
`social_profiles` de un negocio (Módulo 12, §4 de `guia-seo/`) y produce su
`entity.design_tokens` (paleta de color, pareja tipográfica, preset de
personalidad). Proyecto Next.js aparte de `sistema-componentes/` (que es
Astro) — es una herramienta interna, no algo que se despliega como parte de
la web de un cliente.

## Ejecutar en local

```bash
npm install
cp .env.example .env.local   # y rellena GOOGLE_GENERATIVE_AI_API_KEY
npm run dev
```

Abre `http://localhost:3000` (redirige a `/marca`).

## Variable de entorno

| Variable | Para qué |
|---|---|
| `GOOGLE_GENERATIVE_AI_API_KEY` | API key de Google AI Studio / Gemini — la usa `@ai-sdk/google` para llamar al modelo multimodal. |

## Cómo se usa

1. En el panel lateral, pega la URL del logo y (opcional) una URL de foto por
   línea en la galería. Sin al menos una de las dos, la API corta antes de
   llamar al modelo y devuelve `pendiente_branding_real: true` — se ve
   reflejado también en la propia interfaz, sin gastar ni una petición.
2. El system prompt es editable en el propio panel — se manda tal cual en
   cada turno del chat. Vacío = se usa el `SYSTEM_PROMPT_DEFECTO` de
   `src/index.js`.
3. Escribe en el chat (p. ej. "Analiza el logo y las fotos y dame la
   identidad de marca completa"). El agente razona en voz alta, llama a sus
   herramientas (`extraerPaleta`, `validarContraste`,
   `resolverPresetPersonalidad` — visibles en el stream como bloques
   Action/Observation) y entrega al final un bloque JSON con los 7 campos de
   `design_tokens`.
4. En cuanto ese bloque aparece en la respuesta, se renderiza también como
   tarjeta de vista previa (colores reales, tipografía real vía Google Fonts,
   preset de personalidad aplicado) para que el operador confirme antes de
   guardarlo en el registro del cliente.

## Estructura

```
agente-marca/
├── package.json
├── scripts/sync-presets.js      ← ver "Sobre presetsPersonalidad.js" abajo
├── app/
│   ├── layout.jsx, page.jsx, globals.css
│   ├── api/marca/route.js        ← POST (agente) + GET (prompt por defecto)
│   └── marca/page.jsx             ← interfaz de chat
└── src/
    ├── index.js                   ← núcleo: system prompt, tools, handler
    ├── extraerPaleta.js            ← node-vibrant, análisis de color real
    ├── validarContraste.js          ← fórmula WCAG real (luminancia relativa)
    ├── libreriaFuentes.js            ← pareja Google Fonts por categoría
    └── presetsPersonalidad.js         ← GENERADO, ver abajo
```

## Sobre `src/presetsPersonalidad.js`

Los 6 identificadores de `preset_personalidad` tienen una única fuente de
verdad real: `sistema-componentes/src/layouts/presetsPersonalidad.js`.
`agente-marca/` se despliega como proyecto Next.js aparte (p. ej. en Vercel),
y en producción no tiene acceso a la carpeta hermana `sistema-componentes/`
— por eso `src/presetsPersonalidad.js` es una **copia generada**, nunca
editada a mano: `scripts/sync-presets.js` la regenera automáticamente antes
de `npm run dev` y `npm run build` (hooks `predev`/`prebuild`) buscando el
archivo real en el monorepo local. Si no lo encuentra (build fuera del
monorepo), deja la última copia generada tal cual, sin fallar.

Para forzar la resincronización manualmente:

```bash
npm run sync-presets
```

Si algún día cambian los 6 identificadores, el cambio se hace **solo** en
`sistema-componentes/src/layouts/presetsPersonalidad.js` — nunca en la copia
de aquí.

## Build de producción

```bash
npm run build
```

Verificado: el build funciona con la copia generada de
`presetsPersonalidad.js` incluso sin `sistema-componentes/` presente en el
checkout (deploy standalone).
