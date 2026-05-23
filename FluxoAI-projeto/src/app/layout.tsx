import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FluxoAI | Controle financeiro para pequenos comércios",
  description:
    "Micro SaaS moderno para pequenos comércios controlarem ganhos, despesas e fluxo de caixa com inteligência artificial."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
