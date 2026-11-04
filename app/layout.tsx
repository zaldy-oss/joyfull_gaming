import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AKBAR RENTAL PS - Sistem Kasir & Manajemen",
  description: "Sistem Manajemen Kasir Rental PS & Kantin Terpadu",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className="dark">
      <head>
        <link href="https://fonts.googleapis.com/css2?family=Geist:wght@400;600;700;800&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
        <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap" rel="stylesheet" />
        <style>{`
          .material-symbols-outlined { font-variation-settings: 'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24; }
          .pb-safe { padding-bottom: env(safe-area-inset-bottom); }
        `}</style>
      </head>
      <body className="bg-slate-50 dark:bg-[#0b1329] text-slate-900 dark:text-slate-100 min-h-screen font-sans transition-colors duration-200 antialiased selection:bg-indigo-500 selection:text-white">
        {children}
      </body>
    </html>
  );
}