import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'BAYLINE — Unofficial 3D Car Showroom Concept',
  description:
    'A one-page 3D car showroom concept: open the building, walk seven bays, repaint any car, race 0 to 100, inspect wind tunnel airflow, throw stunt cards, rev seven films, and drive the footer.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,100..900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
