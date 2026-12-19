import { useState, type ReactNode } from "react";
import { Check, Plus } from "lucide-react";
import type { CatalogEntry } from "../domain/types";
import { EntityIcon } from "./entity-icon";
import { BookEntryButton, EntryReadout } from "./entry-readout";
import { searchText } from "./library-data";
import { SearchBox } from "./shared";

export interface EvolutionOption {
  entry: CatalogEntry;
  reason?: string;
  owned?: boolean;
}

export function EvolutionPicker({
  options,
  selected,
  onPick,
  placeholder,
  multiple = false,
  full = false,
  children,
}: {
  options: EvolutionOption[];
  selected: string[];
  onPick: (entry: CatalogEntry) => void;
  placeholder: string;
  multiple?: boolean;
  full?: boolean;
  children?: ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(12);
  const [showUnavailable, setShowUnavailable] = useState(false);
  const [open, setOpen] = useState("");
  const term = searchText(query.trim());
  const matches = options.filter(({ entry }) =>
    searchText(`${entry.name} ${entry.group} ${entry.school ?? ""}`).includes(
      term,
    ),
  );
  const available = matches.filter(({ reason }) => !reason);
  const unavailable = matches.filter(({ reason }) => reason);
  const filtered =
    showUnavailable || term ? [...available, ...unavailable] : available;
  const row = ({ entry, reason, owned }: EvolutionOption, chosen: boolean) => (
    <article
      key={entry.id}
      className={`evolution-option${chosen ? " chosen" : ""}`}
    >
      <div className="evolution-option-line">
        <button
          type="button"
          className="evolution-option-pick"
          aria-pressed={chosen}
          disabled={!chosen && (owned || !!reason || full)}
          aria-label={
            chosen
              ? `Remover ${entry.name}`
              : owned
                ? `${entry.name} — Já adicionado`
                : `Escolher ${entry.name}`
          }
          onClick={() => onPick(entry)}
        >
          <EntityIcon name={entry.name} size={25} />
          <span>
            <strong>{entry.name}</strong>
            <small>
              {reason ||
                (entry.kind === "spell"
                  ? `${entry.circle}º círculo · ${entry.school}`
                  : entry.group)}
            </small>
          </span>
          {chosen || owned ? <Check size={16} /> : <Plus size={16} />}
        </button>
        <button
          type="button"
          className="text-button evolution-option-details"
          aria-label={`Detalhes de ${entry.name}`}
          aria-expanded={open === entry.id}
          onClick={() => setOpen(open === entry.id ? "" : entry.id)}
        >
          Detalhes
        </button>
      </div>
      {open === entry.id && (
        <>
          <EntryReadout entry={entry} />
          <BookEntryButton entry={entry} />
        </>
      )}
    </article>
  );
  const picked = options.filter(({ entry }) => selected.includes(entry.id));
  const candidates = filtered.filter(
    ({ entry }) => !selected.includes(entry.id),
  );
  const showList = multiple || !picked.length;
  return (
    <div className="evolution-picker">
      {picked.length > 0 && (
        <div className="evolution-selected" aria-label="Escolhas deste nível">
          {picked.map((option) => row(option, true))}
          {children}
        </div>
      )}
      {showList && (
        <>
          <SearchBox
            value={query}
            onChange={(value) => {
              setQuery(value);
              setLimit(12);
            }}
            placeholder={placeholder}
          />
          {unavailable.length > 0 && !term && (
            <button
              type="button"
              className="text-button evolution-unavailable"
              aria-expanded={showUnavailable}
              onClick={() => {
                setShowUnavailable(!showUnavailable);
                setLimit(12);
              }}
            >
              {showUnavailable ? "Ocultar" : "Mostrar"} indisponíveis (
              {unavailable.length})
            </button>
          )}
          <div className="evolution-options">
            {candidates.slice(0, limit).map((option) => row(option, false))}
          </div>
          {candidates.length === 0 && (
            <p className="muted">
              {term
                ? "Nenhuma opção encontrada. Tente outro nome."
                : "Nenhuma opção disponível para esta escolha."}
            </p>
          )}
          {candidates.length > limit && (
            <button
              type="button"
              className="button"
              onClick={() => setLimit(limit + 12)}
            >
              Mostrar mais ({candidates.length - limit})
            </button>
          )}
        </>
      )}
    </div>
  );
}
