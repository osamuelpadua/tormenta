import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Dices,
  Heart,
  Minus,
  Plus,
  Shield,
  Swords,
  Trash2,
  Users,
} from "lucide-react";
import { sign } from "../../data/rules";
import { calculate } from "../../domain/calculate";
import { uid } from "../../domain/character";
import { randomDie } from "../../domain/dice";
import {
  addGroup,
  emptyEncounter,
  nextTurn,
  parseEncounter,
  previousTurn,
  removeCombatant,
  turnOrder,
  updateCombatant,
  type Combatant,
} from "../../domain/initiative";
import type { Character } from "../../domain/types";
import { Field, Modal, NumberField, Pill } from "../shared";

const store = (campaignId: string) => `tormenta-encounter:${campaignId}`;
// The master's turn order: characters of the campaign and any creature.
export function InitiativeTracker({
  campaignId,
  characters,
}: {
  campaignId: string;
  characters: Character[];
}) {
  const [encounter, setEncounter] = useState(() =>
    parseEncounter(localStorage.getItem(store(campaignId))),
  );
  const [adding, setAdding] = useState(false);
  const [ending, setEnding] = useState(false);
  useEffect(() => {
    try {
      localStorage.setItem(store(campaignId), JSON.stringify(encounter));
    } catch {
      /* The order still works while this screen is open. */
    }
  }, [campaignId, encounter]);
  const order = turnOrder(encounter);
  const missing = characters.filter(
    (c) => !encounter.combatants.some((x) => x.characterId === c.id),
  );
  const current = order.find((c) => c.id === encounter.currentId);
  const addParty = () =>
    setEncounter({
      ...encounter,
      combatants: [
        ...encounter.combatants,
        ...missing.map((c) => ({
          id: uid(),
          name: c.name,
          characterId: c.id,
          initiative: c.combat.active
            ? c.combat.initiative
            : 10 + (calculate(c).skills.iniciativa?.total ?? 0),
        })),
      ],
    });
  return (
    <section className="panel initiative-panel" aria-label="Iniciativa">
      <div className="panel-heading">
        <h3>
          <Swords size={17} />
          Iniciativa
        </h3>
        {order.length > 0 && <Pill tone="red">Rodada {encounter.round}</Pill>}
      </div>
      {!order.length && (
        <p className="muted">
          Monte a ordem do combate com o grupo e as criaturas. Só você vê, neste
          aparelho.
        </p>
      )}
      <ol className="initiative-list">
        {order.map((c) => (
          <Row
            key={c.id}
            combatant={c}
            character={characters.find((x) => x.id === c.characterId)}
            acting={c.id === encounter.currentId}
            onChange={(patch) =>
              setEncounter(updateCombatant(encounter, c.id, patch))
            }
            onRemove={() => setEncounter(removeCombatant(encounter, c.id))}
          />
        ))}
      </ol>
      <div className="initiative-actions">
        {order.length > 0 && (
          <>
            <button
              className="button primary"
              onClick={() => setEncounter(nextTurn(encounter))}
            >
              {current ? "Próximo turno" : "Começar"}
              <ArrowRight size={16} />
            </button>
            {current && (
              <button
                className="button"
                aria-label="Voltar um turno"
                title="Voltar um turno"
                onClick={() => setEncounter(previousTurn(encounter))}
              >
                <ArrowLeft size={16} />
              </button>
            )}
          </>
        )}
        <button className="button" onClick={() => setAdding(true)}>
          <Plus size={16} />
          Criatura
        </button>
        {missing.length > 0 && (
          <button className="button" onClick={addParty}>
            <Users size={16} />
            {missing.length === characters.length
              ? "Trazer o grupo"
              : `Trazer quem falta (${missing.length})`}
          </button>
        )}
        {order.length > 0 && (
          <button className="text-button" onClick={() => setEnding(true)}>
            Encerrar combate
          </button>
        )}
      </div>
      {adding && (
        <AddCreature
          onClose={() => setAdding(false)}
          onAdd={(base, quantity) => {
            setEncounter(addGroup(encounter, base, quantity, uid));
            setAdding(false);
          }}
        />
      )}
      {ending && (
        <Modal
          title="Encerrar o combate?"
          onClose={() => setEnding(false)}
          footer={
            <>
              <button className="button" onClick={() => setEnding(false)}>
                Continuar lutando
              </button>
              <button
                className="button primary"
                onClick={() => {
                  setEncounter(emptyEncounter());
                  setEnding(false);
                }}
              >
                Encerrar
              </button>
            </>
          }
        >
          <p>
            A ordem de iniciativa e os PV das criaturas serão apagados. As
            fichas do grupo não mudam.
          </p>
        </Modal>
      )}
    </section>
  );
}

