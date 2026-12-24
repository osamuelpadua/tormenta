import { lazy, Suspense, useMemo, useState } from "react";
import {
  BookOpen,
  Check,
  Dices,
  Download,
  History,
  Plus,
  Search,
  Trash2,
  Undo2,
  Upload,
} from "lucide-react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ATTRIBUTES,
  CATALOG,
  CLASS_MAP,
  DAMAGE_TYPES,
  ENTRY_MAP,
  RACES,
  SKILLS,
  sign,
  slug,
} from "../data/rules";
import { uid } from "../domain/character";
import { digitalRoll, physicalRoll } from "../domain/dice";
import { calculate } from "../domain/calculate";
import { learn, validation } from "../domain/creation";
import { newPowerDuplicate } from "../domain/power-acquisition";
import type { CatalogEntry, Character, RollResult } from "../domain/types";
import { db, downloadBackup } from "../storage/database";
import { parseBackup, type Backup } from "../storage/schema";
import { EntryPicker } from "./creation";
import { libraryContext } from "./library-data";
const MapBackups = lazy(() =>
  import("./maps/backups").then((module) => ({ default: module.MapBackups })),
);
import {
  AsyncButton,
  ErrorList,
  Field,
  Modal,
  NumberField,
  Pill,
  SourceButton,
  Toggle,
  useApp,
} from "./shared";

