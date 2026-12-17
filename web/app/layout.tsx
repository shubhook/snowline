import type { ReactNode } from "react";
import "./globals.css";

export const metadata = {
  title: "Snowline",
  description: "Go / no-go for the Manali to Sissu road via Atal Tunnel",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