function Row({
  combatant: c,
  character,
  acting,
  onChange,
  onRemove,
}: {
  combatant: Combatant;
  character?: Character;
  acting: boolean;
  onChange: (patch: Partial<Combatant>) => void;
  onRemove: () => void;
}) {
  const [amount, setAmount] = useState("");
  const derived = character && calculate(character);
  const hp = character?.hp ?? c.hp;
  const maxHp = derived?.hp.total ?? c.maxHp;
  const defense = derived?.defense.total ?? c.defense;
  const value = Math.max(0, Math.floor(Number(amount)) || 0);
  const change = (direction: 1 | -1) => {
    if (c.hp === undefined || !value) return;
    const next = c.hp + direction * value;
    onChange({ hp: c.maxHp ? Math.min(c.maxHp, next) : next });
    setAmount("");
  };
  return (
    <li
      aria-current={acting ? "step" : undefined}
      data-down={(hp !== undefined && hp <= 0) || undefined}
    >
      <input
        type="number"
        className="initiative-value"
        aria-label={`Iniciativa de ${c.name}`}
        value={c.initiative}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => onChange({ initiative: Number(e.target.value) })}
      />
      <div className="initiative-name">
        <strong>{c.name}</strong>
        <small>
          {hp !== undefined && (
            <span>
              <Heart size={13} aria-label="PV" /> {hp}
              {maxHp !== undefined && `/${maxHp}`}
            </span>
          )}
          {defense !== undefined && (
            <span>
              <Shield size={13} aria-label="Defesa" /> {defense}
            </span>
          )}
          {c.note && <span>{c.note}</span>}
        </small>
      </div>
      {!c.characterId && c.hp !== undefined && (
        <div className="initiative-hp">
          <button
            className="icon-button"
            aria-label={`Causar dano em ${c.name}`}
            title="Dano"
            disabled={!value}
            onClick={() => change(-1)}
          >
            <Minus size={16} />
          </button>
          <input
            type="number"
            min={0}
            inputMode="numeric"
            aria-label={`Dano ou cura de ${c.name}`}
            placeholder="PV"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && change(-1)}
          />
          <button
            className="icon-button"
            aria-label={`Curar ${c.name}`}
            title="Cura"
            disabled={!value}
            onClick={() => change(1)}
          >
            <Plus size={16} />
          </button>
        </div>
      )}
      <button
        className="icon-button"
        aria-label={`Remover ${c.name} da iniciativa`}
        title="Remover"
        onClick={onRemove}
      >
        <Trash2 size={16} />
      </button>
    </li>
  );
}

function AddCreature({
  onClose,
  onAdd,
}: {
  onClose: () => void;
  onAdd: (base: Omit<Combatant, "id">, quantity: number) => void;
}) {
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [bonus, setBonus] = useState(0);
  const [initiative, setInitiative] = useState("");
  const [hp, setHp] = useState("");
  const [defense, setDefense] = useState("");
  const [note, setNote] = useState("");
  const optional = (text: string) =>
    text.trim() === "" ? undefined : Number(text);
  const valid = name.trim() && initiative.trim() !== "";
  return (
    <Modal
      title="Adicionar criatura"
      subtitle="Iniciativa"
      onClose={onClose}
      footer={
        <>
          <button className="button" onClick={onClose}>
            Cancelar
          </button>
          <button
            className="button primary"
            type="submit"
            form="add-creature"
            disabled={!valid}
          >
            <Plus size={16} />
            Adicionar
          </button>
        </>
      }
    >
      <form
        id="add-creature"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          onAdd(
            {
              name: name.trim(),
              initiative: Number(initiative),
              hp: optional(hp),
              maxHp: optional(hp),
              defense: optional(defense),
              note: note.trim() || undefined,
            },
            quantity,
          );
        }}
      >
        <div className="form-grid">
          <Field label="Nome">
            <input
              data-autofocus
              value={name}
              maxLength={80}
              placeholder="Bandoleiro"
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <NumberField
            label="Quantidade"
            value={quantity}
            onChange={setQuantity}
            min={1}
            max={20}
          />
          <Field label="Iniciativa">
            <input
              type="number"
              value={initiative}
              placeholder="Resultado do teste"
              onChange={(e) => setInitiative(e.target.value)}
            />
          </Field>
          <NumberField label="Bônus" value={bonus} onChange={setBonus} />
        </div>
        <button
          type="button"
          className="button dice-digital"
          onClick={() => setInitiative(String(randomDie(20) + bonus))}
        >
          <Dices size={17} />
          Rolar 1d20{bonus ? sign(bonus) : ""} no app
        </button>
        <div className="form-grid">
          <Field label="Pontos de vida (opcional)">
            <input
              type="number"
              min={0}
              value={hp}
              onChange={(e) => setHp(e.target.value)}
            />
          </Field>
          <Field label="Defesa (opcional)">
            <input
              type="number"
              min={0}
              value={defense}
              onChange={(e) => setDefense(e.target.value)}
            />
          </Field>
        </div>
        <Field label="Observação (opcional)">
          <input
            value={note}
            maxLength={120}
            placeholder="RD 5, imune a fogo…"
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>
      </form>
    </Modal>
  );
}
