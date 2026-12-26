import { formatCharacterDisplayName, formatCharacterIconFilename } from "./utils.ts";

/**
 * Playable Genshin roster derived from portrait files (skins, Paimon,
 * Aether/Lumine excluded). `rarity` is 4 or 5, as genshin-db lists it (the
 * Traveler and the Wonderland Manekin count as 5).
 */
export const GENSHIN_CHARACTERS: { key: string; iconFile: string; rarity: 4 | 5 }[] = [
  { key: "Aino", iconFile: "Aino_Icon.png", rarity: 4 },
  { key: "Albedo", iconFile: "Albedo_Icon.png", rarity: 5 },
  { key: "Alhaitham", iconFile: "Alhaitham_Icon.png", rarity: 5 },
  { key: "Aloy", iconFile: "Aloy_Icon.png", rarity: 5 },
  { key: "Alyosha", iconFile: "Alyosha_Icon.png", rarity: 4 },
  { key: "Amber", iconFile: "Amber_Icon.png", rarity: 4 },
  { key: "Anastasya", iconFile: "Anastasya_Icon.png", rarity: 5 },
  { key: "AratakiItto", iconFile: "Arataki_Itto_Icon.png", rarity: 5 },
  { key: "Arlecchino", iconFile: "Arlecchino_Icon.png", rarity: 5 },
  { key: "Baizhu", iconFile: "Baizhu_Icon.png", rarity: 5 },
  { key: "Barbara", iconFile: "Barbara_Icon.png", rarity: 4 },
  { key: "Beidou", iconFile: "Beidou_Icon.png", rarity: 4 },
  { key: "Bennett", iconFile: "Bennett_Icon.png", rarity: 4 },
  { key: "Candace", iconFile: "Candace_Icon.png", rarity: 4 },
  { key: "Charlotte", iconFile: "Charlotte_Icon.png", rarity: 4 },
  { key: "Chasca", iconFile: "Chasca_Icon.png", rarity: 5 },
  { key: "Chevreuse", iconFile: "Chevreuse_Icon.png", rarity: 4 },
  { key: "Chiori", iconFile: "Chiori_Icon.png", rarity: 5 },
  { key: "Chongyun", iconFile: "Chongyun_Icon.png", rarity: 4 },
  { key: "Citlali", iconFile: "Citlali_Icon.png", rarity: 5 },
  { key: "Clorinde", iconFile: "Clorinde_Icon.png", rarity: 5 },
  { key: "Collei", iconFile: "Collei_Icon.png", rarity: 4 },
  { key: "Columbina", iconFile: "Columbina_Icon.png", rarity: 5 },
  { key: "Cyno", iconFile: "Cyno_Icon.png", rarity: 5 },
  { key: "Dahlia", iconFile: "Dahlia_Icon.png", rarity: 4 },
  { key: "Danica", iconFile: "Danica_Icon.png", rarity: 5 },
  { key: "Dehya", iconFile: "Dehya_Icon.png", rarity: 5 },
  { key: "Diluc", iconFile: "Diluc_Icon.png", rarity: 5 },
  { key: "Diona", iconFile: "Diona_Icon.png", rarity: 4 },
  { key: "Dori", iconFile: "Dori_Icon.png", rarity: 4 },
  { key: "Durin", iconFile: "Durin_Icon.png", rarity: 5 },
  { key: "Emilie", iconFile: "Emilie_Icon.png", rarity: 5 },
  { key: "Escoffier", iconFile: "Escoffier_Icon.png", rarity: 5 },
  { key: "Eula", iconFile: "Eula_Icon.png", rarity: 5 },
  { key: "Faruzan", iconFile: "Faruzan_Icon.png", rarity: 4 },
  { key: "Fischl", iconFile: "Fischl_Icon.png", rarity: 4 },
  { key: "Flins", iconFile: "Flins_Icon.png", rarity: 5 },
  { key: "Freminet", iconFile: "Freminet_Icon.png", rarity: 4 },
  { key: "Furina", iconFile: "Furina_Icon.png", rarity: 5 },
  { key: "Gaming", iconFile: "Gaming_Icon.png", rarity: 4 },
  { key: "Ganyu", iconFile: "Ganyu_Icon.png", rarity: 5 },
  { key: "Gorou", iconFile: "Gorou_Icon.png", rarity: 4 },
  { key: "HuTao", iconFile: "Hu_Tao_Icon.png", rarity: 5 },
  { key: "Iansan", iconFile: "Iansan_Icon.png", rarity: 4 },
  { key: "Ifa", iconFile: "Ifa_Icon.png", rarity: 4 },
  { key: "Illuga", iconFile: "Illuga_Icon.png", rarity: 4 },
  { key: "Ineffa", iconFile: "Ineffa_Icon.png", rarity: 5 },
  { key: "Jahoda", iconFile: "Jahoda_Icon.png", rarity: 4 },
  { key: "Jean", iconFile: "Jean_Icon.png", rarity: 5 },
  { key: "Kachina", iconFile: "Kachina_Icon.png", rarity: 4 },
  { key: "KaedeharaKazuha", iconFile: "Kaedehara_Kazuha_Icon.png", rarity: 5 },
  { key: "Kaeya", iconFile: "Kaeya_Icon.png", rarity: 4 },
  { key: "KamisatoAyaka", iconFile: "Kamisato_Ayaka_Icon.png", rarity: 5 },
  { key: "KamisatoAyato", iconFile: "Kamisato_Ayato_Icon.png", rarity: 5 },
  { key: "Kaveh", iconFile: "Kaveh_Icon.png", rarity: 4 },
  { key: "Keqing", iconFile: "Keqing_Icon.png", rarity: 5 },
  { key: "Kinich", iconFile: "Kinich_Icon.png", rarity: 5 },
  { key: "Kirara", iconFile: "Kirara_Icon.png", rarity: 4 },
  { key: "Klee", iconFile: "Klee_Icon.png", rarity: 5 },
  { key: "KujouSara", iconFile: "Kujou_Sara_Icon.png", rarity: 4 },
  { key: "KukiShinobu", iconFile: "Kuki_Shinobu_Icon.png", rarity: 4 },
  { key: "LanYan", iconFile: "Lan_Yan_Icon.png", rarity: 4 },
  { key: "Lauma", iconFile: "Lauma_Icon.png", rarity: 5 },
  { key: "Layla", iconFile: "Layla_Icon.png", rarity: 4 },
  { key: "Linnea", iconFile: "Linnea_Icon.png", rarity: 5 },
  { key: "Lisa", iconFile: "Lisa_Icon.png", rarity: 4 },
  { key: "Lohen", iconFile: "Lohen_Icon.png", rarity: 5 },
  { key: "Lynette", iconFile: "Lynette_Icon.png", rarity: 4 },
  { key: "Lyney", iconFile: "Lyney_Icon.png", rarity: 5 },
  { key: "Mavuika", iconFile: "Mavuika_Icon.png", rarity: 5 },
  { key: "Mika", iconFile: "Mika_Icon.png", rarity: 4 },
  { key: "Mitya", iconFile: "Mitya_Icon.png", rarity: 5 },
  { key: "Mona", iconFile: "Mona_Icon.png", rarity: 5 },
  { key: "Mualani", iconFile: "Mualani_Icon.png", rarity: 5 },
  { key: "Nahida", iconFile: "Nahida_Icon.png", rarity: 5 },
  { key: "Navia", iconFile: "Navia_Icon.png", rarity: 5 },
  { key: "Nefer", iconFile: "Nefer_Icon.png", rarity: 5 },
  { key: "Neuvillette", iconFile: "Neuvillette_Icon.png", rarity: 5 },
  { key: "Nicole", iconFile: "Nicole_Icon.png", rarity: 5 },
  { key: "Nilou", iconFile: "Nilou_Icon.png", rarity: 5 },
  { key: "Ningguang", iconFile: "Ningguang_Icon.png", rarity: 4 },
  { key: "Noelle", iconFile: "Noelle_Icon.png", rarity: 4 },
  { key: "Odette", iconFile: "Odette_Icon.png", rarity: 5 },
  { key: "Ororon", iconFile: "Ororon_Icon.png", rarity: 4 },
  { key: "Prune", iconFile: "Prune_Icon.png", rarity: 4 },
  { key: "Qiqi", iconFile: "Qiqi_Icon.png", rarity: 5 },
  { key: "RaidenShogun", iconFile: "Raiden_Shogun_Icon.png", rarity: 5 },
  { key: "Razor", iconFile: "Razor_Icon.png", rarity: 4 },
  { key: "Rosaria", iconFile: "Rosaria_Icon.png", rarity: 4 },
  { key: "Sandrone", iconFile: "Sandrone_Icon.png", rarity: 5 },
  { key: "SangonomiyaKokomi", iconFile: "Sangonomiya_Kokomi_Icon.png", rarity: 5 },
  { key: "Sayu", iconFile: "Sayu_Icon.png", rarity: 4 },
  { key: "Sethos", iconFile: "Sethos_Icon.png", rarity: 4 },
  { key: "Shenhe", iconFile: "Shenhe_Icon.png", rarity: 5 },
  { key: "ShikanoinHeizou", iconFile: "Shikanoin_Heizou_Icon.png", rarity: 4 },
  { key: "Sigewinne", iconFile: "Sigewinne_Icon.png", rarity: 5 },
  { key: "Skirk", iconFile: "Skirk_Icon.png", rarity: 5 },
  { key: "Sucrose", iconFile: "Sucrose_Icon.png", rarity: 4 },
  { key: "Tartaglia", iconFile: "Tartaglia_Icon.png", rarity: 5 },
  { key: "Thoma", iconFile: "Thoma_Icon.png", rarity: 4 },
  { key: "Tighnari", iconFile: "Tighnari_Icon.png", rarity: 5 },
  { key: "Traveler", iconFile: "Traveler_Icon.png", rarity: 5 },
  { key: "Valeriy", iconFile: "Valeriy_Icon.png", rarity: 4 },
  { key: "Varesa", iconFile: "Varesa_Icon.png", rarity: 5 },
  { key: "Varka", iconFile: "Varka_Icon.png", rarity: 5 },
  { key: "Venti", iconFile: "Venti_Icon.png", rarity: 5 },
  { key: "Vesna", iconFile: "Vesna_v2_Icon.png", rarity: 5 },
  { key: "Vodyanitsa", iconFile: "Vodyanitsa_Icon.png", rarity: 5 },
  { key: "Wanderer", iconFile: "Wanderer_Icon.png", rarity: 5 },
  { key: "WonderlandManekin", iconFile: "Wonderland_Manekin_Icon.png", rarity: 5 },
  { key: "Wriothesley", iconFile: "Wriothesley_Icon.png", rarity: 5 },
  { key: "Xiangling", iconFile: "Xiangling_Icon.png", rarity: 4 },
  { key: "Xianyun", iconFile: "Xianyun_Icon.png", rarity: 5 },
  { key: "Xiao", iconFile: "Xiao_Icon.png", rarity: 5 },
  { key: "Xilonen", iconFile: "Xilonen_Icon.png", rarity: 5 },
  { key: "Xingqiu", iconFile: "Xingqiu_Icon.png", rarity: 4 },
  { key: "Xinyan", iconFile: "Xinyan_Icon.png", rarity: 4 },
  { key: "YaeMiko", iconFile: "Yae_Miko_Icon.png", rarity: 5 },
  { key: "Yanfei", iconFile: "Yanfei_Icon.png", rarity: 4 },
  { key: "Yaoyao", iconFile: "Yaoyao_Icon.png", rarity: 4 },
  { key: "Yelan", iconFile: "Yelan_Icon.png", rarity: 5 },
  { key: "Yoimiya", iconFile: "Yoimiya_Icon.png", rarity: 5 },
  { key: "YumemizukiMizuki", iconFile: "Yumemizuki_Mizuki_Icon.png", rarity: 5 },
  { key: "YunJin", iconFile: "Yun_Jin_Icon.png", rarity: 4 },
  { key: "Zhongli", iconFile: "Zhongli_Icon.png", rarity: 5 },
  { key: "Zibai", iconFile: "Zibai_Icon.png", rarity: 5 },
];

