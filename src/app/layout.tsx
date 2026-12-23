import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Prowider",
  description: "Lead Generation & Automatic Distribution System",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="bg-[#f6f7f5] text-slate-900">{children}</body>
    </html>
  );
}
