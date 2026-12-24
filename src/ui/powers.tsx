import { useState } from "react";
import { Plus, Sparkles, Star, Trash2 } from "lucide-react";
import { CLASS_MAP, ENTRY_MAP } from "../data/rules";
import { calculate } from "../domain/calculate";
import {
  acquisitionName,
  customPower,
  isCustom,
  removeAcquisition,
  repertoire,
  saveCustomPower,
  type CustomPower,
  type RepertoireItem,
} from "../domain/repertoire";
import type { Acquisition, CatalogEntry, Character } from "../domain/types";
import { BonusList } from "./adjust";
import { AcquisitionChoices } from "./creation";
import { EntityIcon } from "./entity-icon";
import { searchText } from "./library-data";
import { readingPreview } from "./reading-text";
import {
  AsyncButton,
  Empty,
  ErrorList,
  Field,
  Modal,
  NumberField,
  SearchBox,
  useApp,
} from "./shared";

export function originOptions(c: Character, current?: string) {
  const options = [
    ...[...new Set(c.levels.map((l) => l.classId))].map((id) => ({
      value: id,
      label: CLASS_MAP.get(id)?.name ?? id,
    })),
    ...["Raça", "Origem", "Devoção", "Mestre"].map((s) => ({
      value: s,
      label: s,
    })),
  ];
  if (current && !options.some((o) => o.value === current))
    options.push({
      value: current,
      label: CLASS_MAP.get(current)?.name ?? current,
    });
  return options;
}

