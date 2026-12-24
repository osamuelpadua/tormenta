import { useId, useState } from "react";
import { Minus, Plus, RotateCcw, Trash2 } from "lucide-react";
import { DAMAGE_TYPES, sign } from "../data/rules";
import {
  clearTotal,
  describeEdit,
  findTarget,
  isFixed,
  manualModifier,
  setTotal,
  setTrained,
  targetGroups,
  targetValue,
  type AdjustTarget,
} from "../domain/adjustments";
import { uid } from "../domain/character";
import { calculate } from "../domain/calculate";
import type { Attack, Character, DamageType, Modifier } from "../domain/types";
import {
  AsyncButton,
  Calculation,
  Field,
  Modal,
  NumberField,
  Toggle,
  useApp,
} from "./shared";

type Change = (c: Character) => void;
const round = (n: number) => Math.round(n * 100) / 100;

/** One number of the sheet with − and +, typed directly or restored. */
export function ValueRow({
  character: c,
  target: t,
  onChange,
  large = false,
}: {
  character: Character;
  target: AdjustTarget;
  onChange: Change;
  large?: boolean;
}) {
  const labelId = useId();
  const [typing, setTyping] = useState<string>();
  const total = round(targetValue(c, t.id).total);
  const manual = manualModifier(c, t.id);
  const calculated = round(targetValue(clearTotal(c, t.id), t.id).total);
  const show = (n: number) => (t.signed ? sign(n) : String(n));
  const change = (n: number) =>
    onChange(setTotal(c, t.id, n, isFixed(c, t.id)));
  const step = t.step ?? 1;
  return (
    <div
      className={`value-row${large ? " value-row-large" : ""}`}
      data-adjusted={!!manual || undefined}
    >
      <div className="value-row-name">
        <span id={labelId}>
          {t.name}
          {t.unit && <small> ({t.unit})</small>}
        </span>
        {manual && (
          <small>
            Pelas regras: {show(calculated)}
            {manual.operation === "set" ? " · fixado" : ""}
          </small>
        )}
      </div>
      {manual && (
        <button
          type="button"
          className="icon-button"
          title={`Voltar ${t.name} ao valor calculado`}
          aria-label={`Restaurar ${t.name}`}
          onClick={() => onChange(clearTotal(c, t.id))}
        >
          <RotateCcw size={16} />
        </button>
      )}
      <div className="stepper">
        <button
          type="button"
          aria-label={`Diminuir ${t.name}`}
          onClick={() => change(round(total - step))}
        >
          <Minus size={17} />
        </button>
        <input
          type="number"
          step={step}
          aria-labelledby={labelId}
          data-autofocus={large || undefined}
          value={typing ?? total}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => {
            setTyping(e.target.value);
            if (
              e.target.value !== "" &&
              Number.isFinite(e.target.valueAsNumber)
            )
              change(e.target.valueAsNumber);
          }}
          onBlur={() => setTyping(undefined)}
        />
        <button
          type="button"
          aria-label={`Aumentar ${t.name}`}
          onClick={() => change(round(total + step))}
        >
          <Plus size={17} />
        </button>
      </div>
    </div>
  );
}

/** Opens from any number on the sheet. */
export function ValueModal({
  target: id,
  onClose,
}: {
  target: string;
  onClose: () => void;
}) {
  const { character: c, commit } = useApp();
  const [draft, setDraft] = useState(() => structuredClone(c));
  const [note, setNote] = useState("");
  const target = findTarget(c, id);
  if (!target) return null;
  const fixed = isFixed(draft, id);
  const skill = id.startsWith("skill:") ? id.slice(6) : undefined;
  const resource = id === "hp" || id === "mp" ? id : undefined;
  const changed = JSON.stringify(draft) !== JSON.stringify(c);
  return (
    <Modal
      title={target.name}
      subtitle="Ajustar valor"
      className="value-dialog"
      onClose={onClose}
      footer={
        <>
          <button className="button" onClick={onClose}>
            Cancelar
          </button>
          <AsyncButton
            disabled={!changed}
            action={async () => {
              const what = describeEdit(c, draft);
              await commit({
                type: "edit",
                character: draft,
                reason: note.trim() ? `${what} · ${note.trim()}` : what,
              });
              onClose();
            }}
          >
            Salvar valor
          </AsyncButton>
        </>
      }
    >
      <ValueRow character={draft} target={target} onChange={setDraft} large />
      {resource && (
        <NumberField
          label={resource === "hp" ? "PV atuais" : "PM atuais"}
          value={draft[resource]}
          min={resource === "mp" ? 0 : undefined}
          onChange={(n) => setDraft({ ...draft, [resource]: n })}
        />
      )}
      {skill && (
        <Toggle
          label="Treinada"
          checked={draft.trained.some((t) => t.id === skill)}
          onChange={(yes) => setDraft(setTrained(draft, skill, yes))}
        />
      )}
      <Toggle
        label="Fixar: não mudar com nível, atributos e itens"
        checked={fixed}
        onChange={(yes) =>
          setDraft(setTotal(draft, id, targetValue(draft, id).total, yes))
        }
      />
      <Calculation
        label="De onde vem este valor"
        value={targetValue(draft, id)}
        signed={target.signed}
      />
      <Field label="Anotação (opcional)">
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Ex.: bênção do templo, regra da casa…"
        />
      </Field>
    </Modal>
  );
}

