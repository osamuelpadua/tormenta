import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  ATTRIBUTES,
  CATALOG,
  CLASSES,
  RACES,
  SCHOOLS,
  SKILLS,
  classLevel,
} from "../data/rules";
import {
  craftSkills,
  describeEdit,
  removeLastLevel,
  setTrained,
} from "../domain/adjustments";
import { calculate } from "../domain/calculate";
import { uid } from "../domain/character";
import { magicSchools, validation } from "../domain/creation";
import type { Character } from "../domain/types";
import { AttackFields, BonusList, ValuesEditor } from "./adjust";
import {
  AsyncButton,
  ErrorList,
  Field,
  Modal,
  NumberField,
  Toggle,
  useApp,
} from "./shared";

const TABS = [
  ["values", "Valores"],
  ["identity", "Identidade"],
  ["story", "História"],
  ["skills", "Atributos e perícias"],
  ["levels", "Níveis e classe"],
  ["attacks", "Ataques"],
  ["bonuses", "Bônus extras"],
] as const;
export type EditorTab = (typeof TABS)[number][0];

export function Editor({
  initial = "values",
  onClose,
}: {
  initial?: EditorTab;
  onClose: () => void;
}) {
  const { character: c, commit } = useApp();
  const [draft, setDraft] = useState(() => structuredClone(c));
  const [tab, setTab] = useState<EditorTab>(initial);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const set = (partial: Partial<Character>) =>
    setDraft((d) => ({ ...d, ...partial }));
  const pending = validation(draft).errors;
  const before = calculate(c),
    after = calculate(draft);
  const changed = JSON.stringify(draft) !== JSON.stringify(c);
  const save = async () => {
    setError("");
    try {
      if (!draft.name.trim())
        throw new Error("O personagem precisa de um nome.");
      const what = describeEdit(c, draft);
      await commit({
        type: "edit",
        character: {
          ...draft,
          choices: { ...draft.choices, reviewedExceptions: pending },
        },
        reason: note.trim() ? `${what} · ${note.trim()}` : what,
      });
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <Modal
      title="Editar ficha"
      subtitle={c.name}
      className="editor-dialog"
      wide
      keepOpen={changed}
      onClose={onClose}
      toolbar={
        <div className="tabs editor-tabs">
          {TABS.map(([id, name]) => (
            <button
              key={id}
              className={tab === id ? "active" : ""}
              aria-pressed={tab === id}
              onClick={(e) => {
                setTab(id);
                e.currentTarget
                  .closest(".modal-shell")
                  ?.querySelector(".modal-body")
                  ?.scrollTo({ top: 0 });
              }}
            >
              {name}
            </button>
          ))}
        </div>
      }
      footer={
        <>
          <div className="editor-preview" role="status">
            {(
              [
                ["PV", before.hp.total, after.hp.total],
                ["PM", before.mp.total, after.mp.total],
                ["Defesa", before.defense.total, after.defense.total],
              ] as const
            ).map(([label, a, b]) => (
              <span key={label} data-changed={a !== b || undefined}>
                {label} <b>{a === b ? a : `${a} → ${b}`}</b>
              </span>
            ))}
          </div>
          <button className="button" onClick={onClose}>
            Cancelar
          </button>
          <AsyncButton disabled={!changed} action={save}>
            Salvar alterações
          </AsyncButton>
        </>
      }
    >
      <ErrorList errors={error ? [error] : []} />
      {tab === "values" && (
        <ValuesEditor character={draft} onChange={setDraft} />
      )}
      {tab === "identity" && <Identity draft={draft} set={set} />}
      {tab === "story" &&
        (
          [
            ["concept", "Conceito", 2],
            ["appearance", "Aparência", 3],
            ["personality", "Personalidade", 3],
            ["biography", "História", 7],
            ["notes", "Anotações", 7],
          ] as const
        ).map(([key, name, rows]) => (
          <Field key={key} label={name}>
            <textarea
              value={draft[key]}
              onChange={(e) => set({ [key]: e.target.value })}
              rows={rows}
            />
          </Field>
        ))}
      {tab === "skills" && (
        <Skills draft={draft} set={set} setDraft={setDraft} />
      )}
      {tab === "levels" && (
        <Levels draft={draft} set={set} setDraft={setDraft} />
      )}
      {tab === "attacks" && (
        <>
          <p className="muted">
            Armas empunhadas e ataques da raça já aparecem sozinhos na ficha.
            Crie aqui os que você quer com valores próprios.
          </p>
          {draft.attacks.map((a) => (
            <section className="attack-editor" key={a.id}>
              <div className="row between">
                <h3>{a.name || "Ataque sem nome"}</h3>
                <button
                  className="icon-button"
                  aria-label={`Remover ataque ${a.name}`}
                  onClick={() =>
                    set({ attacks: draft.attacks.filter((x) => x.id !== a.id) })
                  }
                >
                  <Trash2 size={17} />
                </button>
              </div>
              <AttackFields
                attack={a}
                onChange={(partial) =>
                  set({
                    attacks: draft.attacks.map((x) =>
                      x.id === a.id ? { ...x, ...partial } : x,
                    ),
                  })
                }
              />
            </section>
          ))}
          <button
            className="button"
            onClick={() =>
              set({
                attacks: [
                  ...draft.attacks,
                  {
                    id: uid(),
                    name: "Novo ataque",
                    skill: "luta",
                    damage: "1d6",
                    damageType: "impacto",
                    threat: 20,
                    critical: 2,
                    range: "Corpo a corpo",
                    attribute: "for",
                    attackBonus: 0,
                    damageBonus: 0,
                    natural: false,
                    favorite: true,
                  },
                ],
              })
            }
          >
            <Plus size={16} />
            Adicionar ataque
          </button>
        </>
      )}
      {tab === "bonuses" && (
        <>
          <p className="muted">
            Bônus com nome próprio, somados sempre: bênçãos, treinos, regras da
            casa. Use números negativos para penalidades.
          </p>
          <BonusList
            named
            character={draft}
            // Totals set in "Valores" and bonuses of custom powers are edited
            // where they were created.
            modifiers={draft.modifiers.filter((m) => extra(draft, m))}
            onChange={(modifiers) =>
              set({
                modifiers: [
                  ...draft.modifiers.filter((m) => !extra(draft, m)),
                  ...modifiers,
                ],
              })
            }
            create={() => ({ label: "", source: "ajuste", sourceId: uid() })}
          />
        </>
      )}
      {changed && (
        <Field label="Anotação para o diário (opcional)">
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="O que aconteceu na história?"
          />
        </Field>
      )}
      {pending.length > 0 && (
        <details className="editor-rules">
          <summary>
            {pending.length === 1
              ? "1 ponto diferente das regras do livro"
              : `${pending.length} pontos diferentes das regras do livro`}
          </summary>
          <p className="muted">É só um aviso. Você pode salvar assim mesmo.</p>
          <ul>
            {pending.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </details>
      )}
    </Modal>
  );
}
const extra = (c: Character, m: Character["modifiers"][number]) =>
  !m.id.startsWith("ajuste:") &&
  !c.acquisitions.some((a) => a.id === m.sourceId);

type Part = {
  draft: Character;
  set: (partial: Partial<Character>) => void;
};
function Identity({ draft, set }: Part) {
  return (
    <div className="form-grid">
      <Field label="Nome">
        <input
          value={draft.name}
          onChange={(e) => set({ name: e.target.value })}
        />
      </Field>
      <Field label="Jogador">
        <input
          value={draft.player}
          onChange={(e) => set({ player: e.target.value })}
        />
      </Field>
      <Field label="Raça">
        <select
          value={draft.raceId}
          onChange={(e) => set({ raceId: e.target.value })}
        >
          {RACES.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      </Field>
      {draft.raceId === "suraggel" && (
        <Field label="Herança">
          <select
            value={String(draft.choices.suraggel ?? "Aggelus")}
            onChange={(e) =>
              set({ choices: { ...draft.choices, suraggel: e.target.value } })
            }
          >
            <option>Aggelus</option>
            <option>Sulfure</option>
          </select>
        </Field>
      )}
      <Field label="Origem">
        <select
          value={draft.originId}
          onChange={(e) => set({ originId: e.target.value })}
        >
          <option value="">Sem origem</option>
          {CATALOG.filter((e) => e.kind === "origin").map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Divindade">
        <select
          value={draft.deityId}
          onChange={(e) => set({ deityId: e.target.value })}
        >
          <option value="">Sem devoção</option>
          {CATALOG.filter((e) => e.kind === "deity").map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
        </select>
      </Field>
      <NumberField
        label="Idade"
        value={draft.age}
        onChange={(age) => set({ age })}
        min={0}
      />
      <Field label="Alinhamento / crenças">
        <input
          value={draft.alignment}
          onChange={(e) => set({ alignment: e.target.value })}
        />
      </Field>
    </div>
  );
}
type FullPart = Part & {
  setDraft: (update: (c: Character) => Character) => void;
};
function Skills({ draft, set, setDraft }: FullPart) {
  return (
    <>
      <p className="muted">
        Aqui ficam as escolhas de base. Para mudar só o total de um atributo ou
        perícia, use a aba Valores.
      </p>
      <h3>Atributos iniciais</h3>
      <div className="form-grid">
        {ATTRIBUTES.map((a) => (
          <NumberField
            key={a.id}
            label={`${a.name} inicial`}
            value={draft.attributes[a.id]}
            onChange={(n) =>
              set({ attributes: { ...draft.attributes, [a.id]: n } })
            }
          />
        ))}
      </div>
      {!!RACES.find((r) => r.id === draft.raceId)?.choose && (
        <>
          <h3>Atributos aumentados pela raça</h3>
          <div className="skill-choices">
            {ATTRIBUTES.map((a) => (
              <Toggle
                key={a.id}
                label={a.name}
                checked={draft.racialChoices.includes(a.id)}
                onChange={(yes) =>
                  set({
                    racialChoices: yes
                      ? [...draft.racialChoices, a.id]
                      : draft.racialChoices.filter((x) => x !== a.id),
                  })
                }
              />
            ))}
          </div>
        </>
      )}
      <h3>Perícias treinadas</h3>
      <div className="skill-choices">
        {[
          ...SKILLS.filter((s) => s.id !== "oficio"),
          ...craftSkills(draft),
        ].map((s) => (
          <Toggle
            key={s.id}
            label={s.name}
            checked={draft.trained.some((t) => t.id === s.id)}
            onChange={(yes) => setDraft((d) => setTrained(d, s.id, yes))}
          />
        ))}
      </div>
      <Crafts value={draft.crafts} onChange={(crafts) => set({ crafts })} />
    </>
  );
}
function Crafts({
  value,
  onChange,
}: {
  value: string[];
  onChange: (crafts: string[]) => void;
}) {
  // Kept as typed: rebuilding the text on every key would eat the commas.
  const [text, setText] = useState(value.join(", "));
  return (
    <Field label="Ofícios" hint="Separe por vírgula: ferreiro, alquimista…">
      <input
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          onChange(
            e.target.value
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean),
          );
        }}
      />
    </Field>
  );
}
function Levels({ draft, set, setDraft }: FullPart) {
  const choice = (key: string, value: string | string[]) =>
    set({ choices: { ...draft.choices, [key]: value } });
  const path = String(draft.choices.path ?? "");
  return (
    <>
      <div className="form-grid">
        <Field label="Modo de evolução">
          <select
            value={draft.advancement}
            onChange={(e) =>
              set({ advancement: e.target.value as Character["advancement"] })
            }
          >
            <option value="milestones">Por marcos da história</option>
            <option value="xp">Por pontos de experiência</option>
          </select>
        </Field>
        <NumberField
          label="Experiência (XP)"
          value={draft.xp}
          onChange={(xp) => set({ xp })}
          min={0}
        />
      </div>
      <h3>Classe de cada nível</h3>
      <ol className="level-list">
        {draft.levels.map((l, i) => (
          <li key={i}>
            <span aria-hidden="true">{i + 1}</span>
            <select
              aria-label={`Classe do nível ${i + 1}`}
              value={l.classId}
              onChange={(e) =>
                set({
                  levels: draft.levels.map((x, n) =>
                    n === i ? { ...x, classId: e.target.value } : x,
                  ),
                })
              }
            >
              {CLASSES.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name}
                </option>
              ))}
            </select>
          </li>
        ))}
      </ol>
      <div className="row">
        <button
          className="button"
          disabled={draft.levels.length >= 20}
          onClick={() =>
            set({
              levels: [
                ...draft.levels,
                {
                  classId: draft.levels.at(-1)!.classId,
                  powers: [],
                  notes: "",
                },
              ],
            })
          }
        >
          <Plus size={16} />
          Adicionar nível
        </button>
        <button
          className="button"
          disabled={draft.levels.length < 2}
          onClick={() => setDraft(removeLastLevel)}
        >
          <Trash2 size={16} />
          Tirar o último nível
        </button>
      </div>
      <p className="muted">
        Para escolher poder e magias passo a passo, use Evoluir. Tirar um nível
        também remove o que foi escolhido nele.
      </p>
      {classLevel(draft, "arcanista") > 0 && (
        <>
          <h3>Arcanista</h3>
          <div className="form-grid">
            <Field label="Caminho">
              <select
                value={path}
                onChange={(e) => choice("path", e.target.value)}
              >
                {["Bruxo", "Feiticeiro", "Mago"].map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </Field>
            {path === "Feiticeiro" && (
              <Field label="Linhagem">
                <select
                  value={String(draft.choices.lineage ?? "")}
                  onChange={(e) => choice("lineage", e.target.value)}
                >
                  <option value="">Escolha…</option>
                  {["Dracônica", "Feérica", "Rubra"].map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
              </Field>
            )}
            {path === "Bruxo" && (
              <Field label="Foco arcano">
                <input
                  value={String(draft.choices.focus ?? "")}
                  onChange={(e) => choice("focus", e.target.value)}
                />
              </Field>
            )}
          </div>
        </>
      )}
      {["bardo", "druida"]
        .filter((id) => classLevel(draft, id))
        .map((id) => {
          const schools = magicSchools(draft, id);
          return (
            <div key={id}>
              <h3>
                Escolas de magia · {CLASSES.find((x) => x.id === id)?.name}
              </h3>
              <div className="skill-choices">
                {SCHOOLS.map((s) => (
                  <Toggle
                    key={s}
                    label={s}
                    checked={schools.includes(s)}
                    onChange={(yes) =>
                      choice(
                        `schools:${id}`,
                        yes ? [...schools, s] : schools.filter((x) => x !== s),
                      )
                    }
                  />
                ))}
              </div>
            </div>
          );
        })}
      <h3>Defesa e ataques</h3>
      <Toggle
        label="Mostrar também os ataques das armas na mochila"
        checked={draft.choices.showCarriedAttacks === "sim"}
        onChange={(yes) => choice("showCarriedAttacks", yes ? "sim" : "não")}
      />
    </>
  );
}
