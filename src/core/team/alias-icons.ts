/**
 * Карта «псевдоним → иконка» для брендовых аватаров. Метки всех трёх наборов
 * уникальны, поэтому одного словаря достаточно без знания темы команды.
 * Значения — имена файлов из public/brand/{animals,icons/nature,icons/space}.
 */

export type AliasIconKind = "animal" | "nature" | "space";

export interface AliasAvatar {
  kind: AliasIconKind;
  name: string;
}

const ANIMAL_ICONS: Record<string, string> = {
  Выдра: "otter",
  Тигр: "tiger",
  Зебра: "zebra",
  Сова: "owl",
  Барсук: "badger",
  Лиса: "fox",
  Енот: "raccoon",
  Дельфин: "otter",
  Ёж: "hedgehog",
  Кит: "otter",
  Лось: "deer",
  Панда: "bear",
  Рысь: "lynx",
  Сокол: "owl",
  Черепаха: "badger",
};

const NATURE_ICONS: Record<string, string> = {
  Кедр: "pine",
  Лиственница: "pine",
  Клён: "tree",
  Ива: "tree",
  Ольха: "tree",
  Ясень: "tree",
  Рябина: "tree",
  Боярышник: "tree",
  Папоротник: "fern",
  Вереск: "sprout",
  Мох: "sprout",
  Ромашка: "sprout",
  Лаванда: "sprout",
  Полынь: "sprout",
  Тростник: "water",
};

const SPACE_ICONS: Record<string, string> = {
  Комета: "comet",
  Метеор: "comet",
  Орбита: "orbit",
  Спутник: "orbit",
  Галактика: "orbit",
  Эклиптика: "orbit",
  Созвездие: "constellation",
  Пульсар: "star",
  Квазар: "star",
  Радиант: "star",
  Зенит: "star",
  Туманность: "star",
  Астероид: "planet",
  Перигей: "planet",
  Апогей: "planet",
};

const ALIAS_ICONS: Record<string, AliasAvatar> = {};

for (const [label, name] of Object.entries(ANIMAL_ICONS)) {
  ALIAS_ICONS[label] = { kind: "animal", name };
}
for (const [label, name] of Object.entries(NATURE_ICONS)) {
  ALIAS_ICONS[label] = { kind: "nature", name };
}
for (const [label, name] of Object.entries(SPACE_ICONS)) {
  ALIAS_ICONS[label] = { kind: "space", name };
}

const FALLBACK: AliasAvatar = { kind: "animal", name: "otter" };

/** Аватар по метке псевдонима; без метки — нейтральный фолбэк. */
export function aliasAvatar(label: string | null | undefined): AliasAvatar {
  if (!label) return FALLBACK;
  return ALIAS_ICONS[label] ?? FALLBACK;
}

/** Набор псевдонимов по его названию («Животные», «Природа», «Космос»). */
const THEME_AVATARS: Record<string, AliasAvatar> = {
  Животные: { kind: "animal", name: "otter" },
  Природа: { kind: "nature", name: "sprout" },
  Космос: { kind: "space", name: "star" },
};

export function themeAvatar(themeTitle: string | null | undefined): AliasAvatar {
  if (themeTitle) return THEME_AVATARS[themeTitle] ?? FALLBACK;
  return FALLBACK;
}
