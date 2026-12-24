import { describe, expect, it } from "vitest";
import { digitalRoll, diceSides } from "../src/domain/dice";
import {
  addGroup,
  emptyEncounter,
  nextTurn,
  parseEncounter,
  previousTurn,
  removeCombatant,
} from "../src/domain/initiative";
import {
  calibrate,
  distanceOf,
  formatTravel,
  toKm,
  travelDays,
} from "../src/domain/map-measure";
import { quickSearch } from "../src/domain/quick-search";

describe("régua do mapa", () => {
  const size = { width: 1000, height: 500 };
  const path = [
    { x: 0, y: 0 },
    { x: 0.5, y: 0 },
  ];
  it("calibra por um trecho conhecido e respeita a proporção da imagem", () => {
    const scale = calibrate(path, size, 100, "km");
    expect(scale.width).toBe(200);
    expect(
      distanceOf(
        [
          { x: 0, y: 0 },
          { x: 0, y: 1 },
        ],
        size,
        scale,
      ),
    ).toBe(100);
    expect(() => calibrate(path.slice(1), size, 1, "km")).toThrow();
    expect(() => calibrate(path, size, 0, "km")).toThrow();
  });
  it("aplica o ritmo de viagem do livro", () => {
    expect(travelDays(36, 9)).toBe(1);
    expect(travelDays(36, 9, { difficult: true, badWeather: true })).toBe(4);
    expect(travelDays(36, 0)).toBe(Infinity);
    expect(toKm(1000, "m")).toBe(1);
    expect(formatTravel(1)).toBe("1 dia de viagem");
    expect(formatTravel(Infinity)).toBe("sem deslocamento");
  });
});

describe("iniciativa", () => {
  let n = 0;
  const id = () => `c${++n}`;
  const make = () => {
    n = 0;
    let e = addGroup(
      emptyEncounter(),
      { name: "Herói", initiative: 15 },
      1,
      id,
    );
    e = addGroup(e, { name: "Goblin", initiative: 10 }, 2, id);
    return e;
  };
  it("avança, vira a rodada e volta", () => {
    let e = make();
    for (let i = 0; i < 3; i++) e = nextTurn(e);
    expect(e).toMatchObject({ currentId: "c3", round: 1 });
    e = nextTurn(e);
    expect(e).toMatchObject({ currentId: "c1", round: 2 });
    expect(previousTurn(e)).toMatchObject({ currentId: "c3", round: 1 });
  });
  it("numera grupos e passa a vez de quem sai", () => {
    let e = nextTurn(make());
    expect(e.combatants.map((c) => c.name)).toEqual([
      "Herói",
      "Goblin 1",
      "Goblin 2",
    ]);
    e = removeCombatant(e, "c1");
    expect(e.currentId).toBe("c2");
    expect(parseEncounter(JSON.stringify(e))).toEqual(e);
    expect(parseEncounter("{quebrado")).toEqual(emptyEncounter());
  });
});

it("busca rápida ignora acentos e prioriza o nome", () => {
  const targets = [
    { id: "a", name: "Pontaria", weight: 0 },
    { id: "b", name: "Percepção", weight: 0 },
    { id: "c", name: "Combate", keywords: "percepcao", weight: 50 },
  ];
  expect(quickSearch(targets, "percepcao").map((t) => t.id)).toEqual([
    "b",
    "c",
  ]);
  expect(quickSearch(targets, "")).toEqual([]);
});

it("rolagem no app respeita os dados pedidos e fica identificada", () => {
  const roll = digitalRoll("3d6+2");
  expect(roll.digital).toBe(true);
  expect(roll.values).toHaveLength(diceSides("3d6+2").length);
  for (const v of roll.values) expect(v >= 1 && v <= 6).toBe(true);
});
