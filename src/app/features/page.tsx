import { cookies } from "next/headers";
import GenshinFeatures from "@/components/GenshinFeatures";
import PageShell from "@/components/PageShell";
import { SIGNED_IN_COOKIE } from "@/lib/signedInCookie";

/** Reads the hint cookie, so the first HTML already fits a signed-in or signed-out visitor and nothing jumps. */
export default async function FeaturesPage() {
  const cookieStore = await cookies();
  return (
    <PageShell title="Features" panel="none">
      <GenshinFeatures signedInHint={cookieStore.get(SIGNED_IN_COOKIE)?.value === "1"} />
    </PageShell>
  );
}