const ACQUIRED_KINDS = [
  "power",
  "classPower",
  "originPower",
  "raceAbility",
  "ability",
  "partner",
];
export function AddEntry({
  spells,
  initialEntry,
  onClose,
}: {
  spells: boolean;
  initialEntry?: CatalogEntry;
  onClose: () => void;
}) {
  const { character: c, commit } = useApp();
  const [draft, setDraft] = useState(() => {
    const draft = structuredClone(c);
    if (
      initialEntry &&
      !draft.acquisitions.some((a) => a.entryId === initialEntry.id)
    )
      return learn(draft, initialEntry.id, c.levels[0].classId);
    return draft;
  });
  const [source, setSource] = useState(c.levels[0].classId);
  // Until a source is picked, each entry keeps the one that offers it.
  const [sourcePicked, setSourcePicked] = useState(false);
  const [mode, setMode] = useState<"spell" | "formula" | "device">("spell");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const relation = useMemo(() => libraryContext(c), [c]);
  const [entries, available] = useMemo(() => {
    const kinds = spells ? ["spell"] : ACQUIRED_KINDS;
    const entries = CATALOG.filter((e) => kinds.includes(e.kind));
    return [
      entries,
      entries.filter((e) => {
        const r = relation(e);
        return (
          r.status !== "owned" && r.status !== "blocked" && !!r.sources.length
        );
      }),
    ];
  }, [relation, spells]);
  const [everything, setEverything] = useState(
    !!initialEntry || !available.length,
  );
  const sourceOf = (entryId: string) => {
    const entry = ENTRY_MAP.get(entryId);
    const sources = (!sourcePicked && entry && relation(entry).sources) || [];
    return !sources.length || sources.includes(source) ? source : sources[0];
  };
  const savedIds = new Set(c.acquisitions.map((a) => a.id));
  const selected = draft.acquisitions.filter((a) => !savedIds.has(a.id));
  const duplicate = newPowerDuplicate(c.acquisitions, [
    ...c.acquisitions,
    ...selected,
  ]);
  return (
    <Modal
      title={spells ? "Aprender magias" : "Adicionar poderes"}
      onClose={onClose}
      wide
      footer={
        <>
          <button className="button" onClick={onClose}>
            Cancelar
          </button>
          <AsyncButton
            disabled={!selected.length || !!duplicate}
            action={async () => {
              try {
                await commit({
                  type: "edit",
                  character: {
                    ...c,
                    acquisitions: [
                      ...c.acquisitions,
                      ...selected.map((a) => ({
                        ...a,
                        source: sourceOf(a.entryId),
                        mode: spells ? mode : undefined,
                        choices: reason.trim()
                          ? { ...a.choices, acquisitionReason: reason.trim() }
                          : a.choices,
                      })),
                    ],
                  },
                  reason: `${selected
                    .map((a) => `+ ${ENTRY_MAP.get(a.entryId)?.name}`)
                    .join(" · ")}${reason.trim() ? ` · ${reason.trim()}` : ""}`,
                });
                onClose();
              } catch (e) {
                setError((e as Error).message);
              }
            }}
          >
            Adicionar à ficha ({selected.length})
          </AsyncButton>
        </>
      }
    >
      <ErrorList errors={error ? [error] : []} />
      {duplicate && (
        <ErrorList errors={[`${duplicate}: esta escolha já foi adicionada.`]} />
      )}
      <div className="form-grid">
        <Field label="Origem da aprendizagem">
          <select
            value={source}
            onChange={(e) => {
              const source = e.target.value;
              setSource(source);
              setSourcePicked(true);
              setDraft((draft) => ({
                ...draft,
                acquisitions: draft.acquisitions.map((a) =>
                  savedIds.has(a.id) ? a : { ...a, source },
                ),
              }));
            }}
          >
            {[...new Set(c.levels.map((l) => l.classId))].map((id) => (
              <option key={id} value={id}>
                {CLASS_MAP.get(id)?.name}
              </option>
            ))}
            {["Raça", "Origem", "Devoção", "Mestre"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Field>
        {spells && (
          <Field label="Forma de uso">
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as typeof mode)}
            >
              <option value="spell">Magia</option>
              <option value="formula">Fórmula alquímica</option>
              <option value="device">Engenhoca</option>
            </select>
          </Field>
        )}
      </div>
      <div className="choice-tabs" role="group" aria-label="Opções exibidas">
        <button
          disabled={!available.length}
          aria-pressed={!everything}
          onClick={() => setEverything(false)}
        >
          Disponíveis para {c.name}
        </button>
        <button aria-pressed={everything} onClick={() => setEverything(true)}>
          Livro inteiro
        </button>
      </div>
      <EntryPicker
        key={String(everything)}
        character={draft}
        source={source}
        entries={everything ? entries : available}
        onChange={setDraft}
        spells={spells}
        savedIds={savedIds}
      />
      <Field label="Anotação (opcional)">
        <input
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Ex.: treino com o mestre da guilda"
        />
      </Field>
    </Modal>
  );
}
export function HistoryModal({ onClose }: { onClose: () => void }) {
  const { character: c, notify } = useApp();
  const events = useLiveQuery(
    () => db.history.where("characterId").equals(c.id).reverse().sortBy("at"),
    [c.id],
  );
  return (
    <Modal
      title="Diário da aventura"
      subtitle="Histórico"
      onClose={onClose}
      wide
      footer={
        <>
          <small className="muted">
            Operações desfeitas permanecem no diário.
          </small>
          <AsyncButton
            className="button"
            action={async () => {
              try {
                await db.undo(c.id, c.revision);
                notify("Última operação desfeita.");
              } catch (e) {
                notify((e as Error).message);
              }
            }}
          >
            <Undo2 size={16} />
            Desfazer última operação
          </AsyncButton>
        </>
      }
    >
      <div className="timeline">
        {events?.map((e) => (
          <article className={e.undone ? "undone" : ""} key={e.id}>
            <div className="timeline-dot" />
            <div className="row between">
              <h3>{e.title}</h3>
              <time>
                {new Date(e.at).toLocaleString("pt-BR", {
                  dateStyle: "short",
                  timeStyle: "short",
                })}
              </time>
            </div>
            <p>{e.detail}</p>
            {e.undone && <Pill>Desfeito</Pill>}
            {e.rolls?.map((r, i) => (
              <details className="roll-detail" key={i}>
                <summary>
                  <Dices size={15} />
                  {r.expression}
                  <b>{r.total}</b>
                  {r.natural && <small>natural {r.natural}</small>}
                </summary>
                <p>
                  {r.dice
                    .map(
                      (d) =>
                        `d${d.sides}: [${d.values.join(", ")}] → mantidos [${d.kept.map((i) => d.values[i]).join(", ")}]`,
                    )
                    .join(" · ")}{" "}
                  · constante: {sign(r.constant)}
                </p>
              </details>
            ))}
          </article>
        ))}
      </div>
    </Modal>
  );
}
export function DiceModal({ onClose }: { onClose: () => void }) {
  const { commit } = useApp();
  const [expression, setExpression] = useState("1d20");
  const [label, setLabel] = useState("Teste da mesa");
  const [error, setError] = useState("");
  const [result, setResult] = useState<RollResult>();
  // Tapping the same die again adds another one: d6, d6 → 2d6.
  const addDie = (sides: number) => {
    const same = expression.trim().match(/^(\d*)d(\d+)([+-]\d+)?$/i);
    setResult(undefined);
    setExpression(
      result === undefined && same && Number(same[2]) === sides && touched
        ? `${Number(same[1] || 1) + 1}d${sides}${same[3] ?? ""}`
        : `1d${sides}`,
    );
    setTouched(true);
  };
  const [touched, setTouched] = useState(false);
  return (
    <Modal
      title="Registrar dados da mesa"
      subtitle="Dados físicos"
      onClose={onClose}
      footer={
        <>
          <button className="button" onClick={onClose}>
            Cancelar
          </button>
          <AsyncButton
            className="button"
            action={async () => {
              try {
                await commit({ type: "roll", expression, label });
                onClose();
              } catch (e) {
                setError((e as Error).message);
              }
            }}
          >
            <Check size={17} />
            Informar resultados
          </AsyncButton>
          <AsyncButton
            action={async () => {
              setError("");
              try {
                const roll = digitalRoll(expression);
                await commit({
                  type: "roll",
                  expression,
                  label,
                  physicalRolls: roll.values.length ? [roll] : [],
                });
                setResult(physicalRoll(expression, roll.values));
              } catch (e) {
                setResult(undefined);
                setError((e as Error).message);
              }
            }}
          >
            <Dices size={17} />
            Rolar no app
          </AsyncButton>
        </>
      }
    >
      <ErrorList errors={error ? [error] : []} />
      {result && (
        <div
          className="dice-result"
          role="status"
          data-natural={
            result.natural === 20 || result.natural === 1
              ? result.natural
              : undefined
          }
        >
          <strong>{result.total}</strong>
          <span>
            {result.expression}
            <small>
              {result.dice
                .map((die) => `d${die.sides}: ${die.values.join(", ")}`)
                .join(" · ")}
              {result.constant ? ` · ${sign(result.constant)}` : ""}
              {result.natural === 20
                ? " · 20 natural!"
                : result.natural === 1
                  ? " · 1 natural"
                  : ""}
            </small>
          </span>
        </div>
      )}
      <div className="dice-types">
        {[4, 6, 8, 10, 12, 20, 100].map((s) => (
          <button key={s} onClick={() => addDie(s)}>
            d{s}
          </button>
        ))}
      </div>
      <Field label="Expressão de dados">
        <input
          className="dice-expression"
          value={expression}
          onChange={(e) => setExpression(e.target.value)}
          data-autofocus
        />
      </Field>
      <Field label="Identificação da rolagem">
        <input value={label} onChange={(e) => setLabel(e.target.value)} />
      </Field>
      <p className="muted">
        Toque de novo no mesmo dado para somar outro. Exemplos: 1d20+5, 2d6+3,
        4d6kh3 (mantém os três maiores). Rolou na mesa? Informe os resultados e
        o app soma os modificadores.
      </p>
    </Modal>
  );
}
export { BookModal } from "./book";
export function BackupModal({
  onClose,
  onImported,
}: {
  onClose: () => void;
  onImported: (id: string) => void;
}) {
  const [preview, setPreview] = useState<Backup>();
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState("");
  const characters = useLiveQuery(() => db.characters.toArray(), []);
  const recovery = useLiveQuery(() => db.recovery.toArray(), []);
  return (
    <Modal
      title="Guarde sua história"
      subtitle="Backups locais"
      onClose={onClose}
      footer={
        <>
          <button className="button" onClick={onClose}>
            Fechar
          </button>
          {preview && (
            <AsyncButton
              action={async () => {
                try {
                  const added = await db.importBackup(preview);
                  onImported(added[0].id);
                  onClose();
                } catch (e) {
                  setError((e as Error).message);
                }
              }}
            >
              <Upload size={16} />
              Importar como cópias
            </AsyncButton>
          )}
        </>
      }
    >
      <p className="lead">
        Seus personagens ficam neste navegador. Um backup leva a aventura para
        outro dispositivo.
      </p>
      <ErrorList errors={error ? [error] : []} />
      <div className="backup-options">
        <AsyncButton
          className="backup-card"
          action={async () => {
            try {
              downloadBackup(await db.exportBackup());
            } catch (e) {
              setError((e as Error).message);
            }
          }}
        >
          <Download size={26} />
          <strong>Exportar personagens</strong>
          <small>
            {characters?.length ?? 0} personagem(ns), sessões e histórico
          </small>
        </AsyncButton>
        <label className="backup-card">
          <Upload size={26} />
          <strong>Importar backup</strong>
          <small>Selecionar arquivo JSON</small>
          <input
            type="file"
            accept=".json,application/json"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              try {
                if (file.size > 50 * 1024 * 1024)
                  throw new Error("Arquivo maior que 50 MB.");
                const parsed = parseBackup(await file.text());
                setPreview(parsed.backup);
                setWarnings(parsed.warnings);
                setError("");
              } catch (err) {
                setError((err as Error).message);
                setPreview(undefined);
              }
            }}
          />
        </label>
      </div>
      {preview && (
        <section className="backup-preview">
          <h3>Prévia da importação</h3>
          <p>
            {preview.history.length} eventos · exportado em{" "}
            {new Date(preview.exportedAt).toLocaleString("pt-BR")}
          </p>
          {preview.characters.map((c) => (
            <div className="row between" key={c.id}>
              <span>
                {c.name} · nível {c.levels.length}
              </span>
              <Pill tone="green">
                {characters?.some((x) => x.id === c.id)
                  ? "Será uma cópia"
                  : "Novo personagem"}
              </Pill>
            </div>
          ))}
          {warnings.map((w) => (
            <p className="notice" key={w}>
              {w}
            </p>
          ))}
        </section>
      )}
      {!!recovery?.length && (
        <details className="source-details">
          <summary>Recuperação local ({recovery.length})</summary>
          {recovery.map((r) => (
            <div className="row between" key={r.id}>
              <span>{r.reason}</span>
              <button
                className="button small"
                onClick={() => {
                  setPreview({
                    format: "tormenta-personagens",
                    schema: 1,
                    catalog: "t20-jda-2023-11-17",
                    exportedAt: r.at,
                    characters: r.characters,
                    history: r.history,
                  });
                }}
              >
                Prévia
              </button>
            </div>
          ))}
        </details>
      )}
      <small className="muted">
        A importação preserva os personagens existentes e valida a estrutura
        antes de gravar. Backups incluem os recursos e efeitos em andamento.
      </small>
      <Suspense fallback={<p>Preparando backups de mapas…</p>}>
        <MapBackups />
      </Suspense>
    </Modal>
  );
}
