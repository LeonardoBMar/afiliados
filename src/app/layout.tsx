import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { env } from "@/lib/env/server";
import "@/styles/globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const jetBrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(env.SITE_URL),
  title: { default: "KuroTech BR", template: "%s | KuroTech BR" },
  description: "Escolha as peças para montar seu primeiro PC gamer.",
};

export const viewport: Viewport = { themeColor: "#09090B" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={`${inter.variable} ${jetBrainsMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-surface font-sans text-body-md text-on-surface">
        {children}
      </body>
    </html>
  );
}
