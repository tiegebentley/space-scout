import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AuthProvider } from "@/lib/auth/AuthProvider";
import { HelpChatBubble } from "@/components/help/HelpChat";
import { MetaPixel } from "@/components/MetaPixel";

export const metadata: Metadata = {
  title: "Soccer IQ Lab — Youth Soccer Tactics Trainer",
  description: "Learn soccer tactics through interactive matches and drills. Built for youth players who want to read the game better.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Soccer IQ Lab",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#1F6E3D",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-dvh flex flex-col"><AuthProvider>{children}<HelpChatBubble /></AuthProvider><MetaPixel /></body>
    </html>
  );
}
