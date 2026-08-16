import './globals.css';

export const metadata = {
  title: 'Agente de identidad de marca',
  description: 'Extracción automática de design_tokens a partir de logo, fotos y RRSS del negocio.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
