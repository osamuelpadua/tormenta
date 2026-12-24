import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Sparkles } from "lucide-react";
import {
  CATALOG,
  CLASSES,
  CLASS_MAP,
  ENTRY_MAP,
  SCHOOLS,
  SKILLS,
  classLevel,
  maxCircle,
} from "../data/rules";
import { calculate } from "../domain/calculate";
import {
  classDeityIssue,
  devotionPowerCount,
  learn,
  magicSchools,
  powerOptions,
  spellOptions,
} from "../domain/creation";
import {
  advancementXp,
  classSpell,
  evolutionPowers,
  evolutionSpells,
  newEvolutionErrors,
  powerChoiceIssue,
} from "../domain/evolution";
import type { Acquisition, CatalogEntry, Character } from "../domain/types";
import { newPowerDuplicate } from "../domain/power-acquisition";
import { AcquisitionChoices } from "./creation";
import { BookSubjectButton } from "./entry-readout";
import { EvolutionPicker } from "./evolution-picker";
import { ExperienceModal } from "./experience";
import { ErrorList, Field, Modal, Toggle, useApp } from "./shared";
import "./evolution.css";

type Stage = "class" | "power" | "spells" | "review";
const stageNames: Record<Stage, string> = {
  class: "Classe",
  power: "Poder",
  spells: "Magias",
  review: "Revisão",
};
type ChoiceEdits = Character["choices"];
const format = (n: number) => n.toLocaleString("pt-BR");

