import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Resoloop",
  description:
    "See which message your market responds to, and what to post next.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
