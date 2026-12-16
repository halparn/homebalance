"use client";
import dynamic from "next/dynamic";
const Household = dynamic(() => import("./household"), { ssr: false });
export default function Page() {
  return <Household />;
}
