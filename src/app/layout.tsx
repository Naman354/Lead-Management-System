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
      <body className="bg-[#faf8f4] text-stone-900">{children}</body>
    </html>
  );
}