/** What this character has, by origin, with uses apart from passives. */
export function Repertoire({
  spells,
  query,
  favorites,
  onQuery,
  onUse,
  onCustom,
  onAdd,
}: {
  spells: boolean;
  query: string;
  favorites: boolean;
  onQuery: (query: string) => void;
  onUse: (e: CatalogEntry) => void;
  onCustom: (id?: string) => void;
  onAdd: () => void;
}) {
  const { character: c, commit, openEntry } = useApp();
  const [show, setShow] = useState<"all" | "active" | "passive">("all");
  const groups = repertoire(c, spells);
  const all = groups.flatMap((g) => g.items);
  const favoriteId = (i: RepertoireItem) => i.entry?.id ?? i.key;
  const terms = searchText(query).split(" ").filter(Boolean);
  const visible = groups
    .map((g) => ({
      ...g,
      items: g.items.filter((i) => {
        const text = searchText(`${i.name} ${i.detail} ${i.description}`);
        return (
          terms.every((t) => text.includes(t)) &&
          (!favorites || c.favorites.includes(favoriteId(i))) &&
          (show === "all" || i.active === (show === "active"))
        );
      }),
    }))
    .filter((g) => g.items.length);
  const open = (i: RepertoireItem) =>
    i.entry ? openEntry(i.entry) : onCustom(i.key);
  const active = all.filter((i) => i.active).length;
  return (
    <div className="repertoire">
      <SearchBox
        value={query}
        onChange={onQuery}
        placeholder={spells ? "Pesquisar magias…" : "Pesquisar poderes…"}
      />
      {!spells && all.length > 0 && (
        <div className="choice-tabs" role="group" aria-label="Tipo de poder">
          {(
            [
              ["all", "Todos", all.length],
              ["active", "Para usar", active],
              ["passive", "Sempre ativos", all.length - active],
            ] as const
          ).map(([id, name, n]) => (
            <button
              key={id}
              aria-pressed={show === id}
              onClick={() => setShow(id)}
            >
              {name} <span>{n}</span>
            </button>
          ))}
        </div>
      )}
      {visible.map((g) => (
        <section key={g.id} className="repertoire-group" aria-label={g.name}>
          <h3>
            {g.name} <span>{g.items.length}</span>
          </h3>
          <div className="repertoire-list">
            {g.items.map((i) => (
              <article className="power-card repertoire-row" key={i.key}>
                <span className="power-emblem">
                  <EntityIcon name={i.name} size={28} />
                </span>
                <div className="repertoire-text">
                  <button
                    className="power-title"
                    aria-label={i.name}
                    onClick={() => open(i)}
                  >
                    {i.name}
                  </button>
                  <small>
                    {[
                      i.detail,
                      i.acquisition
                        ? `nível ${i.acquisition.level}`
                        : "da progressão",
                      spells && i.entry?.school,
                      spells &&
                        i.acquisition?.source === "arcanista" &&
                        c.choices.path === "Mago" &&
                        (i.acquisition.prepared
                          ? "memorizada"
                          : "não memorizada"),
                      i.acquisition?.mode === "formula" && "fórmula",
                      i.acquisition?.mode === "device" &&
                        `engenhoca${i.acquisition.broken ? " enguiçada" : ""}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                  <p>{readingPreview(spellBody(i.description), 130)}</p>
                </div>
                <div className="repertoire-actions">
                  <button
                    className="icon-button"
                    aria-label={`Favoritar ${i.name}`}
                    aria-pressed={c.favorites.includes(favoriteId(i))}
                    onClick={() => {
                      const id = favoriteId(i);
                      void commit({
                        type: "edit",
                        character: {
                          ...c,
                          favorites: c.favorites.includes(id)
                            ? c.favorites.filter((x) => x !== id)
                            : [...c.favorites, id],
                        },
                        reason: `Favorito: ${i.name}`,
                      });
                    }}
                  >
                    <Star
                      size={16}
                      fill={
                        c.favorites.includes(favoriteId(i))
                          ? "currentColor"
                          : "none"
                      }
                    />
                  </button>
                  {i.active ? (
                    <span className="repertoire-use">
                      <button
                        className="button small"
                        onClick={() =>
                          i.entry ? onUse(i.entry) : onCustom(i.key)
                        }
                      >
                        {spells ? "Lançar" : "Usar"}
                        <Sparkles size={13} />
                      </button>
                      {!!i.cost && <small>{i.cost} PM</small>}
                    </span>
                  ) : (
                    <small className="repertoire-passive">Sempre ativo</small>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}
      {!visible.length && (
        <Empty
          heading={
            all.length
              ? "Nenhum resultado"
              : spells
                ? `${c.name} ainda não conhece magias`
                : `${c.name} ainda não tem poderes`
          }
          action={
            <button
              className="button"
              onClick={() => {
                if (!all.length) return onAdd();
                onQuery("");
                setShow("all");
              }}
            >
              {all.length
                ? "Limpar pesquisa"
                : spells
                  ? "Aprender magia"
                  : "Adicionar poder"}
            </button>
          }
        >
          {all.length
            ? "Tente outro nome ou veja o repertório completo."
            : spells
              ? "Se a classe não conjura, tudo bem. Esta tela fica à sua espera."
              : "Escolha no livro ou crie o seu."}
        </Empty>
      )}
      <button className="button repertoire-create" onClick={() => onCustom()}>
        <Plus size={16} />
        {spells ? "Criar magia personalizada" : "Criar poder personalizado"}
      </button>
    </div>
  );
}
const spellBody = (text: string) =>
  text.replace(/^(Arcana|Divina|Universal).*?Duração:.*?\./s, "");

/** Creates, edits, uses or removes a power written by the player. */
export function CustomPowerModal({
  id,
  spells = false,
  onClose,
}: {
  id?: string;
  spells?: boolean;
  onClose: () => void;
}) {
  const { character: c, commit } = useApp();
  const saved = c.acquisitions.find((a) => a.id === id);
  const [power, setPower] = useState<CustomPower>(() =>
    saved
      ? customPower(c, saved)
      : {
          name: "",
          description: "",
          cost: 0,
          spell: spells,
          source: c.levels[0].classId,
          level: c.levels.length,
          modifiers: [],
        },
  );
  const [editing, setEditing] = useState(!saved);
  const [error, setError] = useState("");
  const set = (partial: Partial<CustomPower>) =>
    setPower((p) => ({ ...p, ...partial }));
  const kind = power.spell ? "magia" : "poder";
  const run = async (task: () => Promise<unknown>) => {
    try {
      await task();
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <Modal
      title={
        saved
          ? customPower(c, saved).name
          : power.spell
            ? "Nova magia"
            : "Novo poder"
      }
      subtitle="Criado por você"
      keepOpen={editing}
      onClose={onClose}
      footer={
        editing ? (
          <>
            <button
              className="button"
              onClick={() => (saved ? setEditing(false) : onClose())}
            >
              Cancelar
            </button>
            <AsyncButton
              disabled={!power.name.trim()}
              action={() =>
                run(() =>
                  commit({
                    type: "edit",
                    character: saveCustomPower(c, power, saved?.id),
                    reason: `${saved ? "" : "+ "}${power.name.trim()}`,
                  }),
                )
              }
            >
              Salvar {kind}
            </AsyncButton>
          </>
        ) : (
          <>
            <button className="button" onClick={() => setEditing(true)}>
              Editar
            </button>
            {power.cost > 0 && (
              <AsyncButton
                action={() =>
                  run(() =>
                    commit({
                      type: "resource",
                      kind: "mp",
                      mode: "spend",
                      amount: power.cost,
                      reason: power.name,
                    }),
                  )
                }
              >
                Usar · {power.cost} PM
              </AsyncButton>
            )}
          </>
        )
      }
    >
      <ErrorList errors={error ? [error] : []} />
      {editing ? (
        <>
          <Field label="Nome">
            <input
              data-autofocus={!saved || undefined}
              value={power.name}
              onChange={(e) => set({ name: e.target.value })}
            />
          </Field>
          <Field label="O que faz">
            <textarea
              rows={5}
              value={power.description}
              onChange={(e) => set({ description: e.target.value })}
            />
          </Field>
          <div className="form-grid">
            <NumberField
              label="Custo em PM (0 se for sempre ativo)"
              value={power.cost}
              min={0}
              onChange={(cost) => set({ cost: Math.max(0, Math.round(cost)) })}
            />
            <Field label="De onde vem">
              <select
                value={power.source}
                onChange={(e) => set({ source: e.target.value })}
              >
                {originOptions(c, power.source).map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </Field>
            <NumberField
              label="Aprendido no nível"
              value={power.level}
              min={1}
              max={20}
              onChange={(level) => set({ level })}
            />
          </div>
          <h3>Bônus permanentes na ficha</h3>
          <p className="muted">
            Somados enquanto você tiver este{" "}
            {kind === "magia" ? "efeito" : kind}.
          </p>
          <BonusList
            character={c}
            modifiers={power.modifiers}
            onChange={(modifiers) => set({ modifiers })}
            create={() => ({
              label: power.name,
              source: "ajuste",
              sourceId: saved?.id ?? "novo",
            })}
          />
        </>
      ) : (
        <p className="source-text">
          {power.description || "Sem descrição. Toque em Editar para escrever."}
        </p>
      )}
      {saved && <RemoveAcquisition acquisition={saved} onRemoved={onClose} />}
    </Modal>
  );
}

function RemoveAcquisition({
  acquisition,
  onRemoved,
}: {
  acquisition: Acquisition;
  onRemoved?: () => void;
}) {
  const { character: c, commit } = useApp();
  const name = acquisitionName(acquisition);
  return (
    <button
      className="text-button danger-text"
      onClick={() =>
        void commit({
          type: "edit",
          character: removeAcquisition(c, acquisition.id),
          reason: `− ${name}`,
        }).then(onRemoved, () => {})
      }
    >
      <Trash2 size={15} />
      Remover da ficha
    </button>
  );
}

/** Level, origin and inner choices of a power the character already has. */
export function AcquisitionEditor({
  acquisition: a,
  onRemoved,
}: {
  acquisition: Acquisition;
  onRemoved: () => void;
}) {
  const { character: c, commit } = useApp();
  const [draft, setDraft] = useState<Character>();
  const current = (draft ?? c).acquisitions.find((x) => x.id === a.id);
  const entry = ENTRY_MAP.get(a.entryId);
  if (!current || !entry || isCustom(a)) return null;
  const base = draft ?? c;
  const update = (partial: Partial<Acquisition>) =>
    setDraft({
      ...base,
      acquisitions: base.acquisitions.map((x) =>
        x.id === a.id ? { ...x, ...partial } : x,
      ),
    });
  return (
    <details className="acquisition-editor">
      <summary>Editar escolhas, nível e origem</summary>
      <AcquisitionChoices
        character={base}
        entry={entry}
        acquisitionId={a.id}
        onChange={setDraft}
      />
      <div className="form-grid">
        <NumberField
          label="Aprendido no nível"
          value={current.level}
          min={1}
          max={20}
          onChange={(level) => update({ level })}
        />
        <Field label="De onde vem">
          <select
            value={current.source}
            onChange={(e) => update({ source: e.target.value })}
          >
            {originOptions(c, current.source).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div className="row between">
        <RemoveAcquisition acquisition={a} onRemoved={onRemoved} />
        <AsyncButton
          className="button primary small"
          disabled={!draft}
          action={async () => {
            await commit({
              type: "edit",
              // Only this power changes, whatever happened to the sheet since.
              character: {
                ...c,
                acquisitions: c.acquisitions.map((x) =>
                  x.id === a.id ? current : x,
                ),
              },
              reason: `Escolhas de ${entry.name}`,
            });
            setDraft(undefined);
          }}
        >
          Salvar mudanças
        </AsyncButton>
      </div>
    </details>
  );
}
