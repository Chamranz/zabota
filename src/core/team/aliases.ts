export interface AliasCandidate {
  id: string;
  label: string;
}

/**
 * Свободный псевдоним из набора команды. Инъекция random позволяет
 * тестировать выбор без случайности.
 */
export function pickAvailableAlias<T extends AliasCandidate>(
  aliases: readonly T[],
  takenLabels: ReadonlySet<string>,
  random: () => number = Math.random,
): T | null {
  const available = aliases.filter((alias) => !takenLabels.has(alias.label));

  if (available.length === 0) return null;

  const rawIndex = Math.floor(random() * available.length);
  const index = Math.min(Math.max(rawIndex, 0), available.length - 1);

  return available[index] ?? null;
}
