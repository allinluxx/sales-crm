import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Inter, Manrope } from "next/font/google";
import "./globals.css";

const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", display: "swap" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = { title: "Simple CRM", robots: { index: false, follow: false } };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const dark = (await cookies()).get("theme")?.value === "dark";
  return (
    <html lang="en-GB" className={`${inter.variable} ${manrope.variable}${dark ? " dark" : ""}`} suppressHydrationWarning>
      <body className="bg-surface text-ink">
        {/* Inside the board's side panel the menus are hidden, before anything is drawn. */}
        <script dangerouslySetInnerHTML={{ __html: "if(window!==window.top)document.documentElement.classList.add('in-panel')" }} />
        {children}
      </body>
    </html>
  );
}
