import { CardHeader, CardTitle } from "@/components/ui/card";

export type CardIcon = React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

/** The top of a card on About and Contact: a gold icon over the card's title. */
export default function IconCardHeader({ icon: Icon, title }: { icon: CardIcon; title: string }) {
  return (
    <CardHeader className="pb-2">
      <Icon className="h-6 w-6 text-gold" aria-hidden />
      <CardTitle className="pt-2 font-display text-base tracking-[0.03em]">{title}</CardTitle>
    </CardHeader>
  );
}
