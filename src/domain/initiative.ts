export interface Combatant {
  id: string;
  name: string;
  initiative: number;
  // Set for a character of the campaign, whose resources live on the sheet.
  characterId?: string;
  hp?: number;
  maxHp?: number;
  defense?: number;
  note?: string;
}
export interface Encounter {
  round: number;
  // Whose turn it is; undefined until the first turn.
  currentId?: string;
  combatants: Combatant[];
}
export const emptyEncounter = (): Encounter => ({ round: 1, combatants: [] });

// Highest first; ties keep the order in which they were added.
export const turnOrder = (e: Encounter) =>
  [...e.combatants].sort((a, b) => b.initiative - a.initiative);

export function nextTurn(e: Encounter): Encounter {
  const order = turnOrder(e);
  if (!order.length) return e;
  const index = order.findIndex((c) => c.id === e.currentId);
  if (index === -1) return { ...e, currentId: order[0].id };
  const last = index === order.length - 1;
  return {
    ...e,
    currentId: order[last ? 0 : index + 1].id,
    round: last ? e.round + 1 : e.round,
  };
}
export function previousTurn(e: Encounter): Encounter {
  const order = turnOrder(e);
  const index = order.findIndex((c) => c.id === e.currentId);
  if (index === -1) return e;
  if (index > 0) return { ...e, currentId: order[index - 1].id };
  if (e.round === 1) return { ...e, currentId: undefined };
  return { ...e, currentId: order[order.length - 1].id, round: e.round - 1 };
}
// Removing whoever is acting passes the turn on instead of losing the place.
export function removeCombatant(e: Encounter, id: string): Encounter {
  const advanced = e.currentId === id ? nextTurn(e) : e;
  const combatants = e.combatants.filter((c) => c.id !== id);
  return {
    round: combatants.length ? advanced.round : 1,
    currentId: combatants.some((c) => c.id === advanced.currentId)
      ? advanced.currentId
      : undefined,
    combatants,
  };
}
export const updateCombatant = (
  e: Encounter,
  id: string,
  patch: Partial<Combatant>,
): Encounter => ({
  ...e,
  combatants: e.combatants.map((c) => (c.id === id ? { ...c, ...patch } : c)),
});
// "Goblin" ×3 → Goblin 1, Goblin 2, Goblin 3, after any already there.
export function addGroup(
  e: Encounter,
  base: Omit<Combatant, "id">,
  quantity: number,
  newId: () => string,
): Encounter {
  const count = Math.max(1, Math.min(20, Math.floor(quantity) || 1));
  const taken = new Set(e.combatants.map((c) => c.name));
  const added: Combatant[] = [];
  for (let n = 1; added.length < count; n++) {
    const name =
      count === 1 && !taken.has(base.name) ? base.name : `${base.name} ${n}`;
    if (taken.has(name)) continue;
    taken.add(name);
    added.push({ ...base, name, id: newId() });
  }
  return { ...e, combatants: [...e.combatants, ...added] };
}
export function parseEncounter(text: string | null): Encounter {
  try {
    const saved = JSON.parse(text ?? "null");
    if (!saved || !Array.isArray(saved.combatants)) return emptyEncounter();
    const combatants = saved.combatants.filter(
      (c: Combatant) =>
        typeof c?.id === "string" &&
        typeof c.name === "string" &&
        Number.isFinite(c.initiative),
    );
    return {
      round: Number.isInteger(saved.round) && saved.round > 0 ? saved.round : 1,
      currentId: combatants.some((c: Combatant) => c.id === saved.currentId)
        ? saved.currentId
        : undefined,
      combatants,
    };
  } catch {
    return emptyEncounter();
  }
}
