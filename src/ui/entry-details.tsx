import { useMemo } from "react";
import { Plus } from "lucide-react";
import { learn } from "../domain/creation";
import { powerChoiceIssue } from "../domain/evolution";
import { choiceSummary } from "../domain/repertoire";
import { AcquisitionEditor } from "./powers";
import { CLASS_MAP } from "../data/rules";
import type { CatalogEntry } from "../domain/types";
import { EntityIcon } from "./entity-icon";
import { Modal, Pill, useApp } from "./shared";
import { BookEntryButton, EntryReadout } from "./entry-readout";
import { KIND_LABELS, libraryContext } from "./library-data";

export function EntryDetails({
  entry: e,
  onClose: close,
  onAcquire,
}: {
  entry: CatalogEntry;
  onClose: () => void;
  onAcquire?: (entry: CatalogEntry) => void;
}) {
  const { character: c, commit } = useApp();
  const relation = useMemo(() => libraryContext(c)(e), [c, e]);
  const source =
    relation.sources[0] ??
    (e.kind === "raceAbility"
      ? "Raça"
      : e.kind === "originPower"
        ? "Origem"
        : c.levels.at(-1)!.classId);
  const background = (promise: Promise<unknown>) => {
    void promise.catch(() => {});
  };

  const acs = c.acquisitions.filter((a) => a.entryId === e.id);
  return (
    <Modal
      title={e.name}
      titleIcon={<EntityIcon name={e.name} size={34} />}
      subtitle={e.group || KIND_LABELS[e.kind] || e.kind}
      onClose={close}
      footer={
        <>
          <BookEntryButton entry={e} />
          <button className="button" onClick={close}>
            Fechar
          </button>
        </>
      }
    >
      <div className="entry-relation">
        <Pill
          tone={
            relation.status === "owned"
              ? "green"
              : relation.status === "blocked"
                ? "red"
                : "neutral"
          }
        >
          {relation.label}
        </Pill>
        {relation.reasons.map((reason) => (
          <p key={reason}>{reason}</p>
        ))}
      </div>
      <EntryReadout entry={e} />
      {relation.status !== "owned" && e.kind !== "classChoice" && onAcquire && (
        <div className="row entry-acquire">
          <button
            className="button primary"
            onClick={() => {
              const learned = learn(c, e.id, source);
              // Powers with an inner choice go through the picker.
              if (powerChoiceIssue(e, learned.acquisitions.at(-1)!))
                return onAcquire(e);
              background(
                commit({
                  type: "edit",
                  character: learned,
                  reason: `+ ${e.name}`,
                }),
              );
            }}
          >
            <Plus size={16} />
            Adicionar à ficha
          </button>
          <button className="text-button" onClick={() => onAcquire(e)}>
            Escolher origem e detalhes
          </button>
        </div>
      )}
      {acs.map((a) => (
        <section className="acquisition-detail" key={a.id}>
          <h3>
            Aprendido no nível {a.level} ·{" "}
            {CLASS_MAP.get(a.source)?.name ?? a.source}
          </h3>
          {choiceSummary(a) && <p>{choiceSummary(a)}</p>}
          {a.choices.acquisitionReason && (
            <p className="muted">{a.choices.acquisitionReason}</p>
          )}
          {e.kind === "spell" &&
            a.source === "arcanista" &&
            c.choices.path === "Mago" && (
              <button
                className="button small"
                onClick={() =>
                  background(
                    commit({
                      type: "edit",
                      character: {
                        ...c,
                        acquisitions: c.acquisitions.map((x) =>
                          x.id === a.id ? { ...x, prepared: !x.prepared } : x,
                        ),
                      },
                      reason: `Memorização: ${e.name}`,
                    }),
                  )
                }
              >
                {a.prepared ? "Retirar da memorização" : "Memorizar"}
              </button>
            )}
          {a.mode === "device" && a.broken && (
            <button
              className="button"
              onClick={() =>
                background(
                  commit({ type: "repairDevice", acquisitionId: a.id }),
                )
              }
            >
              Reparar engenhoca (1 hora)
            </button>
          )}
          <AcquisitionEditor
            acquisition={a}
            onRemoved={() => {
              if (acs.length === 1) close();
            }}
          />
        </section>
      ))}
    </Modal>
  );
}
