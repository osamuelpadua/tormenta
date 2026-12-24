import { useDeferredValue, useId, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { BookOpen, Dices, Search, Swords } from "lucide-react";
import { CATALOG, CONDITIONS, SKILLS, sign, slug } from "../data/rules";
import { calculate } from "../domain/calculate";
import { characterEntries } from "../domain/character";
import { quickSearch, type SearchTarget } from "../domain/quick-search";
import type { CatalogEntry, Character, Item } from "../domain/types";
import { parseBookPage } from "./book-search";
import { EntityIcon } from "./entity-icon";
import { KIND_LABELS, POWER_KINDS } from "./library-data";
import { Modal } from "./shared";

export interface QuickDestination {
  id: string;
  name: string;
  detail: string;
  icon: ReactNode;
  keywords?: string;
  run: () => void;
}
interface Result extends SearchTarget {
  detail: string;
  icon: ReactNode;
  run: () => void;
}
// One place to reach anything at the table: skills, attacks, abilities, rules.
export function QuickSearch({
  character: c,
  destinations,
  onClose,
  onSkill,
  onAttack,
  onEntry,
  onItem,
  onBook,
}: {
  character?: Character;
  destinations: QuickDestination[];
  onClose: () => void;
  onSkill: (id: string) => void;
  onAttack: (id: string) => void;
  onEntry: (entry: CatalogEntry) => void;
  onItem: (item: Item) => void;
  onBook: (page: number) => void;
}) {
  const listId = useId();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const deferred = useDeferredValue(query);
  const targets = useMemo(() => {
    const list: Result[] = destinations.map((d) => ({ ...d, weight: 60 }));
    if (!c) return list;
    const d = calculate(c);
    const skills = [
      ...SKILLS.filter((s) => s.id !== "oficio"),
      ...c.crafts.map((name) => ({
        id: `oficio-${slug(name)}`,
        name: `Ofício (${name})`,
      })),
    ];
    for (const s of skills)
      list.push({
        id: `skill:${s.id}`,
        name: s.name,
        detail: `Perícia · ${sign(d.skills[s.id]?.total ?? 0)}`,
        keywords: "pericia teste",
        weight: 55,
        icon: <Dices size={20} />,
        run: () => onSkill(s.id),
      });
    for (const a of d.attacks)
      list.push({
        id: `attack:${a.id}`,
        name: a.name,
        detail: `Ataque · ${sign(a.toHit.total)} · ${a.damageExpression}`,
        keywords: "ataque atacar arma",
        weight: 58,
        icon: <Swords size={20} />,
        run: () => onAttack(a.id),
      });
    for (const item of c.inventory)
      list.push({
        id: `item:${item.id}`,
        name: item.name,
        detail: "Item do inventário",
        keywords: "item inventario",
        weight: 45,
        icon: <EntityIcon name={item.name} size={22} />,
        run: () => onItem(item),
      });
    const own = new Set(characterEntries(c).map((e) => e.id));
    const conditions = new Set(CONDITIONS.map((e) => e.id));
    for (const e of CATALOG) {
      const condition = conditions.has(e.id);
      if (!condition && e.kind !== "spell" && !POWER_KINDS.includes(e.kind))
        continue;
      list.push({
        id: `entry:${e.id}`,
        name: e.name,
        detail: [
          own.has(e.id) ? "Seu" : "",
          condition ? "Condição" : KIND_LABELS[e.kind],
          e.circle ? `${e.circle}º círculo` : "",
          `p. ${e.page}`,
        ]
          .filter(Boolean)
          .join(" · "),
        keywords: condition ? "condicao" : `${e.group ?? ""} ${e.school ?? ""}`,
        weight: own.has(e.id) ? 50 : condition ? 30 : 0,
        icon: <EntityIcon name={e.name} size={22} />,
        run: () => onEntry(e),
      });
    }
    return list;
    // Callbacks only close over the current render's setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c]);
  const results = useMemo(() => {
    if (!deferred.trim())
      return targets.filter((t) => destinations.some((d) => d.id === t.id));
    const found = quickSearch(targets, deferred, 14);
    const page = /^(p\.?|pág\.?|página)?\s*\d+$/i.test(deferred.trim())
      ? parseBookPage(deferred.replace(/\D/g, ""))
      : undefined;
    return page === undefined
      ? found
      : [
          {
            id: "book-page",
            name: `Abrir o livro na página ${page}`,
            detail: "Livro de referência",
            weight: 0,
            icon: <BookOpen size={20} />,
            run: () => onBook(page),
          },
          ...found,
        ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targets, deferred]);
  const active = Math.min(index, Math.max(0, results.length - 1));
  const choose = (result?: Result) => {
    if (!result) return;
    onClose();
    result.run();
  };
  return (
    <Modal
      title="Busca rápida"
      subtitle={c?.name ?? "Tormenta Wiki"}
      onClose={onClose}
      className="quick-search"
    >
      <label className="quick-search-field">
        <Search size={20} aria-hidden="true" />
        <input
          data-autofocus
          type="text"
          role="combobox"
          aria-label="Buscar no app"
          aria-expanded={results.length > 0}
          aria-controls={listId}
          aria-activedescendant={
            results.length ? `${listId}-${active}` : undefined
          }
          autoComplete="off"
          enterKeyHint="go"
          placeholder="Perícia, magia, condição, item ou página…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIndex(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              const step = e.key === "ArrowDown" ? 1 : -1;
              const next = results.length
                ? (active + step + results.length) % results.length
                : 0;
              setIndex(next);
              document
                .getElementById(`${listId}-${next}`)
                ?.scrollIntoView({ block: "nearest" });
            }
            if (e.key === "Enter") {
              e.preventDefault();
              choose(results[active]);
            }
          }}
        />
      </label>
      <div
        className="quick-search-results"
        role="listbox"
        id={listId}
        aria-label="Resultados da busca"
      >
        {results.map((r, i) => (
          <div
            role="option"
            id={`${listId}-${i}`}
            key={r.id}
            aria-selected={i === active}
            onPointerMove={() => setIndex(i)}
            onClick={() => choose(r)}
          >
            <span className="quick-search-icon" aria-hidden="true">
              {r.icon}
            </span>
            <span>
              <strong>{r.name}</strong>
              <small>{r.detail}</small>
            </span>
          </div>
        ))}
      </div>
      {!results.length && (
        <p className="muted quick-search-empty" role="status">
          Nada encontrado para “{deferred}”.
        </p>
      )}
      <p className="quick-search-keys" aria-hidden="true">
        <kbd>↑</kbd> <kbd>↓</kbd> navegar · <kbd>Enter</kbd> abrir ·{" "}
        <kbd>Esc</kbd> fechar
      </p>
    </Modal>
  );
}
