import type { Character } from "../domain/types";
import { calculate } from "../domain/calculate";
import { emptyCharacter, uid } from "../domain/character";

const KEY = "tormenta-creation-draft-v1";
export interface CreationDraft {
  character: Character;
  step: number;
}
// An unfinished character survives closing the wizard or reloading the app.
export function loadCreationDraft(steps: number): CreationDraft | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (!saved?.character || !Array.isArray(saved.character.levels)) return;
    const character: Character = {
      ...emptyCharacter(),
      ...saved.character,
      id: uid(),
    };
    calculate(character);
    return {
      character,
      step: Math.max(0, Math.min(steps - 1, Number(saved.step) || 0)),
    };
  } catch {
    clearCreationDraft();
  }
}
export function saveCreationDraft(draft: CreationDraft) {
  try {
    localStorage.setItem(KEY, JSON.stringify(draft));
  } catch {
    /* The wizard keeps working without a stored copy. */
  }
}
export function clearCreationDraft() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* Nothing stored. */
  }
}
