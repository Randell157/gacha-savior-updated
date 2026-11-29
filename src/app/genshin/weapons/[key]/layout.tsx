import type { Metadata } from "next";
import { safeDecode } from "@/lib/utils";
import { weaponName } from "@/lib/genshin/weapons";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ key: string }>;
}): Promise<Metadata> {
  const { key } = await params;
  return { title: weaponName(safeDecode(key)) };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
