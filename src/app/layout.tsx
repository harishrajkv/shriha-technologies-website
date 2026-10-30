import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import PointerEffects from "@/components/pointer-effects";
import SiteFooter from "@/components/site-footer";
import SiteHeader from "@/components/site-header";
import { createPublicMetadata } from "@/lib/public-metadata";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const defaultTitle = "Shriha Technologies | Engineering Digital Possibilities";
const defaultDescription =
  "IT consulting, digital transformation and managed technology solutions from Shriha Technologies Ltd.";

export const metadata: Metadata = {
  ...createPublicMetadata(defaultTitle, defaultDescription),
  title: {
    default: defaultTitle,
    template: "%s | Shriha Technologies",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable}`}
      data-scroll-behavior="smooth"
    >
      <body>
        <PointerEffects />
        <a className="skip-link" href="#main-content">Skip to main content</a>
        <SiteHeader />
        <div id="main-content" tabIndex={-1}>
          {children}
        </div>
        <SiteFooter />
      </body>
    </html>
  );
}
