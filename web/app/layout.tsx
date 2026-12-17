import type { ReactNode } from "react";

export const metadata = {
  title: "Snowline",
  description: "Go / no-go for the Manali to Sissu road via Atal Tunnel",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", margin: 0 }}>{children}</body>
    </html>
  );
}
