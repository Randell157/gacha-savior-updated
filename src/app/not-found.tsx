import Link from "next/link";
import { Button } from "@/components/ui/button";
import StatusCard from "@/components/StatusCard";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <StatusCard mark="?" title="Page not found" text="We couldn't find the page you were looking for.">
      <Button asChild className="mt-6">
        <Link href="/">Go home</Link>
      </Button>
    </StatusCard>
  );
}
