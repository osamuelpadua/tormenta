import { describe, expect, it } from "vitest";
import { entryNamed } from "../src/data/rules";
import {
  clearTotal,
  describeEdit,
  isFixed,
  removeLastLevel,
  setTotal,
  setTrained,
  targetGroups,
  targetValue,
} from "../src/domain/adjustments";
import { addSilver } from "../src/domain/coins";
import { calculate } from "../src/domain/calculate";
import { acquisition } from "../src/domain/character";
import { conditionEffect, execute } from "../src/domain/commands";
import { validation } from "../src/domain/creation";
import {
  choiceSummary,
  customPower,
  journey,
  removeAcquisition,
  repertoire,
  saveCustomPower,
} from "../src/domain/repertoire";
import { characterSchema } from "../src/storage/schema";
import { equip, hero } from "./fixtures";

const total = (c: ReturnType<typeof hero>, t: string) =>
  targetValue(c, t).total;

describe("valores definidos pelo jogador", () => {
  it("coloca qualquer valor da ficha no total pedido e volta ao calculado", () => {
    const c = hero("guerreiro", 5);
    c.crafts = ["Ferreiro"];
    for (const t of targetGroups(c).flatMap((g) => g.targets))
      for (const fixed of [false, true]) {
        const wanted = total(c, t.id) + 3;
        const next = setTotal(c, t.id, wanted, fixed);
        expect(total(next, t.id), `${t.id} ${fixed}`).toBe(wanted);
        expect(isFixed(next, t.id)).toBe(fixed);
        expect(total(clearTotal(next, t.id), t.id)).toBe(total(c, t.id));
        expect(characterSchema.safeParse(next).success).toBe(true);
      }
  });
  it("ajustar de novo substitui o ajuste anterior", () => {
    const c = hero();
    const next = setTotal(setTotal(c, "defense", 20), "defense", 25);
    expect(next.modifiers).toHaveLength(1);
    expect(total(next, "defense")).toBe(25);
    expect(setTotal(next, "defense", total(c, "defense")).modifiers).toEqual(
      [],
    );
  });
  it("o ajuste acompanha a evolução e o valor fixo não", () => {
    const c = hero("guerreiro", 3);
    const grow = (x: typeof c) => ({
      ...x,
      levels: [...x.levels, x.levels[0]],
    });
    const gain = calculate(grow(c)).hp.total - calculate(c).hp.total;
    expect(gain).toBeGreaterThan(0);
    expect(total(grow(setTotal(c, "hp", 50)), "hp")).toBe(50 + gain);
    expect(total(grow(setTotal(c, "hp", 50, true)), "hp")).toBe(50);
  });
  it("itens continuam somando sobre a Defesa ajustada", () => {
    const c = setTotal(hero(), "defense", 15);
    const item = equip(c, "escudo-leve");
    expect(total(c, "defense")).toBe(15 + item.defense);
  });
  it("condições reduzem o deslocamento ajustado sem distorcer o ajuste", () => {
    const c = hero();
    c.effects.push(conditionEffect(c, "lento", "cena", "teste"));
    const next = setTotal(c, "speed", 12);
    expect(calculate(next).speed.total).toBe(6);
    expect(calculate({ ...next, effects: [] }).speed.total).toBe(12);
  });
  it("o comando de edição grava o ajuste e o desfazer guarda o anterior", () => {
    const c = hero();
    const result = execute(c, {
      type: "edit",
      character: setTotal(c, "skill:luta", 30),
      reason: "Teste",
    });
    expect(calculate(result.character).skills.luta.total).toBe(30);
    expect(result.event.before?.modifiers).toEqual([]);
  });
  it("descreve a mudança para o diário", () => {
    const c = hero();
    const d = total(c, "defense");
    expect(describeEdit(c, setTotal(c, "defense", d + 2))).toBe(
      `Defesa ${d} → ${d + 2}`,
    );
    expect(describeEdit(c, c)).toBe("Sem mudanças");
    expect(describeEdit(c, setTrained(c, "furtividade", true))).toContain(
      "Furtividade",
    );
  });
  it("tirar o último nível remove só o que foi escolhido nele", () => {
    const c = hero("guerreiro", 3);
    const old = acquisition(entryNamed("Esquiva")!.id, 2, "guerreiro");
    const last = acquisition(entryNamed("Vitalidade")!.id, 3, "guerreiro");
    const gift = acquisition(entryNamed("Sortudo")!.id, 3, "Mestre");
    c.acquisitions.push(old, last, gift);
    c.levels[2].powers = [last.entryId];
    c.hp = 1000;
    const next = removeLastLevel(c);
    expect(next.levels).toHaveLength(2);
    expect(next.acquisitions).toEqual([old, gift]);
    expect(next.hp).toBe(calculate(next).hp.total);
    const first = hero();
    expect(removeLastLevel(first)).toBe(first);
  });
});

