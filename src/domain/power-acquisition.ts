import { ENTRY_MAP, slug } from "../data/rules";
import type { Acquisition, CatalogEntry } from "./types";

const repeatable =
  /(?:pode escolher (?:este poder )?|pode ser escolhido )\s*(?:outras vezes|várias vezes|mais de uma vez|quantas vezes quiser|novamente para)/i;

export const isRepeatablePower = (entry: CatalogEntry) =>
  entry.name === "Aumento de Atributo" ||
  repeatable.test(entry.description.replace(/\s+/g, " "));

// Equivalent class powers have separate catalog records. Other kinds may
// share a name without representing the same feature.
const powerKey = (entry: CatalogEntry) =>
  entry.kind === "classPower" ? `classPower:${slug(entry.name)}` : entry.id;

const variantFields: Record<string, string> = {
  "Aumento de Atributo": "attribute",
  "Foco em Arma": "weapon",
  "Especialização em Arma": "weapon",
  "Foco em Magia": "spell",
  "Companheiro Animal": "partnerType",
  Proficiência: "proficiency",
};

const tier = (level: number) =>
  level < 5 ? 0 : level < 11 ? 1 : level < 17 ? 2 : 3;

export function powerAcquisitionKey(
  entry: CatalogEntry,
  acquisition: Acquisition,
) {
  if (entry.kind === "spell") return undefined;
  const identity = powerKey(entry);
  if (!isRepeatablePower(entry)) return identity;
  const field = variantFields[entry.name];
  const variant = field && acquisition.choices[field]?.trim();
  if (!variant) return undefined;
  return entry.name === "Aumento de Atributo"
    ? `${identity}:${variant}:${tier(acquisition.level)}`
    : `${identity}:${variant}`;
}

export function powerAlreadyAdded(
  entry: CatalogEntry,
  entries: readonly CatalogEntry[],
) {
  return (
    entry.kind !== "spell" &&
    !isRepeatablePower(entry) &&
    entries.some((other) => powerKey(other) === powerKey(entry))
  );
}

export function powerDuplicates(acquisitions: readonly Acquisition[]) {
  const counts = new Map<string, { name: string; count: number }>();
  for (const acquisition of acquisitions) {
    const entry = ENTRY_MAP.get(acquisition.entryId);
    if (!entry) continue;
    const key = powerAcquisitionKey(entry, acquisition);
    if (key)
      counts.set(key, {
        name: entry.name,
        count: (counts.get(key)?.count ?? 0) + 1,
      });
  }
  return counts;
}

export function newPowerDuplicate(
  before: readonly Acquisition[],
  after: readonly Acquisition[],
) {
  const existing = powerDuplicates(before);
  return [...powerDuplicates(after)].find(
    ([key, { count }]) => count > Math.max(1, existing.get(key)?.count ?? 0),
  )?.[1].name;
}

export function powerVariantAlreadyAdded(
  entry: CatalogEntry,
  acquisition: Acquisition,
  field: string,
  value: string,
  acquisitions: readonly Acquisition[],
) {
  if (variantFields[entry.name] !== field) return false;
  const key = powerAcquisitionKey(entry, {
    ...acquisition,
    choices: { ...acquisition.choices, [field]: value },
  });
  return (
    !!key &&
    acquisitions.some((other) => {
      if (other.id === acquisition.id) return false;
      const otherEntry = ENTRY_MAP.get(other.entryId);
      return otherEntry && powerAcquisitionKey(otherEntry, other) === key;
    })
  );
}