export function Evolution({ onClose }: { onClose: () => void }) {
  const { character: c, commit } = useApp();
  const [startingLevels, setStartingLevels] = useState(c.levels);
  const [source, setSource] = useState(c.levels.at(-1)!.classId);
  const [changes, setChanges] = useState<ChoiceEdits>({});
  const [deity, setDeity] = useState<string>();
  const [added, setAdded] = useState<Acquisition[]>([]);
  const [stage, setStage] = useState<Stage>("class");
  const [resourceMode, setResourceMode] = useState<"keep" | "increase">("keep");
  const [exception, setException] = useState("");
  const [revealIssues, setRevealIssues] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [xpOpen, setXpOpen] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const pendingId = useId();
  const moved = useRef(false);
  useLayoutEffect(() => {
    if (!moved.current) return;
    heading.current?.closest(".modal-body")?.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, [stage]);

  const go = (next: Stage) => {
    moved.current = true;
    if (next === stage) heading.current?.focus();
    setStage(next);
    setError("");
  };
  const newLevel = c.levels.length + 1;
  const cls = CLASS_MAP.get(source)!;
  const n = classLevel(c, source) + 1;
  const draft = useMemo<Character>(
    () => ({
      ...c,
      deityId: deity ?? c.deityId,
      choices: { ...c.choices, ...changes },
      levels: [...c.levels, { classId: source, powers: [], notes: "" }],
      acquisitions: [
        ...c.acquisitions.filter(
          (a) =>
            deity === undefined ||
            deity === c.deityId ||
            a.source !== "Devoção",
        ),
        ...added,
      ],
    }),
    [c, source, changes, deity, added],
  );
  const before = useMemo(() => calculate(c), [c]);
  const after = useMemo(() => calculate(draft), [draft]);
  const conflicts =
    newLevel > 20 ||
    JSON.stringify(c.levels) !== JSON.stringify(startingLevels);
  const classIssues: string[] = [];
  const schoolClass = source === "bardo" || source === "druida";
  const schools = magicSchools(draft, source);
  const newArcanist = n === 1 && source === "arcanista";
  const validPath = ["Bruxo", "Feiticeiro", "Mago"].includes(
    String(draft.choices.path),
  );
  const canChooseDeity =
    n === 1 && ["druida", "paladino", "clerigo"].includes(source);
  const deityOptions = CATALOG.filter(
    (e) => e.kind === "deity" && !classDeityIssue(draft, e.id),
  );
  const devotionOptions = canChooseDeity ? powerOptions(draft, "Devoção") : [];
  const devotion = draft.acquisitions.filter((a) => a.source === "Devoção");
  const pickedDevotion = added.filter((a) => a.source === "Devoção");
  const devotionTotal = devotionPowerCount(draft);
  const devotionNeeded = canChooseDeity
    ? Math.max(0, devotionTotal - devotion.length)
    : 0;
  const chooseDevotion =
    canChooseDeity && (devotionNeeded > 0 || pickedDevotion.length > 0);
  const missingXp = advancementXp(c);
  const pendingXp = missingXp
    ? `Faltam ${format(missingXp)} XP para o nível ${newLevel}.`
    : "";

  if (newArcanist && !validPath)
    classIssues.push("Escolha o caminho do arcanista.");
  if (
    newArcanist &&
    draft.choices.path === "Feiticeiro" &&
    !draft.choices.lineage
  )
    classIssues.push("Escolha a linhagem do feiticeiro.");
  if (schoolClass && schools.length !== 3)
    classIssues.push(`Escolha três escolas de magia (${schools.length}/3).`);
  const deityIssue = classDeityIssue(draft, draft.deityId);
  if (canChooseDeity && deityIssue) classIssues.push(deityIssue);
  if (devotionNeeded)
    classIssues.push(
      devotionNeeded === 1
        ? "Escolha mais um poder concedido."
        : `Escolha mais ${devotionNeeded} poderes concedidos.`,
    );
  if (pendingXp) classIssues.push(pendingXp);

  const power = added.find(
    (a) => a.source === source && ENTRY_MAP.get(a.entryId)?.kind !== "spell",
  );
  const powerEntry = power && ENTRY_MAP.get(power.entryId);
  // Check prerequisites before applying the power being considered.
  const powerList = useMemo(
    () =>
      n > 1
        ? evolutionPowers(
            c,
            power
              ? {
                  ...draft,
                  acquisitions: draft.acquisitions.filter(
                    (a) => a.id !== power.id,
                  ),
                }
              : draft,
            source,
          )
        : [],
    [c, draft, n, power, source],
  );
  const powerIssues: string[] = [];
  if (n > 1 && !powerEntry)
    powerIssues.push("Escolha um poder para este nível.");
  if (power && powerEntry) {
    const reason = powerList.find(
      ({ entry }) => entry.id === powerEntry.id,
    )?.reason;
    const choiceIssue = powerChoiceIssue(powerEntry, power);
    if (reason) powerIssues.push(`${powerEntry.name}: ${reason}`);
    if (choiceIssue) powerIssues.push(choiceIssue);
  }

  const spellCount = evolutionSpells(c, draft, source);
  const spells = added.filter((a) => classSpell(a, source));
  const spellCatalog = spellOptions(draft, source);
  const known = new Set(
    c.acquisitions.filter((a) => classSpell(a, source)).map((a) => a.entryId),
  );
  const spellsOutsideList = spells.filter(
    (a) => !spellCatalog.some((e) => e.id === a.entryId),
  );
  const spellIssues: string[] = [];
  if (spells.length < spellCount)
    spellIssues.push(
      `Escolha mais ${spellCount - spells.length} ${spellCount - spells.length === 1 ? "magia" : "magias"}.`,
    );
  if (spells.length > spellCount)
    spellIssues.push(
      `Remova ${spells.length - spellCount} ${spells.length - spellCount === 1 ? "magia deste nível" : "magias deste nível"}.`,
    );
  for (const a of spellsOutsideList)
    spellIssues.push(
      `Remova ${ENTRY_MAP.get(a.entryId)?.name}: a magia ficou fora das opções da classe.`,
    );
  const duplicate = newPowerDuplicate(c.acquisitions, draft.acquisitions);
  if (duplicate)
    powerIssues.push(`${duplicate}: esta escolha já foi adicionada.`);
  const ruleIssues = useMemo(() => newEvolutionErrors(c, draft), [c, draft]);
  const reviewIssues = ruleIssues.filter(
    (issue) =>
      !(
        schoolClass &&
        schools.length !== 3 &&
        issue === `${cls.name}: escolha três escolas de magia.`
      ) &&
      !(
        devotionNeeded &&
        issue === `Escolha ${devotionTotal} poder(es) concedido(s) da devoção.`
      ) &&
      !spellsOutsideList.some((a) =>
        issue.startsWith(
          `${ENTRY_MAP.get(a.entryId)?.name}: tipo, escola ou círculo indisponível`,
        ),
      ) &&
      !powerIssues.includes(issue) &&
      !classIssues.includes(issue),
  );
  const issues = {
    class: classIssues,
    power: powerIssues,
    spells: spellIssues,
    review: reviewIssues,
  };
  const allIssues = [
    ...new Set([
      ...classIssues,
      ...powerIssues,
      ...spellIssues,
      ...reviewIssues,
    ]),
  ];
  const stages: Stage[] = [
    "class",
    ...(n > 1 ? ["power" as const] : []),
    ...(spellCount || spells.length ? ["spells" as const] : []),
    "review",
  ];
  const position = stages.indexOf(stage);
  const setChoice = (key: string, value: string | string[]) =>
    setChanges((prev) => ({ ...prev, [key]: value }));
  const chooseClass = (id: string) => {
    setSource(id);
    setAdded([]);
    setChanges({});
    setDeity(undefined);
    setException("");
    setRevealIssues(false);
  };
  const pick = (entry: CatalogEntry, origin: string, current?: Acquisition) => {
    if (current) setAdded((prev) => prev.filter((a) => a.id !== current.id));
    else {
      const learned = learn(draft, entry.id, origin);
      if (learned !== draft)
        setAdded((prev) => [...prev, learned.acquisitions.at(-1)!]);
    }
  };
  const selectedPower = power ? [power.entryId] : [];
  const levelText = cls.progression[String(n) as keyof typeof cls.progression];
  const hasException = !!exception.trim() && !duplicate;
  const next = async () => {
    if (conflicts || busy) return;
    if (stage !== "review") {
      go(stages[position + 1]);
      return;
    }
    if (allIssues.length && !hasException) {
      setRevealIssues(true);
      const first = stages.find((id) => id !== "review" && issues[id].length);
      if (first) go(first);
      else document.getElementById(pendingId)?.focus();
      return;
    }
    setBusy(true);
    setError("");
    try {
      await commit({
        type: "level",
        character: {
          ...draft,
          choices: {
            ...draft.choices,
            ...(allIssues.length && hasException
              ? {
                  levelException: exception.trim(),
                  reviewedExceptions: allIssues,
                }
              : {}),
          },
          levels: [
            ...c.levels,
            {
              classId: source,
              powers: added.map((a) => a.entryId),
              notes: allIssues.length ? exception.trim() : "",
            },
          ],
        },
        resourceMode,
      });
      onClose();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Não foi possível salvar a evolução. Tente novamente.",
      );
    } finally {
      setBusy(false);
    }
  };
  const restart = () => {
    setStartingLevels(c.levels);
    chooseClass(c.levels.at(-1)!.classId);
    go("class");
  };

  return (
    <Modal
      title={
        newLevel <= 20
          ? `Evoluir para o nível ${newLevel}`
          : "Evolução de personagem"
      }
      subtitle={c.name}
      className="evolution-dialog"
      wide
      keepOpen
      onClose={() => {
        if (!busy) onClose();
      }}
      toolbar={
        !conflicts && (
          <nav aria-label="Etapas da evolução" className="evolution-steps">
            {stages.map((id) => (
              <button
                type="button"
                key={id}
                aria-current={stage === id ? "step" : undefined}
                disabled={busy}
                onClick={() => go(id)}
              >
                {stages.indexOf(id) < position && !issues[id].length && (
                  <Check aria-hidden="true" size={14} />
                )}
                {stageNames[id]}
                {issues[id].length > 0 && revealIssues && (
                  <span
                    className="evolution-step-dot"
                    aria-label="com pendências"
                  />
                )}
              </button>
            ))}
          </nav>
        )
      }
      footer={
        <>
          {error && (
            <p className="evolution-save-error" role="alert">
              {error}
            </p>
          )}
          <button
            type="button"
            className="button"
            disabled={busy}
            onClick={
              stage === "class" || conflicts
                ? onClose
                : () => go(stages[position - 1])
            }
          >
            {stage !== "class" && !conflicts && <ArrowLeft size={16} />}
            {stage === "class" || conflicts ? "Cancelar" : "Voltar"}
          </button>
          {conflicts ? (
            newLevel <= 20 && (
              <button
                type="button"
                className="button primary"
                onClick={restart}
              >
                Recomeçar
              </button>
            )
          ) : (
            <button
              type="button"
              className="button primary"
              disabled={busy}
              onClick={() => void next()}
            >
              {busy
                ? "Salvando…"
                : stage !== "review"
                  ? "Continuar"
                  : allIssues.length && !hasException
                    ? "Ver pendências"
                    : "Confirmar evolução"}
              {!busy && <ArrowRight size={16} />}
            </button>
          )}
        </>
      }
    >
      {conflicts ? (
        <div className="notice" role="status">
          {newLevel > 20
            ? "O personagem já atingiu o nível máximo (20)."
            : "Os níveis da ficha mudaram enquanto esta janela estava aberta. Recomece com a ficha atualizada."}
        </div>
      ) : (
        <div className="evolution-content" key={stage}>
          {stage === "class" && (
            <>
              <h3 ref={heading} tabIndex={-1}>
                Ganhos deste nível
              </h3>
              {missingXp > 0 && (
                <div className="evolution-xp">
                  <span>
                    Faltam <strong>{format(missingXp)} XP</strong> para o nível{" "}
                    {newLevel}.
                  </span>
                  <button
                    type="button"
                    className="button small"
                    onClick={() => setXpOpen(true)}
                  >
                    Registrar XP
                  </button>
                </div>
              )}
              <div className="evolution-gains">
                <div>
                  <span>PV máximos</span>
                  <strong>
                    {before.hp.total} <ArrowRight size={14} /> {after.hp.total}
                  </strong>
                </div>
                <div>
                  <span>PM máximos</span>
                  <strong>
                    {before.mp.total} <ArrowRight size={14} /> {after.mp.total}
                  </strong>
                </div>
              </div>
              <div className="evolution-class-summary">
                <strong>
                  {cls.name} {n}
                </strong>
                <p>{levelText}</p>
                <details>
                  <summary>Trocar a classe do novo nível</summary>
                  <Field label="Classe do novo nível">
                    <select
                      value={source}
                      onChange={(e) => chooseClass(e.target.value)}
                    >
                      {CLASSES.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.name} · nível {classLevel(c, option.id) + 1}
                        </option>
                      ))}
                    </select>
                  </Field>
                  {n === 1 && (
                    <p className="muted">
                      As proficiências e perícias iniciais continuam sendo as da
                      primeira classe.
                    </p>
                  )}
                </details>
                <BookSubjectButton subject={`class:${source}`} />
              </div>
              {newArcanist && (
                <>
                  <Field label="Caminho do arcanista">
                    <select
                      value={validPath ? String(draft.choices.path) : ""}
                      onChange={(e) => setChoice("path", e.target.value)}
                    >
                      <option value="" disabled>
                        Escolha um caminho…
                      </option>
                      {["Bruxo", "Feiticeiro", "Mago"].map((path) => (
                        <option key={path}>{path}</option>
                      ))}
                    </select>
                  </Field>
                  {draft.choices.path === "Feiticeiro" && (
                    <Field label="Linhagem">
                      <select
                        value={String(draft.choices.lineage ?? "")}
                        onChange={(e) => setChoice("lineage", e.target.value)}
                      >
                        <option value="">Escolha uma linhagem…</option>
                        {["Dracônica", "Feérica", "Rubra"].map((lineage) => (
                          <option key={lineage}>{lineage}</option>
                        ))}
                      </select>
                    </Field>
                  )}
                  {draft.choices.path === "Bruxo" && (
                    <Field label="Foco arcano (opcional)">
                      <input
                        value={String(draft.choices.focus ?? "")}
                        onChange={(e) => setChoice("focus", e.target.value)}
                      />
                    </Field>
                  )}
                </>
              )}
              {schoolClass &&
                (n === 1 ||
                  schools.length !== 3 ||
                  changes[`schools:${source}`]) && (
                  <fieldset className="evolution-schools">
                    <legend>Escolas de magia ({schools.length}/3)</legend>
                    {SCHOOLS.map((school) => (
                      <Toggle
                        key={school}
                        label={school}
                        checked={schools.includes(school)}
                        disabled={
                          !schools.includes(school) && schools.length >= 3
                        }
                        onChange={(checked) =>
                          setChoice(
                            `schools:${source}`,
                            checked
                              ? [...schools, school]
                              : schools.filter((name) => name !== school),
                          )
                        }
                      />
                    ))}
                  </fieldset>
                )}
              {canChooseDeity && (
                <Field label="Divindade">
                  <select
                    value={draft.deityId}
                    onChange={(e) => {
                      setDeity(e.target.value);
                      setAdded((prev) =>
                        prev.filter((a) => a.source !== "Devoção"),
                      );
                    }}
                  >
                    <option value="" disabled={!!classDeityIssue(draft, "")}>
                      {classDeityIssue(draft, "")
                        ? "Escolha uma divindade…"
                        : "Sem devoção específica"}
                    </option>
                    {draft.deityId &&
                      !deityOptions.some((e) => e.id === draft.deityId) && (
                        <option value={draft.deityId} disabled>
                          {ENTRY_MAP.get(draft.deityId)?.name ??
                            "Devoção atual"}{" "}
                          (incompatível)
                        </option>
                      )}
                    {deityOptions.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.name}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
              {deity !== undefined &&
                deity !== c.deityId &&
                c.acquisitions.some((a) => a.source === "Devoção") && (
                  <p className="muted">
                    Os poderes concedidos pela devoção anterior serão
                    substituídos.
                  </p>
                )}
              {chooseDevotion && (
                <>
                  <h4>
                    Poderes concedidos ({devotion.length}/{devotionTotal})
                  </h4>
                  <EvolutionPicker
                    key={draft.deityId}
                    options={devotionOptions
                      .filter(
                        (entry) =>
                          !devotion.some(
                            (a) =>
                              a.entryId === entry.id &&
                              !pickedDevotion.includes(a),
                          ),
                      )
                      .map((entry) => ({ entry }))}
                    selected={pickedDevotion.map((a) => a.entryId)}
                    multiple
                    full={!devotionNeeded}
                    onPick={(entry) =>
                      pick(
                        entry,
                        "Devoção",
                        pickedDevotion.find((a) => a.entryId === entry.id),
                      )
                    }
                    placeholder="Pesquisar poderes concedidos…"
                  />
                </>
              )}
              <ErrorList
                errors={
                  revealIssues
                    ? classIssues.filter((issue) => issue !== pendingXp)
                    : []
                }
              />
            </>
          )}
          {stage === "power" && (
            <>
              <h3 ref={heading} tabIndex={-1}>
                Escolha um poder
              </h3>
              <p className="muted">
                {power
                  ? "Toque no poder escolhido para trocar a escolha."
                  : `Escolha um poder de ${cls.name} ou um poder geral.`}
              </p>
              <EvolutionPicker
                options={powerList}
                selected={selectedPower}
                onPick={(entry) => pick(entry, source, power)}
                placeholder="Pesquisar poderes…"
              >
                {power && powerEntry && (
                  <AcquisitionChoices
                    character={draft}
                    entry={powerEntry}
                    acquisitionId={power.id}
                    evolution
                    onChange={(updated) =>
                      setAdded((prev) =>
                        prev.map(
                          (a) =>
                            updated.acquisitions.find(
                              (next) => next.id === a.id,
                            ) ?? a,
                        ),
                      )
                    }
                  />
                )}
                <ErrorList errors={power || revealIssues ? powerIssues : []} />
              </EvolutionPicker>
            </>
          )}
          {stage === "spells" && (
            <>
              <h3 ref={heading} tabIndex={-1}>
                Aprenda novas magias
              </h3>
              <p className="muted">
                {cls.name} · {spells.length}/{spellCount} escolhidas · até o{" "}
                {maxCircle(draft, source)}º círculo
              </p>
              {schoolClass && schools.length !== 3 && (
                <button className="button small" onClick={() => go("class")}>
                  Escolher escolas de magia
                </button>
              )}
              <EvolutionPicker
                options={[
                  ...spellCatalog
                    .filter((entry) => !known.has(entry.id))
                    .map((entry) => ({ entry })),
                  ...spellsOutsideList.flatMap((a) => {
                    const entry = ENTRY_MAP.get(a.entryId);
                    return entry
                      ? [
                          {
                            entry,
                            reason:
                              "Fora das opções atuais. Toque para remover.",
                          },
                        ]
                      : [];
                  }),
                ]}
                selected={spells.map((a) => a.entryId)}
                multiple
                full={spells.length >= spellCount}
                onPick={(entry) =>
                  pick(
                    entry,
                    source,
                    spells.find((a) => a.entryId === entry.id),
                  )
                }
                placeholder="Pesquisar magias…"
              />
              {draft.choices.path === "Mago" &&
                source === "arcanista" &&
                spells.length > 0 && (
                  <details className="evolution-extra">
                    <summary>Memorizar magias novas (opcional)</summary>
                    <p className="muted">
                      O mago pode memorizar até metade das magias conhecidas.
                    </p>
                    {spells.map((spell) => {
                      const repertoire = draft.acquisitions.filter((a) =>
                        classSpell(a, source),
                      );
                      const slots = Math.floor(repertoire.length / 2);
                      const prepared = repertoire.filter(
                        (a) => a.prepared,
                      ).length;
                      return (
                        <Toggle
                          key={spell.id}
                          label={`Memorizar ${ENTRY_MAP.get(spell.entryId)?.name}`}
                          checked={!!spell.prepared}
                          disabled={!spell.prepared && prepared >= slots}
                          onChange={(prepared) =>
                            setAdded((prev) =>
                              prev.map((a) =>
                                a.id === spell.id ? { ...a, prepared } : a,
                              ),
                            )
                          }
                        />
                      );
                    })}
                  </details>
                )}
              {revealIssues && <ErrorList errors={spellIssues} />}
            </>
          )}
          {stage === "review" && (
            <>
              <h3 ref={heading} tabIndex={-1}>
                Revise o novo nível
              </h3>
              {allIssues.length > 0 && (
                <div
                  className="evolution-pending"
                  id={pendingId}
                  tabIndex={-1}
                  role={revealIssues ? "alert" : undefined}
                >
                  <strong>
                    {hasException
                      ? "Você pode confirmar mesmo com isto pendente"
                      : "O que falta para confirmar"}
                  </strong>
                  <ul>
                    {stages.flatMap((id) =>
                      issues[id].map((issue) => (
                        <li key={`${id}:${issue}`}>
                          <span>{issue}</span>
                          {id !== "review" && (
                            <button
                              type="button"
                              className="text-button"
                              onClick={() => go(id)}
                            >
                              {id === "class"
                                ? "Ver classe"
                                : id === "power"
                                  ? "Ver poder"
                                  : "Ver magias"}{" "}
                              <ArrowRight size={13} />
                            </button>
                          )}
                        </li>
                      )),
                    )}
                  </ul>
                  {!hasException && !duplicate && (
                    <button
                      type="button"
                      className="button small"
                      onClick={() => setException("Decisão do jogador")}
                    >
                      Evoluir mesmo assim
                    </button>
                  )}
                </div>
              )}
              <section
                className="evolution-comparison"
                aria-label="Comparação da ficha"
              >
                <h4>
                  {cls.name} {n} · nível total {c.levels.length} → {newLevel}
                </h4>
                {levelText && <p>{levelText}</p>}
                {[
                  ["PV máximos", before.hp.total, after.hp.total],
                  ["PM máximos", before.mp.total, after.mp.total],
                  ["Defesa", before.defense.total, after.defense.total],
                  ...Object.entries(after.skills)
                    .filter(
                      ([id, value]) => before.skills[id]?.total !== value.total,
                    )
                    .map(([id, value]) => [
                      SKILLS.find((s) => s.id === id)?.name ?? id,
                      before.skills[id]?.total ?? 0,
                      value.total,
                    ]),
                ].map(([label, a, b]) => (
                  <div className="comparison-row" key={label}>
                    <span>{label}</span>
                    <b>{a}</b>
                    <ArrowRight size={15} />
                    <b>{b}</b>
                  </div>
                ))}
                {added.length > 0 && (
                  <ul className="evolution-rewards">
                    {added.map((a) => (
                      <li key={a.id}>
                        <Sparkles size={15} /> {ENTRY_MAP.get(a.entryId)?.name}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <details className="evolution-extra">
                <summary>Ajustar PV e PM atuais</summary>
                <Field label="PV e PM atuais após a evolução">
                  <select
                    value={resourceMode}
                    onChange={(e) =>
                      setResourceMode(e.target.value as typeof resourceMode)
                    }
                  >
                    <option value="keep">Preservar os valores atuais</option>
                    <option value="increase">
                      Acrescentar o aumento dos máximos
                    </option>
                  </select>
                </Field>
              </details>
              {allIssues.length > 0 && (
                <details className="evolution-extra">
                  <summary>Anotar autorização do mestre (opcional)</summary>
                  <Field
                    label="Mestre e motivo"
                    hint="A autorização e as pendências ficam registradas na ficha."
                  >
                    <textarea
                      value={exception}
                      onChange={(e) => setException(e.target.value)}
                      rows={2}
                    />
                  </Field>
                </details>
              )}
            </>
          )}
        </div>
      )}
      {xpOpen && <ExperienceModal onClose={() => setXpOpen(false)} />}
    </Modal>
  );
}
