import { useState } from "react";
import { Check, Lock, Plus, TrendingUp } from "lucide-react";
import { CLASSES, classLevel } from "../data/rules";
import { describeEdit, removeLastLevel } from "../domain/adjustments";
import {
  acquisitionName,
  choiceSummary,
  isCustom,
  journey,
} from "../domain/repertoire";
import { EntityIcon } from "./entity-icon";
import { experience } from "./experience";
import { AsyncButton, Field, Modal, useApp } from "./shared";
import { ENTRY_MAP } from "../data/rules";

const format = (n: number) => n.toLocaleString("pt-BR");

/** The whole career, level by level: what was chosen and what comes next. */
export function Journey({
  onEvolve,
  onAdd,
  onCustom,
  onClose,
}: {
  onEvolve: () => void;
  onAdd: () => void;
  onCustom: (id: string) => void;
  onClose: () => void;
}) {
  const { character: c, commit, openEntry } = useApp();
  const current = c.levels.length;
  const [nextClass, setNextClass] = useState(c.levels.at(-1)!.classId);
  const [all, setAll] = useState(false);
  const levels = journey(c, nextClass);
  const past = levels.slice(0, current).reverse();
  const future = levels.slice(current, all ? 20 : current + 3);
  const xp = experience(c);
  return (
    <Modal
      title="Evolução"
      subtitle={`${c.name} · nível ${current}`}
      className="journey-dialog"
      wide
      onClose={onClose}
      footer={
        <>
          <button className="button" onClick={onClose}>
            Fechar
          </button>
          {current < 20 && (
            <button className="button primary" onClick={onEvolve}>
              <TrendingUp size={16} />
              Evoluir para o nível {current + 1}
            </button>
          )}
        </>
      }
    >
      {current < 20 && (
        <section aria-label="Próximos níveis">
          <div className="journey-heading">
            <h3>O que vem a seguir</h3>
            <Field label="Se continuar como">
              <select
                value={nextClass}
                onChange={(e) => setNextClass(e.target.value)}
              >
                {CLASSES.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name}
                    {classLevel(c, cls.id) ? ` (${classLevel(c, cls.id)})` : ""}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <ol className="journey" data-future>
            {future.map((l) => (
              <li
                key={l.level}
                data-next={l.level === current + 1 || undefined}
              >
                <span className="journey-level">
                  {l.level === current + 1 && xp.ready ? (
                    <strong>{l.level}</strong>
                  ) : (
                    <>
                      <strong>{l.level}</strong>
                      <Lock size={11} aria-hidden="true" />
                    </>
                  )}
                </span>
                <div>
                  <p className="journey-title">
                    {l.className} {l.classLevel}
                    {c.advancement === "xp" && (
                      <small>
                        {c.xp >= l.xp
                          ? "XP suficiente"
                          : `faltam ${format(l.xp - c.xp)} XP`}
                      </small>
                    )}
                  </p>
                  <Gains gains={l.gains} />
                </div>
              </li>
            ))}
          </ol>
          {current + 3 < 20 && (
            <button className="text-button" onClick={() => setAll(!all)}>
              {all ? "Mostrar só os próximos" : "Ver até o nível 20"}
            </button>
          )}
        </section>
      )}
      <section aria-label="Níveis alcançados">
        <h3>Sua trajetória</h3>
        <ol className="journey">
          {past.map((l) => (
            <li key={l.level} data-current={l.level === current || undefined}>
              <span className="journey-level">
                <strong>{l.level}</strong>
                {l.level !== current && <Check size={11} aria-hidden="true" />}
              </span>
              <div>
                <p className="journey-title">
                  {l.className} {l.classLevel}
                  {l.level === current && <small>nível atual</small>}
                </p>
                <Gains gains={l.gains} />
                {l.acquisitions.length > 0 && (
                  <ul className="journey-picks">
                    {l.acquisitions.map((a) => {
                      const entry = ENTRY_MAP.get(a.entryId);
                      const detail = choiceSummary(a);
                      return (
                        <li key={a.id}>
                          <button
                            disabled={!entry && !isCustom(a)}
                            onClick={() =>
                              entry ? openEntry(entry) : onCustom(a.id)
                            }
                          >
                            <EntityIcon name={acquisitionName(a)} size={20} />
                            {acquisitionName(a)}
                            {detail && <small>{detail}</small>}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
                {l.notes && l.notes !== levels[l.level - 2]?.notes && (
                  <p className="muted">{l.notes}</p>
                )}
                {l.level === current && (
                  <div className="row journey-actions">
                    <button className="button small" onClick={onAdd}>
                      <Plus size={15} />
                      Adicionar poder
                    </button>
                    {current > 1 && (
                      <AsyncButton
                        className="button small"
                        action={async () => {
                          const next = removeLastLevel(c);
                          await commit({
                            type: "edit",
                            character: next,
                            reason: describeEdit(c, next),
                          });
                        }}
                      >
                        Voltar ao nível {current - 1}
                      </AsyncButton>
                    )}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ol>
      </section>
    </Modal>
  );
}
function Gains({
  gains,
}: {
  gains: ReturnType<typeof journey>[number]["gains"];
}) {
  const { openEntry } = useApp();
  if (!gains.length) return null;
  return (
    <p className="journey-gains">
      {gains.map((g, i) => (
        <span key={g.name}>
          {i > 0 && " · "}
          {g.entry ? (
            <button className="text-button" onClick={() => openEntry(g.entry!)}>
              {g.name}
            </button>
          ) : (
            g.name
          )}
        </span>
      ))}
    </p>
  );
}
