import type { Metadata } from "next";
import { characterPageName } from "@/lib/genshinCharacters";
import { safeDecode } from "@/lib/utils";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ key: string }>;
}): Promise<Metadata> {
  const { key } = await params;
  return { title: characterPageName(safeDecode(key)) };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
