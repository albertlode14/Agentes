#!/usr/bin/env node
// scripts/sync-presets.js
//
// Única fuente de verdad de PRESETS_PERSONALIDAD: sistema-componentes/.
// agente-marca/ es un proyecto Next.js aparte que se despliega solo (Vercel no
// tiene acceso a la carpeta hermana sistema-componentes/ en producción), así
// que no puede importarla en runtime. Este script copia el archivo real desde
// el monorepo local a src/presetsPersonalidad.js ANTES de dev/build — nunca
// se edita esa copia a mano, se regenera siempre desde aquí.
//
// Si el checkout no tiene la carpeta hermana (p. ej. build en un entorno que
// solo tiene agente-marca/), el script no falla: deja la última copia
// generada y committeada tal cual.

import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ_PROYECTO = join(AQUI, '..');
const DESTINO = join(RAIZ_PROYECTO, 'src', 'presetsPersonalidad.js');

const CANDIDATOS_ORIGEN = [
  '../sistema-componentes/src/layouts/presetsPersonalidad.js',
  '../Sistema-Componentes/SRC/Layouts/presetsPersonalidad.js',
  '../Sistema-Componentes/src/layouts/presetsPersonalidad.js',
].map((relativo) => join(RAIZ_PROYECTO, relativo));

const origen = CANDIDATOS_ORIGEN.find((ruta) => existsSync(ruta));

if (!origen) {
  console.warn(
    '[sync-presets] No se encontró sistema-componentes/ como carpeta hermana — ' +
      'se mantiene la copia ya generada en src/presetsPersonalidad.js (normal en un ' +
      'despliegue standalone de agente-marca/).'
  );
  process.exit(0);
}

const contenidoOriginal = readFileSync(origen, 'utf8');

const cabecera = `// ⚠️ GENERADO por scripts/sync-presets.js — NO EDITAR A MANO.
// Fuente única de verdad: ${origen.replace(RAIZ_PROYECTO, '').replace(/\\/g, '/')}
// Se regenera en cada "npm run dev" / "npm run build" (ver package.json).
// Si necesitas cambiar un preset, edita el origen, nunca esta copia.

`;

mkdirSync(dirname(DESTINO), { recursive: true });
writeFileSync(DESTINO, cabecera + contenidoOriginal, 'utf8');
console.log(`[sync-presets] Copiado ${origen} -> ${DESTINO}`);
