/** Parental gate prompt requiring exact "I'm a parent!" text to disable kid-friendly clothing censoring. */
import { makeNode, makePillBtn } from "./settingsControls.js";

const REQUIRED_PHRASE = "I'm a parent!";

function bindConfirmFlow(opts: {
  readonly wrap: HTMLDivElement; readonly input: HTMLInputElement; readonly err: HTMLDivElement; readonly onUnlock: () => void;
}): HTMLDivElement {
  const actions = makeNode("div", "ow-settings-actions");
  const cancelBtn = makePillBtn("Cancel", () => opts.wrap.remove());
  const confirmBtn = makePillBtn("Confirm", () => {
    if (opts.input.value.trim() !== REQUIRED_PHRASE) {
      opts.err.textContent = `Please type exact phrase: ${REQUIRED_PHRASE}`;
      opts.err.hidden = false;
      return;
    }
    opts.wrap.remove();
    opts.onUnlock();
  }, "ow-settings-danger");
  confirmBtn.dataset.testid = "parent-censor-confirm";
  opts.input.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") { ev.preventDefault(); confirmBtn.click(); }
    if (ev.key === "Escape") { ev.preventDefault(); opts.wrap.remove(); }
  });
  actions.append(cancelBtn, confirmBtn);
  return actions;
}

export function showParentCensorPrompt(host: HTMLElement, onUnlock: () => void): void {
  const existing = host.querySelector(".ow-censor-gate");
  if (existing) existing.remove();
  const wrap = makeNode("div", "ow-censor-gate");
  const card = makeNode("div", "ow-censor-card");
  const title = makeNode("div", "ow-settings-head"); title.textContent = "Parental Verification";
  const desc = makeNode("p", "ow-censor-desc");
  desc.textContent = `Kid-friendly clothing protection is ON by default. Type "${REQUIRED_PHRASE}" to allow toggling it off:`;
  const input = makeNode("input", "ow-hero-input ow-censor-input");
  input.type = "text"; input.placeholder = REQUIRED_PHRASE; input.dataset.testid = "parent-censor-input";
  const err = makeNode("div", "ow-censor-err"); err.hidden = true;
  card.append(title, desc, input, err, bindConfirmFlow({ wrap, input, err, onUnlock }));
  wrap.append(card);
  host.append(wrap);
  window.setTimeout(() => input.focus(), 10);
}
