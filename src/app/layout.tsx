import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "SatuDesa — Platform Digital Pemerintahan Desa",
    template: "%s | SatuDesa",
  },
  description:
    "Platform terpadu untuk administrasi pemerintahan desa dan pelayanan masyarakat.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
