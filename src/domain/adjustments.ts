import { ATTRIBUTES, CLASS_MAP, SKILLS, sign, slug } from "../data/rules";
import { calculate } from "./calculate";
import { acquisitionName } from "./repertoire";
import type {
  Attribute,
  Character,
  DerivedValue,
  Modifier,
  SkillTraining,
} from "./types";

// Any number on the sheet can be set by the player. The rules keep being
// calculated underneath: the difference is stored as one manual modifier per
// value, so it can be seen in the breakdown and removed at any time.
export interface AdjustTarget {
  id: string;
  name: string;
  signed?: boolean;
  unit?: string;
  step?: number;
}
export interface TargetGroup {
  name: string;
  targets: AdjustTarget[];
}
const manualId = (target: string) => `ajuste:${target}`;

export const craftSkills = (c: Character) =>
  c.crafts.map((name) => ({
    id: `oficio-${slug(name)}`,
    name: `Ofício (${name})`,
  }));

export function targetGroups(c: Character): TargetGroup[] {
  return [
    {
      name: "Vida, mana e defesa",
      targets: [
        { id: "hp", name: "PV máximos" },
        { id: "mp", name: "PM máximos" },
        { id: "defense", name: "Defesa" },
        { id: "rd", name: "Redução de dano" },
        { id: "speed", name: "Deslocamento", unit: "m", step: 1.5 },
        { id: "capacity", name: "Capacidade de carga", unit: "espaços" },
      ],
    },
    {
      name: "Atributos",
      targets: ATTRIBUTES.map((a) => ({
        id: `attribute:${a.id}`,
        name: a.name,
        signed: true,
      })),
    },
    {
      name: "Perícias",
      targets: [
        ...SKILLS.filter((s) => s.id !== "oficio"),
        ...craftSkills(c),
      ].map((s) => ({ id: `skill:${s.id}`, name: s.name, signed: true })),
    },
  ];
}
export const findTarget = (c: Character, id: string) =>
  targetGroups(c)
    .flatMap((g) => g.targets)
    .find((t) => t.id === id);

export function targetValue(c: Character, target: string): DerivedValue {
  if (target === "speed") {
    // Conditions halve or stop movement after everything else. The value the
    // player edits is the one the character has when free of them.
    const free = { ...c, effects: c.effects.filter((e) => !e.condition) };
    return calculate(free).speed;
  }
  const d = calculate(c);
  if (target.startsWith("attribute:"))
    return d.attributes[target.slice(10) as Attribute];
  if (target.startsWith("skill:"))
    return d.skills[target.slice(6)] ?? { total: 0, components: [] };
  return d[target as "hp" | "mp" | "defense" | "rd" | "capacity"];
}
export const manualModifier = (c: Character, target: string) =>
  c.modifiers.find((m) => m.id === manualId(target));
export const isFixed = (c: Character, target: string) =>
  manualModifier(c, target)?.operation === "set";

export const clearTotal = (c: Character, target: string): Character => ({
  ...c,
  modifiers: c.modifiers.filter((m) => m.id !== manualId(target)),
});

/**
 * Makes `target` show `total`. By default the difference to the calculated
 * value is stored, so levels and items keep counting. With `fixed`, the base
 * is replaced and stops following the rules; bonuses in play still add up.
 */
export function setTotal(
  c: Character,
  target: string,
  total: number,
  fixed = false,
): Character {
  const clean = clearTotal(c, target);
  const modifier: Modifier = {
    id: manualId(target),
    label: fixed ? "Valor fixado por você" : "Seu ajuste",
    target,
    value: 0,
    source: "ajuste",
    sourceId: manualId(target),
  };
  const withModifier = (m: Modifier) => ({
    ...clean,
    modifiers: [...clean.modifiers, m],
  });
  if (!fixed) {
    const value = total - targetValue(clean, target).total;
    return value ? withModifier({ ...modifier, value }) : clean;
  }
  const at = (value: number) =>
    withModifier({ ...modifier, operation: "set", value });
  const zero = targetValue(at(0), target).total;
  const slope = targetValue(at(1), target).total - zero || 1;
  return at((total - zero) / slope);
}

