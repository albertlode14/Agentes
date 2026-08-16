// app/api/marca/route.js
//
// Convención de API routes de Next.js (App Router) — el núcleo real vive en
// src/index.js (POST, SYSTEM_PROMPT_DEFECTO), no se reescribe aquí, solo se
// re-exporta para que Next.js lo sirva en /api/marca.

import { SYSTEM_PROMPT_DEFECTO } from '../../../src/index.js';

export { POST } from '../../../src/index.js';

// GET auxiliar solo para que la interfaz de chat (componente cliente, no
// puede importar src/index.js directamente porque arrastraría dependencias
// de servidor como node-vibrant al bundle del navegador) precargue el prompt
// por defecto sin duplicarlo a mano en el cliente.
export async function GET() {
  return Response.json({ systemPromptDefecto: SYSTEM_PROMPT_DEFECTO });
}
