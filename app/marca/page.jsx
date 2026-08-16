'use client';

import { useChat } from 'ai/react';
import { useEffect, useMemo, useState } from 'react';
import { PRESETS_PERSONALIDAD } from '../../src/presetsPersonalidad.js';

// Extrae el ÚLTIMO bloque JSON balanceado de un texto que contenga la clave
// "preset_personalidad" — el modelo entrega el resultado final como bloque
// JSON dentro de su respuesta en texto (Módulo 12, §4), no como dato aparte,
// así que hay que recuperarlo del contenido del mensaje para la vista previa.
function extraerUltimoBloqueDesignTokens(texto) {
  if (!texto) return null;
  let candidato = null;
  let inicio = -1;
  let profundidad = 0;

  for (let i = 0; i < texto.length; i += 1) {
    const char = texto[i];
    if (char === '{') {
      if (profundidad === 0) inicio = i;
      profundidad += 1;
    } else if (char === '}') {
      if (profundidad > 0) {
        profundidad -= 1;
        if (profundidad === 0 && inicio !== -1) {
          const bloque = texto.slice(inicio, i + 1);
          try {
            const parseado = JSON.parse(bloque);
            if (parseado && typeof parseado === 'object' && 'preset_personalidad' in parseado) {
              candidato = parseado;
            }
          } catch {
            // no era JSON válido, se ignora y se sigue buscando
          }
          inicio = -1;
        }
      }
    }
  }
  return candidato;
}

function VistaPreviaDesignTokens({ tokens }) {
  const preset = tokens.preset_personalidad ? PRESETS_PERSONALIDAD[tokens.preset_personalidad] : null;

  useEffect(() => {
    if (!tokens.fuente_titulares && !tokens.fuente_texto) return;
    const familias = [...new Set([tokens.fuente_titulares, tokens.fuente_texto].filter(Boolean))]
      .map((f) => `family=${encodeURIComponent(f)}:wght@400;600;700`)
      .join('&');
    const href = `https://fonts.googleapis.com/css2?${familias}&display=swap`;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.dataset.previewFonts = 'true';
    document.head.appendChild(link);
    return () => {
      document.head.removeChild(link);
    };
  }, [tokens.fuente_titulares, tokens.fuente_texto]);

  return (
    <div className="tarjeta-preview">
      <h3>Vista previa de design_tokens</h3>

      <div className="preview-colores">
        {['color_primario', 'color_secundario', 'color_fondo', 'color_texto'].map((campo) => (
          <div key={campo} className="swatch">
            <div className="swatch-color" style={{ background: tokens[campo] || '#cccccc' }} />
            <span>{campo}</span>
            <code>{tokens[campo] || '—'}</code>
          </div>
        ))}
      </div>

      <div
        className="preview-tarjeta-marca"
        style={{
          background: tokens.color_fondo || '#ffffff',
          color: tokens.color_texto || '#111111',
          borderRadius: preset?.radioBordes || '8px',
          boxShadow: preset?.sombra || '0 2px 8px rgba(0,0,0,0.1)',
          padding: preset?.espaciadoBase || '1rem',
        }}
      >
        <p style={{ fontFamily: tokens.fuente_titulares || 'inherit', fontSize: '1.6rem', fontWeight: 700, margin: 0 }}>
          {tokens.fuente_titulares || 'Fuente titulares'}
        </p>
        <p style={{ fontFamily: tokens.fuente_texto || 'inherit', margin: '0.5rem 0 1rem' }}>
          Texto de ejemplo con la fuente de cuerpo elegida ({tokens.fuente_texto || 'sin definir'}).
        </p>
        <button
          type="button"
          style={{
            background: tokens.color_primario || '#333',
            color: tokens.color_fondo || '#fff',
            border: 'none',
            borderRadius: preset?.radioBordes || '8px',
            padding: '0.6rem 1.2rem',
            fontFamily: tokens.fuente_texto || 'inherit',
            cursor: 'default',
          }}
        >
          Botón CTA (color_primario)
        </button>
      </div>

      <dl className="preview-meta">
        <dt>preset_personalidad</dt>
        <dd>{tokens.preset_personalidad || '—'}</dd>
        <dt>requiere_revision_humana</dt>
        <dd>{String(tokens.requiere_revision_humana ?? false)}</dd>
        <dt>pendiente_branding_real</dt>
        <dd>{String(tokens.pendiente_branding_real ?? false)}</dd>
      </dl>
    </div>
  );
}

