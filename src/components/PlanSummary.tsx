import { craftCount, shortCount, type Plan } from "@/lib/genshin/materialPlanner";

/** The sentence above a plan's materials: what's still short, and what crafting covers. */
export default function PlanSummary({ plan }: { plan: Plan }) {
  if (plan.materials.length === 0 && !plan.exp) return null;
  const short = shortCount(plan);
  const craft = craftCount(plan);
  const materials = (count: number) => `${count} ${count === 1 ? "material" : "materials"}`;
  if (!short && !craft) return <span className="font-semibold text-gold">You have everything this needs.</span>;
  if (!short) {
    return (
      <span className="font-semibold text-gold">
        You have everything this needs once you craft {materials(craft)} from lower tiers.
      </span>
    );
  }
  return (
    <>
      <span className="font-semibold text-foreground">{materials(short)}</span> still short.
      {craft > 0 && (
        <>
          {" "}
          <span className="font-semibold text-gold">You can craft {craft} more from lower tiers.</span>
        </>
      )}
    </>
  );
}

/** What the planner counts, under each plan's materials. */
export const CRAFTING_NOTE =
  "and crafting at the Alchemy bench (3 of one tier make 1 of the next). It doesn't count the Mora that crafting costs, resin or days.";
