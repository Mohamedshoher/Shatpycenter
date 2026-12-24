import type { Metadata, Viewport } from "next";
import { Cairo } from "next/font/google";
import "./globals.css";
import AuthProvider from "@/components/providers/AuthProvider";
import QueryProvider from "@/components/providers/QueryProvider";

const cairo = Cairo({
  subsets: ['arabic'],
  display: 'swap',
  variable: '--font-cairo',
});

export const metadata: Metadata = {
  title: "مركز الشاطبي",
  description: "نظام إدارة متكامل لمراكز تحفيظ القرآن والمؤسسات التعليمية",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "مركز الشاطبي",
  },
  formatDetection: {
    telephone: false,
  },
  openGraph: {
    type: "website",
    siteName: "مركز الشاطبي التعليمي",
    title: "مركز الشاطبي - نظام إدارة تعليمي",
    description: "نظام إدارة متكامل لمراكز تحفيظ القرآن",
  },
  twitter: {
    card: "summary",
    title: "مركز الشاطبي",
    description: "نظام إدارة الحلقات القرآنية",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#3b82f6",
};

import BottomNavigation from "@/components/layout/BottomNavigation";
import NetworkStatusBar from "@/components/ui/NetworkStatusBar";
import GlobalMessageFAB from "@/components/layout/GlobalMessageFAB";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        {/* تطبيق الوضع الليلي قبل أول رسم للصفحة حتى لا تومض الشاشة بيضاء قبل ما يتحول لداكن */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try {
              if (localStorage.getItem('shatpycenter-theme') === 'dark') {
                document.documentElement.classList.add('dark');
              }
            } catch (e) {}`,
          }}
        />
      </head>
      <body className={`${cairo.variable} ${cairo.className} antialiased bg-gray-50`}>
        <QueryProvider>
          <AuthProvider>
            <NetworkStatusBar />
            <main className="min-h-screen pb-20 md:pb-0">
              {children}
            </main>
            <GlobalMessageFAB />
            <BottomNavigation />
          </AuthProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
