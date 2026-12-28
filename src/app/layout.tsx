import type { Metadata } from "next";
import { Geist, Geist_Mono, Space_Grotesk } from "next/font/google";
import { ThemeProvider } from "@/components/ThemeProvider";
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

const themeInitScript = `(function(){try{var t=localStorage.getItem('dq-sentinel-theme');if(t==='dark'){document.documentElement.classList.add('dark');}else{document.documentElement.classList.remove('dark');}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={`${spaceGrotesk.variable} ${geistSans.variable} ${geistMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen bg-[#F8FAFC] text-[#0F172A] dark:bg-[#0B1326] dark:text-[#E6ECF8] font-sans antialiased transition-colors duration-200 selection:bg-[#2563EB]/20 selection:text-[#0F172A] dark:selection:bg-[#4D8EFF]/30 dark:selection:text-white overflow-x-hidden">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
