"use client";
import dynamic from "next/dynamic";

const Companion = dynamic(() => import("../../desktop/Companion"), { ssr: false });
export default function DesktopPreview() {
  return <Companion/>;
}
