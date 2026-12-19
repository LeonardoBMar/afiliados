import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { env, isDevelopment } from "@/lib/env/server";
import { InitialTheme } from "@/features/appearance/initial-theme";
import { BuildDevelopmentProvider } from "./build-development-provider";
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

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      suppressHydrationWarning
      className={`${inter.variable} ${jetBrainsMono.variable} h-full antialiased`}
    >
      <head>
        <InitialTheme />
      </head>
      <body className="flex min-h-full flex-col bg-surface font-sans text-body-md text-on-surface">
        {isDevelopment ? (
          <BuildDevelopmentProvider>{children}</BuildDevelopmentProvider>
        ) : (
          children
        )}
      </body>
    </html>
  );
}
