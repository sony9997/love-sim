import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "浮光恋曲 · 雾城大学",
  description: "带上相机，在雾城大学遇见新的故事。",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="zh-CN"><body className="antialiased">{children}</body></html>;
}
