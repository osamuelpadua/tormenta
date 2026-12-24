import { useState } from "react";
import { BonusList } from "./adjust";
import { EntityIcon } from "./entity-icon";
import { itemSource } from "./book-reference";
import { BookEntryButton } from "./entry-readout";
import { Coins, Minus, Plus } from "lucide-react";
import { CATALOG, DAMAGE_TYPES, newItem, slug } from "../data/rules";
import { calculate, itemBenefits } from "../domain/calculate";
import { ITEM_TEMPLATES, itemFromTemplate } from "../domain/character";
import { addSilver, worth } from "../domain/coins";
import type { DamageType, Item } from "../domain/types";
import {
  AsyncButton,
  ErrorList,
  Field,
  Modal,
  NumberField,
  SearchBox,
  Toggle,
  useApp,
} from "./shared";
const currency = (n: number) =>
  new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(n);
export { Inventory } from "./inventory-game";
export function ItemModal({
  item,
  onClose,
  consume: consumeNow = false,
}: {
  item?: Item;
  onClose: () => void;
  // Opens ready to consume one unit (the inventory Usar action).
  consume?: boolean;
}) {
  const { character: c, commit } = useApp();
  const [draft, setDraft] = useState<Item>(
    item ? structuredClone(item) : newItem(),
  );
  const [stage, setStage] = useState(item ? "edit" : "catalog");
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"owned" | "buy" | "craft">("owned");
  const [skill, setSkill] = useState(
    c.trained.find((t) => t.id.startsWith("oficio-"))?.id ?? "",
  );
  const [dc, setDC] = useState(15);
  const [days, setDays] = useState(7);
  const [cost, setCost] = useState(0);
  const [take10, setTake10] = useState(true);
  const [consume, setConsume] = useState(consumeNow);
  const [restore, setRestore] = useState<"hp" | "mp">("hp");
  const [expression, setExpression] = useState("");
  const set = (partial: Partial<Item>) =>
    setDraft((d) => ({ ...d, ...partial }));
  const buy = (i: Item) => {
    setDraft(i);
    setCost(i.price);
    setStage("edit");
  };
  const save = async () => {
    try {
      if (consume && item) {
        await commit({
          type: "consume",
          itemId: item.id,
          quantity: 1,
          effect: expression ? { kind: restore, expression } : undefined,
        });
      } else if (mode === "craft") {
        await commit({
          type: "craft",
          item: draft,
          cost,
          days,
          skill,
          dc,
          take10,
        });
      } else {
        if (!draft.name.trim()) throw new Error("Informe o nome do item.");
        let coins = c.coins;
        if (mode === "buy") {
          const total = coins.ts + coins.tc / 10 + coins.to * 10;
          const price = draft.price * draft.quantity;
          if (price > total)
            throw new Error("Tibares insuficientes para esta compra.");
          const remainder = Math.round((total - price) * 10);
          coins = { to: 0, ts: Math.floor(remainder / 10), tc: remainder % 10 };
        }
        await commit({
          type: "edit",
          character: {
            ...c,
            coins,
            inventory: item
              ? c.inventory.map((i) => (i.id === item.id ? draft : i))
              : [...c.inventory, draft],
          },
          reason: `${item ? "Item atualizado" : mode === "buy" ? "Compra" : "Item adicionado"}: ${draft.name}`,
        });
      }
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <Modal
      title={
        item
          ? item.name
          : stage === "catalog"
            ? "Equipar a jornada"
            : draft.name
      }
      subtitle="Inventário"
      onClose={onClose}
      wide={stage === "catalog"}
      footer={
        <>
          <button
            className="button"
            onClick={() =>
              !item && stage === "edit" ? setStage("catalog") : onClose()
            }
          >
            {!item && stage === "edit" ? "Voltar ao catálogo" : "Cancelar"}
          </button>
          {stage === "edit" && (
            <AsyncButton action={save}>
              {consume
                ? "Consumir item"
                : mode === "craft"
                  ? "Fabricar"
                  : "Salvar item"}
            </AsyncButton>
          )}
        </>
      }
    >
      <ErrorList errors={error ? [error] : []} />
      {stage === "edit" && itemSource(draft) && (
        <div className="item-source-reference">
          <BookEntryButton entry={itemSource(draft)!} />
        </div>
      )}
      {stage === "catalog" ? (
        <>
          <div className="row between">
            <SearchBox
              value={query}
              onChange={setQuery}
              placeholder="Pesquisar equipamento…"
            />
            <button
              className="button"
              onClick={() => {
                setDraft(newItem());
                setStage("edit");
              }}
            >
              <Plus size={16} />
              Item personalizado
            </button>
          </div>
          <div className="equipment-catalog">
            {ITEM_TEMPLATES.filter((i) =>
              slug(i.name).includes(slug(query)),
            ).map((i) => (
              <button key={i.id} onClick={() => buy(itemFromTemplate(i.id))}>
                <span className="item-icon">
                  <EntityIcon name={i.name} size={30} />
                </span>
                <span>
                  <strong>{i.name}</strong>
                  <small>
                    {i.category} · {itemBenefits(i)}
                  </small>
                </span>
                <b>T$ {currency(i.price)}</b>
                <Plus size={16} />
              </button>
            ))}
          </div>
          <details className="source-details">
            <summary>Itens mágicos e materiais especiais</summary>
            <div className="equipment-catalog">
              {CATALOG.filter(
                (e) =>
                  e.kind === "magicItem" && slug(e.name).includes(slug(query)),
              )
                .slice(0, 50)
                .map((e) => (
                  <button
                    key={e.id}
                    onClick={() =>
                      buy({
                        ...newItem(e.name),
                        entryId: e.id,
                        category: "Item mágico",
                        notes: e.description,
                      })
                    }
                  >
                    <EntityIcon name={e.name} />
                    <span>
                      <strong>{e.name}</strong>
                      <small>
                        p. {e.page} · configurar propriedades da peça
                      </small>
                    </span>
                    <Plus size={15} />
                  </button>
                ))}
            </div>
          </details>
        </>
      ) : (
        <>
          <div className="form-grid">
            <Field label="Nome">
              <input
                value={draft.name}
                onChange={(e) => set({ name: e.target.value })}
              />
            </Field>
            <Field label="Categoria">
              <input
                value={draft.category}
                onChange={(e) => set({ category: e.target.value })}
                list="item-categories"
              />
              <datalist id="item-categories">
                {[
                  "Arma",
                  "Armadura leve",
                  "Armadura pesada",
                  "Escudo",
                  "Munição",
                  "Equipamento de aventura",
                  "Vestuário",
                  "Esotérico",
                  "Alquímico",
                  "Item mágico",
                  "Animal",
                ].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </datalist>
            </Field>
            <NumberField
              label="Quantidade"
              value={draft.quantity}
              onChange={(quantity) => set({ quantity })}
              min={0}
            />
            <NumberField
              label="Espaços por unidade"
              value={draft.spaces}
              onChange={(spaces) => set({ spaces })}
              min={0}
              step={0.5}
            />
            <NumberField
              label="Preço por unidade (T$)"
              value={draft.price}
              onChange={(price) => set({ price })}
              min={0}
              step={0.1}
            />
            <NumberField
              label="Mãos necessárias"
              value={draft.hands}
              onChange={(hands) => set({ hands })}
              min={0}
              max={2}
            />
          </div>
          <Toggle
            label="Concede benefícios quando vestido ou empunhado"
            checked={draft.benefit}
            onChange={(benefit) => set({ benefit })}
          />
          <details
            className="source-details"
            open={!!draft.defense || !!draft.damage}
          >
            <summary>Propriedades de combate</summary>
            <div className="form-grid">
              <NumberField
                label="Bônus na Defesa"
                value={draft.defense}
                onChange={(defense) => set({ defense })}
              />
              <NumberField
                label="Penalidade de armadura"
                value={draft.penalty}
                onChange={(penalty) => set({ penalty })}
                max={0}
              />
              <Field label="Dano básico">
                <input
                  value={draft.damage}
                  onChange={(e) => set({ damage: e.target.value })}
                  placeholder="1d8"
                />
              </Field>
              <Field label="Tipo de dano">
                <select
                  value={draft.damageType}
                  onChange={(e) =>
                    set({ damageType: e.target.value as DamageType })
                  }
                >
                  {DAMAGE_TYPES.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </Field>
              <NumberField
                label="Margem de ameaça"
                value={draft.threat}
                onChange={(threat) => set({ threat })}
                min={1}
                max={20}
              />
              <NumberField
                label="Multiplicador crítico"
                value={draft.critical}
                onChange={(critical) => set({ critical })}
                min={1}
                max={10}
              />
              <Field label="Tipo de ataque">
                <select
                  value={draft.attackType}
                  onChange={(e) =>
                    set({ attackType: e.target.value as Item["attackType"] })
                  }
                >
                  <option value="melee">Corpo a corpo</option>
                  <option value="ranged">Disparo</option>
                  <option value="thrown">Arremesso</option>
                </select>
              </Field>
              <Field label="Proficiência exigida">
                <select
                  value={draft.proficiency}
                  onChange={(e) => set({ proficiency: e.target.value })}
                >
                  <option value="">Nenhuma</option>
                  {[
                    "simples",
                    "marciais",
                    "exoticas",
                    "fogo",
                    "leves",
                    "pesadas",
                    "escudos",
                  ].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </Field>
              <Field label="Alcance">
                <input
                  value={draft.range}
                  onChange={(e) => set({ range: e.target.value })}
                />
              </Field>
            </div>
            <Toggle
              label="Armadura pesada"
              checked={draft.heavy}
              onChange={(heavy) => set({ heavy })}
            />
          </details>
          <details className="source-details">
            <summary>Melhorias, encantos e modificadores</summary>
            <Field label="Melhorias (separadas por vírgula)">
              <input
                value={draft.improvements.join(", ")}
                onChange={(e) =>
                  set({
                    improvements: e.target.value
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
              />
            </Field>
            <Field label="Encantos (separados por vírgula)">
              <input
                value={draft.enchantments.join(", ")}
                onChange={(e) =>
                  set({
                    enchantments: e.target.value
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
              />
            </Field>
            <h4>Bônus que o item concede</h4>
            <BonusList
              character={c}
              modifiers={draft.modifiers}
              onChange={(modifiers) => set({ modifiers })}
              create={() => ({
                label: draft.name,
                source: "item",
                sourceId: draft.id,
              })}
            />
          </details>
          <Field label="Descrição e observações">
            <textarea
              value={draft.notes}
              onChange={(e) => set({ notes: e.target.value })}
              rows={5}
            />
          </Field>
          {!item && (
            <>
              <Field label="Forma de aquisição">
                <select
                  value={mode}
                  onChange={(e) => {
                    setMode(e.target.value as typeof mode);
                    setCost(
                      e.target.value === "craft"
                        ? Math.round((draft.price / 3) * 10) / 10
                        : draft.price,
                    );
                  }}
                >
                  <option value="owned">
                    Já possuo / equipamento inicial / recompensa
                  </option>
                  <option value="buy">Comprar e descontar tibares</option>
                  <option value="craft">Fabricar com Ofício</option>
                </select>
              </Field>
              {mode === "craft" && (
                <div className="form-grid">
                  <Field label="Ofício utilizado">
                    <select
                      value={skill}
                      onChange={(e) => setSkill(e.target.value)}
                    >
                      {c.trained
                        .filter((t) => t.id.startsWith("oficio-"))
                        .map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.id.replace("oficio-", "")}
                          </option>
                        ))}
                    </select>
                  </Field>
                  <NumberField
                    label="Materiais (T$)"
                    value={cost}
                    onChange={setCost}
                    min={0}
                    step={0.1}
                  />
                  <NumberField
                    label="CD da fabricação"
                    value={dc}
                    onChange={setDC}
                  />
                  <NumberField
                    label="Dias de trabalho"
                    value={days}
                    onChange={setDays}
                    min={1}
                  />
                  <Toggle
                    label="Escolher 10 no teste, sem ameaça ou distração"
                    checked={take10}
                    onChange={setTake10}
                  />
                </div>
              )}
            </>
          )}
          {item && (
            <>
              <Toggle
                label="Consumir uma unidade agora (ação padrão)"
                checked={consume}
                onChange={setConsume}
              />
              {consume && (
                <div className="form-grid">
                  <Field label="Recuperação do consumível">
                    <select
                      value={restore}
                      onChange={(e) =>
                        setRestore(e.target.value as typeof restore)
                      }
                    >
                      <option value="hp">PV</option>
                      <option value="mp">PM</option>
                    </select>
                  </Field>
                  <Field label="Expressão da recuperação (opcional)">
                    <input
                      value={expression}
                      onChange={(e) => setExpression(e.target.value)}
                      placeholder="2d4+2"
                    />
                  </Field>
                </div>
              )}
            </>
          )}
        </>
      )}
    </Modal>
  );
}
export function CoinsModal({ onClose }: { onClose: () => void }) {
  const { character: c, commit } = useApp();
  const [coins, setCoins] = useState(c.coins);
  const [amount, setAmount] = useState(0);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  return (
    <Modal
      title="Seus tibares"
      onClose={onClose}
      footer={
        <>
          <button className="button" onClick={onClose}>
            Cancelar
          </button>
          <AsyncButton
            action={async () => {
              try {
                await commit({
                  type: "edit",
                  character: { ...c, coins },
                  reason: `Tibares: T$ ${currency(worth(c.coins))} → T$ ${currency(worth(coins))}${reason.trim() ? ` · ${reason.trim()}` : ""}`,
                });
                onClose();
              } catch (e) {
                setError((e as Error).message);
              }
            }}
          >
            Salvar moedas
          </AsyncButton>
        </>
      }
    >
      <ErrorList errors={error ? [error] : []} />
      <div className="coin-quick">
        <NumberField
          label="Ganhar ou gastar (T$)"
          value={amount}
          min={0}
          step={0.1}
          autoFocus
          onChange={setAmount}
        />
        <button
          type="button"
          className="button"
          disabled={!(amount > 0)}
          onClick={() => setCoins(addSilver(coins, amount))}
        >
          <Plus size={16} />
          Ganhar
        </button>
        <button
          type="button"
          className="button"
          disabled={!(amount > 0) || amount > worth(coins)}
          onClick={() => setCoins(addSilver(coins, -amount))}
        >
          <Minus size={16} />
          Gastar
        </button>
      </div>
      <div className="form-grid">
        {(["to", "ts", "tc"] as const).map((k) => (
          <NumberField
            key={k}
            label={
              {
                to: "Tibar de ouro (TO)",
                ts: "Tibar de prata (T$)",
                tc: "Tibar de cobre (TC)",
              }[k]
            }
            value={coins[k]}
            onChange={(n) => setCoins({ ...coins, [k]: n })}
            min={0}
          />
        ))}
      </div>
      <p className="notice">
        1 TO = 10 T$ · 1 T$ = 10 TC. Total: T$ {currency(worth(coins))}.
      </p>
      <Field label="Anotação (opcional)">
        <input
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Recompensa, venda, pagamento…"
        />
      </Field>
    </Modal>
  );
}
