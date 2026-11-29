import { notFound } from "next/navigation";
import DesignShowcase from "./DesignShowcase";

// Every Codex token and restyled component, in both themes (docs/DESIGN_SYSTEM.md).
// Only in development: a production build answers this route with the 404 page.
export default function DesignPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <DesignShowcase />;
}
