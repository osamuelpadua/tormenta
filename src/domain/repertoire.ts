import {
  ATTRIBUTES,
  CATALOG,
  CLASS_MAP,
  ENTRY_MAP,
  RACE_MAP,
  SKILLS,
  XP,
  slug,
} from "../data/rules";
import { ITEM_TEMPLATES, automaticEntries, uid } from "./character";
import { usageFor } from "./effects";
import type { Acquisition, CatalogEntry, Character, Modifier } from "./types";

// Powers written by the player live among the other acquisitions. Their text
// is kept in `choices`; bonuses are sheet modifiers that point back to them.
const CUSTOM = "personalizado:";
export const isCustom = (a: Acquisition) => a.entryId.startsWith(CUSTOM);
export interface CustomPower {
  name: string;
  description: string;
  cost: number;
  spell: boolean;
  source: string;
  level: number;
  modifiers: Modifier[];
}
export function customPower(c: Character, a: Acquisition): CustomPower {
  return {
    name: a.choices.name || "Poder personalizado",
    description: a.choices.description ?? "",
    cost: Number(a.choices.cost) || 0,
    spell: a.choices.kind === "spell",
    source: a.source,
    level: a.level,
    modifiers: c.modifiers.filter((m) => m.sourceId === a.id),
  };
}
export function saveCustomPower(
  c: Character,
  power: CustomPower,
  id?: string,
): Character {
  const old = c.acquisitions.find((a) => a.id === id);
  const key = old?.id ?? uid();
  const saved: Acquisition = {
    id: key,
    entryId: old?.entryId ?? CUSTOM + key,
    level: power.level,
    source: power.source,
    favorite: old?.favorite ?? false,
    prepared: true,
    choices: {
      name: power.name.trim(),
      description: power.description.trim(),
      cost: String(power.cost),
      kind: power.spell ? "spell" : "power",
    },
  };
  return {
    ...c,
    acquisitions: old
      ? c.acquisitions.map((a) => (a.id === key ? saved : a))
      : [...c.acquisitions, saved],
    modifiers: [
      ...c.modifiers.filter((m) => m.sourceId !== key),
      ...power.modifiers.map((m) => ({
        ...m,
        label: power.name.trim(),
        source: "ajuste" as const,
        sourceId: key,
      })),
    ],
  };
}
export const removeAcquisition = (c: Character, id: string): Character => ({
  ...c,
  acquisitions: c.acquisitions.filter((a) => a.id !== id),
  modifiers: c.modifiers.filter((m) => m.sourceId !== id),
});

export const acquisitionName = (a: Acquisition) =>
  isCustom(a)
    ? a.choices.name || "Poder personalizado"
    : (ENTRY_MAP.get(a.entryId)?.name ?? "Poder não reconhecido");

const PROFICIENCIES: Record<string, string> = {
  marciais: "Armas marciais",
  pesadas: "Armaduras pesadas",
  escudos: "Escudos",
  fogo: "Armas de fogo",
  exoticas: "Arma exótica",
};
/** The decisions inside a power, in words: "Força", "Espada longa"… */
export function choiceSummary(a: Acquisition): string {
  if (isCustom(a)) return "";
  const v = a.choices;
  const skill = (id?: string) => SKILLS.find((s) => s.id === id)?.name;
  return [
    ATTRIBUTES.find((x) => x.id === v.attribute)?.name,
    ITEM_TEMPLATES.find((i) => i.id === v.weapon)?.name,
    v.spell && ENTRY_MAP.get(v.spell)?.name,
    v.proficiency && (PROFICIENCIES[v.proficiency] ?? v.proficiency),
    v.school,
    v.familiar,
    v.partnerType,
    v.name,
    skill(v.skill1),
    skill(v.skill2),
    skill(v.skill3),
    v.notes,
  ]
    .filter(Boolean)
    .join(" · ");
}

export interface RepertoireItem {
  key: string;
  name: string;
  entry?: CatalogEntry;
  acquisition?: Acquisition;
  /** Decisions made for this power. */
  detail: string;
  description: string;
  /** Used on purpose, normally paying PM. The rest is always on. */
  active: boolean;
  cost?: number;
}
export interface RepertoireGroup {
  id: string;
  name: string;
  items: RepertoireItem[];
}
const SOURCE_ORDER = ["raca", "origem", "devocao"];

