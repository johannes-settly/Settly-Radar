import type { Metadata } from "next";
import { Instrument_Sans, Roboto, Roboto_Mono } from "next/font/google";
import "./globals.css";

const instrument = Instrument_Sans({ variable: "--font-instrument-sans", subsets: ["latin"], weight: ["500", "600"] });
const roboto = Roboto({ variable: "--font-roboto", subsets: ["latin"], weight: ["400", "500"] });
const robotoMono = Roboto_Mono({ variable: "--font-roboto-mono", subsets: ["latin"], weight: ["400", "500"] });

export const metadata: Metadata = {
  title: { default: "Radar", template: "%s · Radar" },
  description: "Settly Radar: which companies to contact this week, and why",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${instrument.variable} ${roboto.variable} ${robotoMono.variable} antialiased`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
