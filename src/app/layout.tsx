import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "HAPPY BIRTHDAY ERUMA - Abdul's Birthday Adventure",
  description: "An interactive pixel-art RPG birthday adventure for Abdul Rasheed!",
  keywords: ["birthday", "pixel art", "RPG", "adventure", "Abdul Rasheed"],
  authors: [{ name: "Birthday Quest Team" }],
  icons: {
    icon: "/logo.svg",
  },
  openGraph: {
    title: "HAPPY BIRTHDAY ERUMA",
    description: "An interactive pixel-art RPG birthday adventure!",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "HAPPY BIRTHDAY ERUMA",
    description: "An interactive pixel-art RPG birthday adventure!",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-black overflow-hidden`}
        style={{ margin: 0, padding: 0 }}
      >
        {children}
      </body>
    </html>
  );
}