/** Every value of the sheet, side by side. */
export function ValuesEditor({
  character: c,
  onChange,
}: {
  character: Character;
  onChange: Change;
}) {
  const d = calculate(c);
  return (
    <>
      <p className="muted">
        Digite o valor que você quer ver na ficha. Níveis e itens continuam
        contando por cima, e a seta desfaz o seu ajuste.
      </p>
      <div className="form-grid">
        <NumberField
          label={`PV atuais (de ${d.hp.total})`}
          value={c.hp}
          onChange={(hp) => onChange({ ...c, hp })}
        />
        <NumberField
          label={`PM atuais (de ${d.mp.total})`}
          value={c.mp}
          min={0}
          onChange={(mp) => onChange({ ...c, mp })}
        />
      </div>
      {targetGroups(c).map((group) => (
        <section key={group.name} className="value-group">
          <h3>{group.name}</h3>
          <div className="value-list">
            {group.targets.map((t) => (
              <ValueRow
                key={t.id}
                character={c}
                target={t}
                onChange={onChange}
              />
            ))}
          </div>
        </section>
      ))}
    </>
  );
}

export function TargetSelect({
  character: c,
  value,
  onChange,
  label,
}: {
  character: Character;
  value: string;
  onChange: (target: string) => void;
  label: string;
}) {
  const groups = [
    {
      name: "Combate",
      targets: [
        { id: "attack", name: "Todos os ataques" },
        { id: "damage", name: "Dano de todos os ataques" },
        { id: "attack:melee", name: "Ataques corpo a corpo" },
        { id: "attack:ranged", name: "Ataques à distância" },
        { id: "damage:melee", name: "Dano corpo a corpo" },
        { id: "damage:ranged", name: "Dano à distância" },
      ],
    },
    ...targetGroups(c),
    { name: "Geral", targets: [{ id: "skills", name: "Todas as perícias" }] },
  ];
  const known = groups.some((g) => g.targets.some((t) => t.id === value));
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {!known && <option value={value}>Outro ({value})</option>}
      {groups.map((g) => (
        <optgroup key={g.name} label={g.name}>
          {g.targets.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}

/** Named bonuses, shared by the sheet, items and custom powers. */
export function BonusList({
  character: c,
  modifiers,
  onChange,
  create,
  named = false,
}: {
  character: Character;
  modifiers: Modifier[];
  onChange: (modifiers: Modifier[]) => void;
  create: () => Omit<Modifier, "id" | "target" | "value">;
  named?: boolean;
}) {
  const update = (id: string, partial: Partial<Modifier>) =>
    onChange(modifiers.map((m) => (m.id === id ? { ...m, ...partial } : m)));
  return (
    <div className="bonus-list">
      {modifiers.map((m) => (
        <div className="bonus-row" key={m.id} data-named={named || undefined}>
          {named && (
            <input
              aria-label="Nome do bônus"
              value={m.label}
              placeholder="Nome do bônus"
              onChange={(e) => update(m.id, { label: e.target.value })}
            />
          )}
          <TargetSelect
            character={c}
            label="Valor afetado"
            value={m.target}
            onChange={(target) => update(m.id, { target })}
          />
          <input
            aria-label="Bônus ou penalidade"
            type="number"
            value={m.value}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => update(m.id, { value: Number(e.target.value) })}
          />
          <button
            type="button"
            className="icon-button"
            aria-label="Remover bônus"
            onClick={() => onChange(modifiers.filter((x) => x.id !== m.id))}
          >
            <Trash2 size={16} />
          </button>
        </div>
      ))}
      <button
        type="button"
        className="button small"
        onClick={() =>
          onChange([
            ...modifiers,
            { ...create(), id: uid(), target: "defense", value: 1 },
          ])
        }
      >
        <Plus size={15} />
        Adicionar bônus
      </button>
    </div>
  );
}

export function AttackFields({
  attack: a,
  onChange,
}: {
  attack: Attack;
  onChange: (partial: Partial<Attack>) => void;
}) {
  return (
    <div className="form-grid">
      <Field label="Nome">
        <input
          value={a.name}
          onChange={(e) => onChange({ name: e.target.value })}
        />
      </Field>
      <Field label="Perícia de ataque">
        <select
          value={a.skill}
          onChange={(e) => onChange({ skill: e.target.value })}
        >
          <option value="luta">Luta</option>
          <option value="pontaria">Pontaria</option>
        </select>
      </Field>
      <NumberField
        label="Bônus de ataque"
        value={a.attackBonus}
        onChange={(attackBonus) => onChange({ attackBonus })}
      />
      <Field label="Dados de dano">
        <input
          value={a.damage}
          onChange={(e) => onChange({ damage: e.target.value })}
        />
      </Field>
      <NumberField
        label="Bônus de dano"
        value={a.damageBonus}
        onChange={(damageBonus) => onChange({ damageBonus })}
      />
      <Field label="Atributo somado ao dano">
        <select
          value={a.attribute ?? ""}
          onChange={(e) =>
            onChange({
              attribute: (e.target.value || null) as Attack["attribute"],
            })
          }
        >
          <option value="">Nenhum</option>
          <option value="for">Força</option>
          <option value="des">Destreza</option>
          <option value="con">Constituição</option>
          <option value="int">Inteligência</option>
          <option value="sab">Sabedoria</option>
          <option value="car">Carisma</option>
        </select>
      </Field>
      <Field label="Tipo de dano">
        <select
          value={a.damageType}
          onChange={(e) =>
            onChange({ damageType: e.target.value as DamageType })
          }
        >
          {DAMAGE_TYPES.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </Field>
      <NumberField
        label="Margem de ameaça"
        value={a.threat}
        min={1}
        max={20}
        onChange={(threat) => onChange({ threat })}
      />
      <NumberField
        label="Multiplicador do crítico"
        value={a.critical}
        min={1}
        max={10}
        onChange={(critical) => onChange({ critical })}
      />
      <Field label="Alcance">
        <input
          value={a.range}
          onChange={(e) => onChange({ range: e.target.value })}
        />
      </Field>
    </div>
  );
}
