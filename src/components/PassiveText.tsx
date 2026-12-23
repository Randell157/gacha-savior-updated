import type { PassivePart } from "@/lib/genshin/weaponDetails";

/** A weapon passive's text with its numbers picked out. Only the type is imported, so the large weapon data stays out. */
export default function PassiveText({ parts, valueClass = "font-semibold text-gold" }: { parts: PassivePart[]; valueClass?: string }) {
  return parts.map((part, i) => (
    <span key={i} className={part.value ? valueClass : undefined}>
      {part.text}
    </span>
  ));
}