export function setTrained(
  c: Character,
  skill: string,
  trained: boolean,
): Character {
  const others = c.trained.filter((t) => t.id !== skill);
  const training: SkillTraining = c.trained.find((t) => t.id === skill) ?? {
    id: skill,
    source: "Edição da ficha",
    level: c.levels.length,
  };
  return { ...c, trained: trained ? [...others, training] : others };
}

/** Takes back the last level together with what was chosen in it. */
export function removeLastLevel(c: Character): Character {
  const level = c.levels.length;
  if (level < 2) return c;
  const chosen = [...c.levels[level - 1].powers];
  const acquisitions = c.acquisitions.filter((a) => {
    const at = a.level === level ? chosen.indexOf(a.entryId) : -1;
    if (at < 0) return true;
    chosen.splice(at, 1);
    return false;
  });
  const next = { ...c, levels: c.levels.slice(0, -1), acquisitions };
  const d = calculate(next);
  return {
    ...next,
    hp: Math.min(c.hp, d.hp.total),
    mp: Math.max(0, Math.min(c.mp, d.mp.total)),
  };
}

const TEXT_FIELDS: [keyof Character, string][] = [
  ["name", "Nome"],
  ["player", "Jogador"],
  ["raceId", "Raça"],
  ["originId", "Origem"],
  ["deityId", "Divindade"],
  ["age", "Idade"],
  ["alignment", "Alinhamento"],
  ["concept", "Conceito"],
  ["appearance", "Aparência"],
  ["personality", "Personalidade"],
  ["biography", "História"],
  ["notes", "Anotações"],
  ["xp", "XP"],
  ["advancement", "Modo de evolução"],
  ["racialChoices", "Atributos raciais"],
  ["crafts", "Ofícios"],
  ["choices", "Escolhas de classe"],
];

/** What changed between two versions of a sheet, for the adventure log. */
export function describeEdit(before: Character, after: Character): string {
  const parts: string[] = [];
  const same = (a: unknown, b: unknown) =>
    JSON.stringify(a) === JSON.stringify(b);
  for (const [key, label] of TEXT_FIELDS)
    if (!same(before[key], after[key])) parts.push(label);
  if (!same(before.levels, after.levels))
    parts.push(
      before.levels.length === after.levels.length
        ? `Classes: ${[...new Set(after.levels.map((l) => l.classId))]
            .map((id) => CLASS_MAP.get(id)?.name)
            .join(" / ")}`
        : `Nível ${before.levels.length} → ${after.levels.length}`,
    );
  // Attributes first: they explain most of the other changes.
  const [resources, attributes, skills] = targetGroups(after);
  for (const t of [attributes, resources, skills].flatMap((g) => g.targets)) {
    const a = targetValue(before, t.id).total;
    const b = targetValue(after, t.id).total;
    if (a !== b)
      parts.push(
        `${t.name} ${t.signed ? sign(a) : a} → ${t.signed ? sign(b) : b}`,
      );
  }
  for (const [key, label] of [
    ["hp", "PV atuais"],
    ["mp", "PM atuais"],
  ] as const)
    if (before[key] !== after[key])
      parts.push(`${label} ${before[key]} → ${after[key]}`);
  const lists = [
    [before.acquisitions, after.acquisitions, acquisitionName],
    [before.attacks, after.attacks, (a: { name: string }) => a.name],
    [before.inventory, after.inventory, (a: { name: string }) => a.name],
  ] as unknown as [
    { id: string }[],
    { id: string }[],
    (x: { id: string }) => string,
  ][];
  for (const [a, b, name] of lists) {
    for (const x of b) {
      const old = a.find((y) => y.id === x.id);
      if (!old) parts.push(`+ ${name(x)}`);
      else if (!same(old, x)) parts.push(name(x));
    }
    for (const x of a)
      if (!b.some((y) => y.id === x.id)) parts.push(`− ${name(x)}`);
  }
  if (!parts.length)
    return same(before.modifiers, after.modifiers)
      ? "Sem mudanças"
      : "Bônus extras";
  const shown = parts.slice(0, 6).join(" · ");
  return parts.length > 6 ? `${shown} · e mais ${parts.length - 6}` : shown;
}
