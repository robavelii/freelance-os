import type { Metadata } from "next";
import { Geist_Mono } from "next/font/google";
import "./globals.css";

// Figures in columns. The text face, General Sans, comes from Fontshare (not on Google Fonts).
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "FreelanceOS | The All-in-One Dashboard for Freelancers",
  description: "Manage clients, invoices, time tracking, and projects with FreelanceOS. The premium tool for independent professionals.",
};

import { ClerkProvider } from "@clerk/nextjs";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ClerkProvider>
      <html lang="en" className={geistMono.variable} suppressHydrationWarning>
        <head>
          <link rel="preconnect" href="https://api.fontshare.com" crossOrigin="" />
          <link rel="stylesheet" href="https://api.fontshare.com/v2/css?f[]=general-sans@400,500,600&display=swap" />
        </head>
        <body className="antialiased">
          <ThemeProvider
            attribute="class"
            defaultTheme="system"
            enableSystem
            disableTransitionOnChange
          >
            {children}
          </ThemeProvider>
          <Toaster />
        </body>
      </html>
    </ClerkProvider>
  );
}
