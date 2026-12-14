// File chooser cancellation is distinct from dismissing the enclosing editor.
let picker,
  protectUntil = 0;
function returned() {
  if (!picker) return;
  picker = null;
  protectUntil = Date.now() + 650;
}
export function guardFiles(dialog) {
  document.addEventListener(
    "click",
    (event) => {
      if (
        event.target.matches('input[type="file"]') &&
        dialog.contains(event.target)
      ) {
        picker = event.target;
        protectUntil = 0;
      }
    },
    true,
  );
  for (const type of ["cancel", "change"])
    document.addEventListener(
      type,
      (event) => {
        if (event.target === picker) returned();
      },
      true,
    );
  window.addEventListener("focus", returned);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) returned();
  });
  document.addEventListener(
    "pointerdown",
    () => {
      picker = null;
      protectUntil = 0;
    },
    true,
  );
}
export function picking() {
  if (picker && !picker.isConnected) picker = null;
  return !!picker || Date.now() < protectUntil;
}
export function releaseFiles() {
  picker = null;
  protectUntil = 0;
}
function button(label, action, cls = "") {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = label;
  b.className = cls;
  b.onclick = action;
  return b;
}
let dismiss;
export function dismissChoices() {
  dismiss?.();
}
export function sheet(title,onDismiss) {
  dismissChoices();
  const panel = document.createElement("dialog");
  panel.className = "nx-sheet";
  panel.setAttribute("aria-label", title);
  const head = document.createElement("div"),
    name = document.createElement("h2");
  head.className = "line";
  name.textContent = title;
  const close = () => {
    if (!panel.isConnected) return;
    dismiss = undefined;
    panel.close();
    panel.remove();
    onDismiss?.();
  };
  dismiss = close;
  const x = button("×", close, "square");
  x.setAttribute("aria-label", "Đóng");
  head.append(name, x);
  panel.append(head);
  document.body.append(panel);
  panel.oncancel = (ev) => {
    ev.preventDefault();
    close();
  };
  panel.addEventListener("click", (ev) => {
    ev.stopPropagation();
    if (ev.target === panel) {
      const r = panel.getBoundingClientRect();
      if (
        ev.clientX < r.left ||
        ev.clientX > r.right ||
        ev.clientY < r.top ||
        ev.clientY > r.bottom
      )
        close();
    }
  });
  return { panel, close, show: () => panel.showModal() };
}
export function ask(text) {
  return new Promise((resolve) => {
    const { panel, close, show } = sheet("Xác nhận",()=>resolve(false));
    const p = document.createElement("p"),
      row = document.createElement("div");
    row.className = "sheet-buttons";
    p.textContent = text;
    row.append(
      button("Hủy", close),
      button(
        "Xác nhận",
        () => {
          resolve(true);
          close();
        },
        "primary",
      ),
    );

    panel.append(p, row);
    show();
  });
}
function choose(input, title, refresh) {
  const { panel, close, show } = sheet(title);
  const save = (v) => {
    input.value = v;
    refresh();
    close();
    for (const type of ["input", "change"])
      input.dispatchEvent(new Event(type, { bubbles: true }));
  };
  if (input.type === "date") {
    let month = new Date(
      (
        input.value ||
        new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" })
      ).slice(0, 7) + "-01T12:00:00",
    );
    const host = document.createElement("div");
    panel.append(host);
    function draw() {
      const bar = document.createElement("div"),
        grid = document.createElement("div");
      bar.className = "line";
      grid.className = "nx-days";
      const m = month.getMonth(),
        y = month.getFullYear();
      const shift = (n) => {
        month.setMonth(m + n);
        draw();
      };
      bar.append(
        button("‹", () => shift(-1), "square"),
        "Tháng " + (m + 1) + " / " + y,
        button("›", () => shift(1), "square"),
      );
      for (const d of ["T2", "T3", "T4", "T5", "T6", "T7", "CN"]) {
        const l = document.createElement("small");
        l.textContent = d;
        grid.append(l);
      }
      for (let i = 0; i < (month.getDay() + 6) % 7; i++)
        grid.append(document.createElement("span"));
      for (let i = 1; i <= new Date(y, m + 1, 0).getDate(); i++) {
        const value = [y, m + 1, i]
          .map((n) => String(n).padStart(2, "0"))
          .join("-");
        grid.append(
          button(i, () => save(value), input.value === value ? "primary" : ""),
        );
      }
      host.replaceChildren(
        bar,
        grid,
        button("Không giới hạn ngày", () => save("")),
      );
    }
    draw();
  } else {
    const list = document.createElement("div");
    list.className = "nx-options";
    for (const option of input.options) {
      const b = button(
        option.text,
        () => save(option.value),
        option.selected ? "selected" : "",
      );
      b.disabled = option.disabled;
      b.setAttribute("aria-pressed", String(option.selected));
      list.append(b);
    }
    panel.append(list);
  }
  show();
  panel.querySelector(".selected")?.scrollIntoView({ block: "nearest" });
}
export function enhance(root) {
  for (const input of root.querySelectorAll(
    "select:not([data-visual]),input[type=date]:not([data-visual])",
  )) {
    const title =
      input.getAttribute("aria-label") ||
      input.closest("label")?.firstChild.textContent.trim() ||
      "Chọn";
    const refresh = () => {
      const text =
        input.type === "date"
          ? input.value.split("-").reverse().join("/")
          : input.selectedOptions[0]?.text;
      control.textContent = text || "Chọn ngày";
      control.setAttribute("aria-label", title + ": " + control.textContent);
      control.disabled = input.disabled;
    };
    const control = button(
      "",
      (ev) => {
        ev.preventDefault();
        choose(input, title, refresh);
      },
      "nx-select",
    );
    control.setAttribute("aria-haspopup", "dialog");
    input.dataset.visual = "1";
    input.hidden = true;
    input.after(control);
    const label=input.closest("label");
    if(label)label.addEventListener("click",ev=>{
      if(ev.target===label){
        ev.preventDefault();
        control.click();
      }
    });
    input.addEventListener("change", refresh);
    refresh();
  }
}
