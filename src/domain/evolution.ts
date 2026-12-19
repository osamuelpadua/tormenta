import { ATTRIBUTES, ENTRY_MAP, XP, knownSpellCount } from "../data/rules";
import { calculate } from "./calculate";
import { validatePrerequisites } from "./character";
import { isRepeatablePower, powerOptions, validation } from "./creation";
import type { Acquisition, Character, CatalogEntry } from "./types";

export const advancementXp = (c: Character) =>
  c.advancement === "xp" ? Math.max(0, (XP[c.levels.length] ?? 0) - c.xp) : 0;

export const classSpell = (a: Acquisition, source: string) =>
  a.source === source &&
  ENTRY_MAP.get(a.entryId)?.kind === "spell" &&
  a.mode !== "formula" &&
  a.mode !== "device";

export function evolutionSpells(
  current: Character,
  draft: Character,
  source: string,
) {
  const before = knownSpellCount(current, source);
  const after = knownSpellCount(draft, source);
  const known = current.acquisitions.filter((a) =>
    classSpell(a, source),
  ).length;
  // Excess spells may already cover the new quota. Missing spells from older
  // levels are a separate sheet correction.
  return Math.max(0, Math.min(after - before, after - known));
}

export function evolutionPowers(
  current: Character,
  draft: Character,
  source: string,
) {
  const d = calculate(draft);
  const attrs = Object.fromEntries(
    ATTRIBUTES.map((a) => [a.id, d.attributes[a.id].total]),
  );
  const learned = new Set(
    current.acquisitions.flatMap((a) => {
      const entry = ENTRY_MAP.get(a.entryId);
      return entry && entry.kind !== "spell" ? [entry.name] : [];
    }),
  );
  return powerOptions(draft, source).map((entry) => {
    return {
      entry,
      reason:
        learned.has(entry.name) && !isRepeatablePower(entry)
          ? "Já aprendido em outro nível ou origem."
          : validatePrerequisites(draft, entry, attrs).join(" "),
    };
  });
}

export function powerChoiceIssue(
  entry: CatalogEntry,
  a: Acquisition,
): string | undefined {
  const choices: Record<string, [string, string]> = {
    "Aumento de Atributo": ["attribute", "Escolha qual atributo aumentar."],
    Proficiência: ["proficiency", "Escolha uma proficiência."],
    "Foco em Arma": ["weapon", "Escolha a arma do poder Foco em Arma."],
    "Especialização em Arma": ["weapon", "Escolha a arma da especialização."],
    "Mestre em Arma": ["weapon", "Escolha a arma do poder Mestre em Arma."],
    "Foco em Magia": ["spell", "Escolha a magia do poder Foco em Magia."],
    Familiar: ["familiar", "Escolha o animal do poder Familiar."],
    "Companheiro Animal": [
      "partnerType",
      "Escolha o tipo do companheiro animal.",
    ],
    "Especialista em Escola": [
      "school",
      "Escolha a escola de Especialista em Escola.",
    ],
    "Mestre em Escola": ["school", "Escolha a escola de Mestre em Escola."],
  };
  const choice = choices[entry.name];
  if (choice && !a.choices[choice[0]]?.trim()) return choice[1];
}

export function newEvolutionErrors(current: Character, draft: Character) {
  const previous = new Set(validation(current).errors);
  return validation(draft, false, { checkSpellMinimum: false }).errors.filter(
    (error) => !previous.has(error),
  );
}
