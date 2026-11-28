/** Safe DOM creation helpers for Town Editor panels (zero innerHTML). */

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function makeButton(opts: {
  readonly label: string;
  readonly onClick: () => void;
  readonly className?: string;
  readonly active?: boolean;
}): HTMLButtonElement {
  const btn = el("button", opts.className ?? "te-btn", opts.label);
  btn.type = "button";
  if (opts.active !== undefined) btn.dataset.active = String(opts.active);
  btn.addEventListener("click", opts.onClick);
  return btn;
}

export function makeSelect(opts: {
  readonly options: readonly { readonly value: string; readonly label: string }[];
  readonly value: string;
  readonly onChange: (val: string) => void;
  readonly className?: string;
}): HTMLSelectElement {
  const sel = el("select", opts.className ?? "te-select");
  for (const item of opts.options) {
    const o = el("option", undefined, item.label);
    o.value = item.value;
    sel.append(o);
  }
  sel.value = opts.value;
  sel.addEventListener("change", () => opts.onChange(sel.value));
  return sel;
}

export function makeInput(opts: {
  readonly type: "text" | "number" | "color";
  readonly value: string;
  readonly onChange: (val: string) => void;
  readonly step?: string;
  readonly placeholder?: string;
}): HTMLInputElement {
  const inp = el("input", "te-input");
  inp.type = opts.type;
  inp.value = opts.value;
  if (opts.step) inp.step = opts.step;
  if (opts.placeholder) inp.placeholder = opts.placeholder;
  inp.addEventListener("change", () => opts.onChange(inp.value));
  return inp;
}

export function makeCheckbox(opts: {
  readonly label: string;
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
}): HTMLLabelElement {
  const wrap = el("label", "te-check");
  const cb = el("input");
  cb.type = "checkbox";
  cb.checked = opts.checked;
  cb.addEventListener("change", () => opts.onChange(cb.checked));
  wrap.append(cb, el("span", undefined, opts.label));
  return wrap;
}

export function makeField(label: string, control: HTMLElement): HTMLDivElement {
  const row = el("div", "te-field");
  row.append(el("span", "te-field-label", label), control);
  return row;
}
