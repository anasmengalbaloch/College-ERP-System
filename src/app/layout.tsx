import type { Metadata } from "next";
import "./globals.css";
import { ErpProvider } from "@/features/platform/erp-context";

export const metadata: Metadata = {
  title: "Quick Campus ERP — Multi-College Management Platform",
  description:
    "One Central ERP — Multiple Colleges. Managed by QuickTouch Technologies Ltd. (quickcampus.online).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <ErpProvider>{children}</ErpProvider>
      </body>
    </html>
  );
}
