import type { Character } from "./types";

type Coins = Character["coins"];
/** Total in T$ (silver). */
export const worth = (coins: Coins) => coins.to * 10 + coins.ts + coins.tc / 10;
// Gains arrive as silver. Spending uses silver and copper first and only then
// breaks gold, so the purse keeps the coins the player collected.
export function addSilver(coins: Coins, amount: number): Coins {
  let copper = Math.round((coins.ts + amount) * 10) + coins.tc;
  let to = coins.to;
  while (copper < 0 && to > 0) {
    to -= 1;
    copper += 100;
  }
  return { to, ts: Math.floor(copper / 10), tc: copper % 10 };
}
