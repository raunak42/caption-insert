import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { fontVariableClasses } from "@/lib/fonts";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Caption Studio",
  description: "Add flashy, synced captions to your videos",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${fontVariableClasses} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
