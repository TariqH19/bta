import "./globals.css";
import "./core.css";
import type { Metadata } from "next";
export const metadata: Metadata = { title: "BTA Pay Sandbox", description: "Sandbox payment methods and checkout." };
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="en"><body>{children}</body></html>; }
