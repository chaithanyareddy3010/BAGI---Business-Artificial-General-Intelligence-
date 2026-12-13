import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Mono, Host_Grotesk } from "next/font/google";
import "./globals.css";
import { ConvexClientProvider } from "@/components/ConvexClientProvider";

const host = Host_Grotesk({ variable: "--font-host-grotesk", subsets: ["latin"], weight: ["400", "500"] });
const mono = Atkinson_Hyperlegible_Mono({ variable: "--font-atkinson-mono", subsets: ["latin"], weight: ["400", "500"] });

export const metadata: Metadata = {
  title: "BAGI: find people publicly asking for your business",
  description:
    "Describe your business in one line. BAGI finds people publicly asking for your service across Reddit, X, Hacker News, Bluesky, Freelancer, Mastodon and the open web, and scores each post for buying intent.",
};

export const viewport: Viewport = { themeColor: "#15181c" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${host.variable} ${mono.variable} h-full`}>
      <body className="min-h-full">
        <ConvexClientProvider>{children}</ConvexClientProvider>
      </body>
    </html>
  );
}
