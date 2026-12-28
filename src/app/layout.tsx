import type { Metadata } from "next";
import { Geist, Geist_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-space-grotesk",
  display: "swap",
});

const geistSans = Geist({
  subsets: ["latin"],
  variable: "--font-geist-sans",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "DataQuality Sentinel — Auditor Interactivo de Calidad de Datos",
  description:
    "Audita, diagnostica y limpia archivos .csv y .xlsx 100% en el navegador antes de cargarlos a Power BI, SQL o tu ERP.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`${spaceGrotesk.variable} ${geistSans.variable} ${geistMono.variable} dark`}
    >
      <body className="min-h-screen bg-[#0B1326] text-[#E6ECF8] font-sans antialiased selection:bg-[#4D8EFF]/30 selection:text-white overflow-x-hidden">
        {children}
      </body>
    </html>
  );
}