describe("poderes", () => {
  const power = {
    name: "Bênção da Forja",
    description: "O martelo canta.",
    cost: 2,
    spell: false,
    source: "Mestre",
    level: 1,
    modifiers: [
      {
        id: "bonus",
        label: "",
        target: "defense",
        value: 2,
        source: "ajuste" as const,
        sourceId: "novo",
      },
    ],
  };
  it("cria, edita e remove um poder personalizado com seus bônus", () => {
    const c = hero();
    const before = calculate(c).defense.total;
    const made = saveCustomPower(c, power);
    const a = made.acquisitions[0];
    expect(calculate(made).defense.total).toBe(before + 2);
    expect(characterSchema.safeParse(made).success).toBe(true);
    expect(validation(made).warnings.join()).not.toContain("não reconhecida");
    expect(customPower(made, a)).toMatchObject({ cost: 2, source: "Mestre" });
    const edited = saveCustomPower(
      made,
      { ...customPower(made, a), name: "Forja", modifiers: [] },
      a.id,
    );
    expect(edited.acquisitions).toHaveLength(1);
    expect(calculate(edited).defense.total).toBe(before);
    expect(removeAcquisition(made, a.id)).toMatchObject({
      acquisitions: [],
      modifiers: [],
    });
  });
  it("agrupa por origem e separa o que se usa do que é passivo", () => {
    const c = saveCustomPower(hero("barbaro", 2), power);
    c.acquisitions.push(
      acquisition(entryNamed("Vitalidade")!.id, 2, "barbaro"),
    );
    const groups = repertoire(c, false);
    expect(groups[0].name).toBe("Bárbaro");
    const names = Object.fromEntries(
      groups.flatMap((g) => g.items).map((i) => [i.name, i.active]),
    );
    expect(names).toMatchObject({
      Fúria: true,
      Vitalidade: false,
      "Bênção da Forja": true,
    });
    expect(repertoire(c, true)).toEqual([]);
  });
  it("mostra as escolhas internas em palavras", () => {
    const a = acquisition(entryNamed("Aumento de Atributo")!.id);
    a.choices = { attribute: "for", acquisitionReason: "x" };
    expect(choiceSummary(a)).toBe("Força");
  });
  it("monta a trilha dos vinte níveis com o que foi escolhido", () => {
    const c = hero("guerreiro", 2);
    const a = acquisition(entryNamed("Vitalidade")!.id, 2, "guerreiro");
    c.acquisitions.push(a);
    const levels = journey(c, "ladino");
    expect(levels).toHaveLength(20);
    expect(levels[1].acquisitions).toEqual([a]);
    expect(levels[2]).toMatchObject({
      className: "Ladino",
      classLevel: 1,
      reached: false,
    });
    expect(levels[0].gains.length).toBeGreaterThan(0);
    expect(journey(hero("arcanista"))[0].gains.map((g) => g.name)).toEqual([
      "Caminho do arcanista",
      "Magias (1º círculo)",
    ]);
  });
});

it("moedas: ganhar soma prata e gastar só troca ouro quando falta prata", () => {
  expect(addSilver({ to: 1, ts: 5, tc: 3 }, 10)).toEqual({
    to: 1,
    ts: 15,
    tc: 3,
  });
  expect(addSilver({ to: 1, ts: 5, tc: 3 }, -5)).toEqual({
    to: 1,
    ts: 0,
    tc: 3,
  });
  expect(addSilver({ to: 1, ts: 5, tc: 3 }, -7.5)).toEqual({
    to: 0,
    ts: 7,
    tc: 8,
  });
});
