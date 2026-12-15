import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Boardroom",
  description: "Vom Business Angel zum Investment-Mogul: Sitze in Beiräten, entscheide mit und lerne, wie Firmen wirklich funktionieren.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "light",
  themeColor: "#082c35",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="de" className={geist.variable}>
      <body>{children}</body>
    </html>
  );
}