/** Everything the character can do, grouped by where it came from. */
export function repertoire(c: Character, spells: boolean): RepertoireGroup[] {
  const groups = new Map<string, RepertoireGroup>();
  const put = (id: string, name: string, item: RepertoireItem) => {
    if (!groups.has(id)) groups.set(id, { id, name, items: [] });
    groups.get(id)!.items.push(item);
  };
  const race = RACE_MAP.get(c.raceId)?.name ?? "";
  const fromEntry = (e: CatalogEntry, a?: Acquisition): RepertoireItem => {
    const usage = usageFor(c, e);
    return {
      key: a?.id ?? e.id,
      name: e.name,
      entry: e,
      acquisition: a,
      detail: a ? choiceSummary(a) : "",
      description: e.description,
      active: usage.active,
      cost: e.cost ?? (usage.active ? usage.minimum : undefined),
    };
  };
  const place = (item: RepertoireItem, circle?: number) => {
    const source = item.acquisition?.source ?? "";
    if (spells)
      return circle
        ? put(`circulo-${circle}`, `${circle}º círculo`, item)
        : put("personalizadas", "Personalizadas", item);
    if (CLASS_MAP.has(source))
      return put(source, CLASS_MAP.get(source)!.name, item);
    if (slug(source) === "raca") return put("raca", `Raça · ${race}`, item);
    if (slug(source) === "origem")
      return put(
        "origem",
        `Origem${c.originId ? ` · ${ENTRY_MAP.get(c.originId)?.name}` : ""}`,
        item,
      );
    if (slug(source) === "devocao")
      return put(
        "devocao",
        `Devoção${c.deityId ? ` · ${ENTRY_MAP.get(c.deityId)?.name}` : ""}`,
        item,
      );
    return put("outros", "Outros poderes", item);
  };
  for (const e of automaticEntries(c)) {
    if ((e.kind === "spell") !== spells) continue;
    const item = fromEntry(e);
    if (spells) place(item, e.circle);
    else if (e.kind === "ability") {
      const cls = [...CLASS_MAP.values()].find((x) => x.name === e.group);
      put(cls?.id ?? slug(e.group), e.group, item);
    } else put("raca", `Raça · ${race}`, item);
  }
  for (const a of c.acquisitions) {
    if (isCustom(a)) {
      const power = customPower(c, a);
      if (power.spell !== spells) continue;
      place({
        key: a.id,
        name: power.name,
        acquisition: a,
        detail: "Criado por você",
        description: power.description,
        active: power.cost > 0,
        cost: power.cost || undefined,
      });
      continue;
    }
    const e = ENTRY_MAP.get(a.entryId);
    if (e && (e.kind === "spell") === spells) place(fromEntry(e, a), e.circle);
  }
  const classes = [...new Set(c.levels.map((l) => l.classId))];
  const order = [...classes, ...SOURCE_ORDER];
  const rank = (id: string) =>
    order.includes(id) ? order.indexOf(id) : order.length;
  return [...groups.values()].sort((a, b) =>
    spells
      ? a.id.localeCompare(b.id, "pt-BR", { numeric: true })
      : rank(a.id) - rank(b.id),
  );
}

export interface JourneyLevel {
  level: number;
  classId: string;
  className: string;
  classLevel: number;
  reached: boolean;
  /** What the class table grants, linked to the library when possible. */
  gains: { name: string; entry?: CatalogEntry }[];
  acquisitions: Acquisition[];
  notes: string;
  xp: number;
}
/** Level by level, what was chosen and what the class still has to offer. */
export function journey(
  c: Character,
  nextClass = c.levels.at(-1)!.classId,
): JourneyLevel[] {
  const counts = new Map<string, number>();
  return Array.from({ length: 20 }, (_, i) => {
    const level = i + 1;
    const saved = c.levels[i];
    const classId = saved?.classId ?? nextClass;
    const cls = CLASS_MAP.get(classId)!;
    const n = (counts.get(classId) ?? 0) + 1;
    counts.set(classId, n);
    const text = (cls.progression as Record<string, string>)[String(n)] ?? "";
    return {
      level,
      classId,
      className: cls.name,
      classLevel: n,
      reached: !!saved,
      gains: text
        // Commas inside parentheses belong to the same feature.
        .split(/,\s*(?![^(]*\))/)
        .map((name) => name.trim())
        .filter((name) => name && !/^[-—–]+$/.test(name))
        .map((name) => ({
          name: name[0].toUpperCase() + name.slice(1),
          entry: CATALOG.find(
            (e) =>
              e.kind === "ability" &&
              e.group === cls.name &&
              slug(name).startsWith(slug(e.name)),
          ),
        })),
      acquisitions: saved
        ? c.acquisitions.filter(
            (a) => Math.min(Math.max(1, a.level), c.levels.length) === level,
          )
        : [],
      notes: saved?.notes ?? "",
      xp: XP[i] ?? 0,
    };
  });
}
