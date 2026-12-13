import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "sonner/dist/styles.css";
import { Toaster } from "sonner";
import "./globals.css";

const geistSans = Geist({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-geist-sans",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-geist-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "SkillVault — Agent Skills Directory & Bookmark Manager",
  description:
    "Open-source directory and bookmark manager for AI agent skills. Save URLs from skills.sh and GitHub and install across repositories in one npx skills command.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#141415" },
    { media: "(prefers-color-scheme: light)", color: "#141415" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`dark ${geistSans.variable} ${geistMono.variable}`}
    >
      <body className="min-h-[100dvh] bg-[#141415] text-[#ededed] antialiased selection:bg-[#ededed] selection:text-[#141415]">
        {children}
        <Toaster
          theme="dark"
          position="bottom-right"
          closeButton
          offset={{ bottom: "24px", right: "24px" }}
          mobileOffset={{ bottom: "16px", right: "16px", left: "16px" }}
          toastOptions={{
            style: {
              background: "#19191b",
              border: "1px solid rgba(237, 237, 237, 0.14)",
              color: "#ededed",
              borderRadius: "8px",
            },
          }}
        />
      </body>
    </html>
  );
}
