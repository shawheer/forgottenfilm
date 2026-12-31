import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Forgotten Film · Find a movie from a memory",
  description: "Describe a scene you remember and follow the clues to rediscover the film.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