export function normalizeCharacterKey(key: string): string {
  return key.toLowerCase().replace(/[\s_'-]/g, "");
}

const ROSTER_BY_KEY = new Map(GENSHIN_CHARACTERS.map((c) => [normalizeCharacterKey(c.key), c]));

/** Matches a roster or GOOD key to its roster entry key; any Traveler variant is the Traveler. */
export function rosterKey(key: string): string {
  const normalized = normalizeCharacterKey(key);
  return normalized.startsWith("traveler") ? "traveler" : normalized;
}

const TRAVELER_SPELLINGS = new Map(
  ["", "Anemo", "Geo", "Electro", "Dendro", "Hydro", "Pyro", "Cryo"].map((element) => {
    const key = `Traveler${element}`;
    return [normalizeCharacterKey(key), key];
  })
);

/**
 * The proper spelling of a character key typed in any capitals, such as in an
 * address ("anastasya" → "Anastasya", "travelerpyro" → "TravelerPyro"). A key
 * that names nobody comes back as it is.
 */
export function properCharacterKey(key: string): string {
  const normalized = normalizeCharacterKey(key);
  return TRAVELER_SPELLINGS.get(normalized) ?? ROSTER_BY_KEY.get(normalized)?.key ?? key;
}

/** The name in a character page's heading and tab title, from an address or an export key. A Traveler is just "Traveler". */
export function characterPageName(key: string): string {
  if (rosterKey(key) === "traveler") return "Traveler";
  return formatCharacterDisplayName(properCharacterKey(key));
}

/** The address of a character's page. Every Traveler's is plain "Traveler", whatever their element. */
export function characterHref(key: string): string {
  const name = rosterKey(key) === "traveler" ? "Traveler" : key;
  return `/genshin/characters/${encodeURIComponent(name)}`;
}

/**
 * Portrait path for any roster or GOOD character key, from the roster's own
 * filename (so "AratakiItto" finds "Arataki_Itto_Icon.png"). Falls back to
 * formatCharacterIconFilename for characters missing from the roster.
 */
export function getCharacterPortrait(key: string): string {
  return `/character-portraits/${ROSTER_BY_KEY.get(rosterKey(key))?.iconFile ?? formatCharacterIconFilename(key)}`;
}

/** Rarity of a roster or GOOD character key; any Traveler variant counts as the Traveler. */
export function getCharacterRarity(key: string): 4 | 5 | undefined {
  return ROSTER_BY_KEY.get(rosterKey(key))?.rarity;
}

/** The rarity's edge color (Codex): gold 5★, purple 4★, blue 3★, the gold rule otherwise. */
export function rarityEdge(rarity: number | undefined): string {
  if (rarity === 5) return "border-rarity-5";
  if (rarity === 4) return "border-rarity-4";
  if (rarity === 3) return "border-rarity-3";
  return "border-line";
}

/** The rarity's text color, measured for the ground and the panel; empty below 3★. */
export function rarityText(rarity: number | undefined): string {
  if (rarity === 5) return "text-rarity-5-text";
  if (rarity === 4) return "text-rarity-4-text";
  if (rarity === 3) return "text-rarity-3-text";
  return "";
}

/**
 * The tile behind a character portrait or item icon (Codex): the art ground
 * with a 1 px edge in the rarity's color (see `rarityEdge`).
 */
export function rarityBackground(rarity: number | undefined): string {
  return `border bg-art ${rarityEdge(rarity)}`;
}
