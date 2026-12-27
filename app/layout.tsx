import type { Metadata, Viewport } from "next";
import "@fontsource-variable/hanken-grotesk";
import "@fontsource-variable/eb-garamond";
import "@fontsource-variable/eb-garamond/wght-italic.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "HubermanLab Constellation",
  description: "Explore Huberman Lab protocols as a star map, with steps, sources and timestamped episode links.",
};

export const viewport: Viewport = { themeColor: "#070c18" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
