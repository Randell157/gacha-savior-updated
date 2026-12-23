import RarityIcon from "@/components/RarityIcon";
import { getWeaponRarity, weaponIcon } from "@/lib/genshin/weapons";

const SIZES = { sm: 36, card: 46, md: 56, lg: 72 };

/** A weapon's icon on its rarity colour: `sm` for table rows, `card` in the saved build card shapes, `md` for cards, `lg` on the weapon and character pages. */
export default function WeaponIcon({
  weaponKey,
  size = "md",
}: {
  weaponKey: string;
  size?: keyof typeof SIZES;
}) {
  return (
    <RarityIcon src={weaponIcon(weaponKey)} rarity={getWeaponRarity(weaponKey)} size={SIZES[size]} />
  );
}
