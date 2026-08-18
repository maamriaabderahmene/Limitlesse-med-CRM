import type { Metadata } from "next";
import localFont from "next/font/local";
import Providers from "@/components/Providers";
import "./globals.css";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://limitlessemed-crm.vercel.app"),
  title: "LimitlesseMed",
  description:
    "Plateforme de gestion des leads — LimitlesseMed, spécialiste en désinfection médicale et hygiène corporelle",
  applicationName: "LimitlesseMed",
  keywords: [
    "LimitlesseMed",
    "CRM",
    "gestion des leads",
    "désinfection médicale",
    "hygiène corporelle",
  ],
  icons: {
    icon: "/logo.svg",
    shortcut: "/logo.svg",
    apple: "/logo.svg",
  },
  openGraph: {
    title: "LimitlesseMed",
    description:
      "Plateforme de gestion des leads — LimitlesseMed, spécialiste en désinfection médicale et hygiène corporelle",
    url: "https://limitlessemed-crm.vercel.app",
    siteName: "LimitlesseMed",
    type: "website",
    locale: "fr_DZ",
    images: [
      {
        url: "/logo.svg",
        width: 500,
        height: 500,
        alt: "LimitlesseMed",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "LimitlesseMed",
    description:
      "Plateforme de gestion des leads — LimitlesseMed, spécialiste en désinfection médicale et hygiène corporelle",
    images: ["/logo.svg"],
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
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