export default function PaginaAgenteMarca() {
  const [systemPrompt, setSystemPrompt] = useState('');
  const [promptCargado, setPromptCargado] = useState(false);

  const [logoUrl, setLogoUrl] = useState('');
  const [galeriaTexto, setGaleriaTexto] = useState('');
  const [socialTexto, setSocialTexto] = useState('');
  const [pendienteBranding, setPendienteBranding] = useState(null);

  useEffect(() => {
    fetch('/api/marca')
      .then((r) => r.json())
      .then((d) => setSystemPrompt(d.systemPromptDefecto || ''))
      .catch(() => {})
      .finally(() => setPromptCargado(true));
  }, []);

  const entity = useMemo(() => {
    const gallery_urls = galeriaTexto
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    const social_profiles = Object.fromEntries(
      socialTexto
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .map((l) => {
          const [clave, ...resto] = l.split(':');
          return [clave.trim(), resto.join(':').trim()];
        })
        .filter(([clave, valor]) => clave && valor)
    );

    return {
      logo_url: logoUrl.trim() || undefined,
      gallery_urls,
      social_profiles,
    };
  }, [logoUrl, galeriaTexto, socialTexto]);

  const { messages, input, handleInputChange, handleSubmit, status } = useChat({
    api: '/api/marca',
  });

  const enviando = status === 'submitted' || status === 'streaming';

  const ultimoMensajeAsistente = [...messages].reverse().find((m) => m.role === 'assistant');
  const designTokens = ultimoMensajeAsistente ? extraerUltimoBloqueDesignTokens(ultimoMensajeAsistente.content) : null;

  async function alEnviar(e) {
    e.preventDefault();
    setPendienteBranding(null);

    if (!entity.logo_url && entity.gallery_urls.length === 0) {
      // Mismo protocolo que el backend (Módulo 12, §4.4) reflejado en la UI:
      // no tiene sentido ni mandar la petición si no hay logo ni galería.
      setPendienteBranding({
        pendiente_branding_real: true,
        motivo: 'Sin logo ni galería de imágenes — no hay base fiable para extraer identidad de marca.',
      });
      return;
    }

    handleSubmit(e, { body: { systemPrompt, entity } });
  }

  return (
    <div className="layout-marca">
      <aside className="panel-lateral">
        <section>
          <h2>Datos del negocio</h2>
          <label>
            URL del logo
            <input
              type="url"
              placeholder="https://..."
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
            />
          </label>
          <label>
            Galería de fotos (una URL por línea)
            <textarea
              rows={4}
              placeholder={'https://...foto1.jpg\nhttps://...foto2.jpg'}
              value={galeriaTexto}
              onChange={(e) => setGaleriaTexto(e.target.value)}
            />
          </label>
          <label>
            Perfiles de RRSS (opcional, referencia visual — "clave: url" por línea)
            <textarea
              rows={2}
              placeholder={'instagram: https://instagram.com/...\nfacebook: https://facebook.com/...'}
              value={socialTexto}
              onChange={(e) => setSocialTexto(e.target.value)}
            />
          </label>
        </section>

        <section>
          <h2>System prompt (editable)</h2>
          <textarea
            className="textarea-system-prompt"
            rows={18}
            value={systemPrompt}
            onChange={(e) => setSystemPrompt(e.target.value)}
            placeholder={promptCargado ? '' : 'Cargando prompt por defecto…'}
          />
          <p className="nota">
            Se manda tal cual en cada petición. Si lo dejas vacío, el backend usa su
            SYSTEM_PROMPT_DEFECTO.
          </p>
        </section>
      </aside>

      <main className="panel-chat">
        <h1>Agente de extracción de identidad de marca</h1>

        <div className="lista-mensajes">
          {messages.map((m) => (
            <div key={m.id} className={`mensaje mensaje-${m.role}`}>
              <div className="mensaje-rol">{m.role}</div>
              {m.toolInvocations?.map((ti) => (
                <div key={ti.toolCallId} className="tool-invocation">
                  <strong>Action:</strong> {ti.toolName}({JSON.stringify(ti.args)})
                  {ti.state === 'result' && (
                    <div className="tool-observation">
                      <strong>Observation:</strong> {JSON.stringify(ti.result)}
                    </div>
                  )}
                </div>
              ))}
              {m.content && <div className="mensaje-contenido">{m.content}</div>}
            </div>
          ))}
          {enviando && <div className="mensaje mensaje-assistant mensaje-cargando">Pensando…</div>}
        </div>

        {pendienteBranding && (
          <div className="aviso-pendiente">
            <strong>pendiente_branding_real: true</strong>
            <p>{pendienteBranding.motivo}</p>
          </div>
        )}

        {designTokens && <VistaPreviaDesignTokens tokens={designTokens} />}

        <form onSubmit={alEnviar} className="form-chat">
          <input
            value={input}
            onChange={handleInputChange}
            placeholder="Pide al agente que analice el logo y las fotos…"
            disabled={enviando}
          />
          <button type="submit" disabled={enviando}>
            Enviar
          </button>
        </form>
      </main>

      <style>{`
        .layout-marca { display: flex; gap: 1.5rem; padding: 1.5rem; max-width: 1200px; margin: 0 auto; font-family: system-ui, sans-serif; }
        .panel-lateral { width: 340px; flex-shrink: 0; display: flex; flex-direction: column; gap: 1.5rem; }
        .panel-chat { flex: 1; min-width: 0; }
        label { display: flex; flex-direction: column; gap: 0.25rem; margin-bottom: 0.75rem; font-size: 0.85rem; }
        input, textarea { font: inherit; padding: 0.5rem; border: 1px solid #ccc; border-radius: 6px; }
        .textarea-system-prompt { font-family: ui-monospace, monospace; font-size: 0.75rem; width: 100%; }
        .nota { font-size: 0.75rem; color: #666; }
        .lista-mensajes { display: flex; flex-direction: column; gap: 0.75rem; margin: 1rem 0; }
        .mensaje { border: 1px solid #e2e2e2; border-radius: 8px; padding: 0.75rem; }
        .mensaje-user { background: #f5f7ff; }
        .mensaje-assistant { background: #fafafa; }
        .mensaje-rol { font-size: 0.7rem; text-transform: uppercase; color: #888; margin-bottom: 0.25rem; }
        .mensaje-contenido { white-space: pre-wrap; }
        .tool-invocation { font-family: ui-monospace, monospace; font-size: 0.75rem; background: #eef; border-radius: 6px; padding: 0.5rem; margin: 0.25rem 0; }
        .tool-observation { margin-top: 0.25rem; color: #333; }
        .form-chat { display: flex; gap: 0.5rem; }
        .form-chat input { flex: 1; }
        .aviso-pendiente { background: #fff3cd; border: 1px solid #ffe08a; border-radius: 8px; padding: 0.75rem; margin-bottom: 1rem; }
        .tarjeta-preview { border: 1px solid #ddd; border-radius: 10px; padding: 1rem; margin-bottom: 1rem; }
        .preview-colores { display: flex; gap: 1rem; flex-wrap: wrap; margin-bottom: 1rem; }
        .swatch { font-size: 0.75rem; text-align: center; }
        .swatch-color { width: 48px; height: 48px; border-radius: 6px; border: 1px solid #0002; margin: 0 auto 0.25rem; }
        .preview-tarjeta-marca { margin-bottom: 1rem; }
        .preview-meta { display: grid; grid-template-columns: auto 1fr; gap: 0.25rem 1rem; font-size: 0.8rem; }
        .preview-meta dt { font-weight: 600; }
      `}</style>
    </div>
  );
}
