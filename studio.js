function openStudio(id) {
  if ($("#studio") || (st.finished && !modal.open)) return;
  end();
  stopHelp();
  const dialog = document.createElement("dialog");
  dialog.id = "studio";
  dialog.setAttribute("aria-label", "Коллекция");
  document.body.append(dialog);
  dialog.onclose = () => dialog.remove();

  if (id === undefined) {
    dialog.innerHTML = "<h1>Коллекция</h1><div class='guestGrid'></div>";
    for (const guest of profile.done) {
      const tile = button(
        dialog.querySelector(".guestGrid"),
        names[guest],
        () => {
          dialog.remove();
          openStudio(guest);
        },
      );
      const img = new Image();
      img.src = preview(guest).after;
      img.alt = "";
      tile.prepend(img);
    }
    button(dialog, "К итогам", () => dialog.close());
    dialog.showModal();
    return;
  }

  const wash = createWash(id, images[id], profile.order.indexOf(id), true);
  const key = "gallery-mud-v1-" + id;
  dialog.innerHTML =
    '<h1></h1><canvas width="460" height="1100"></canvas><div class="brushes"></div>';
  const title = dialog.querySelector("h1");
  title.textContent = names[id];
  const surface = dialog.querySelector("canvas");
  const hint = document.createElement("div");
  hint.className = "studioHint";
  surface.before(hint);
  const controls = dialog.querySelector(".brushes");
  let erase = false,
    pointer = null,
    last,
    frame = 0;
  function selectTool(rinse) {
    erase = rinse;
    hint.textContent = erase
      ? "Проведи по грязи, чтобы смыть её"
      : "Води пальцем или мышью по героине";
    paint.setAttribute("aria-pressed", String(!erase));
    water.setAttribute("aria-pressed", String(erase));
  }
  const paint = button(controls, "💩 Пачкать", () => selectTool(false));
  const water = button(controls, "🚿 Смывать", () => selectTool(true));
  button(controls, "Очистить всё", () => {
    wash.dirt.fill(0);
    redraw();
    save();
  });
  button(controls, "← Коллекция", () => dialog.close());
  selectTool(false);

  function save() {
    try {
      if (wash.dirt.some(Boolean)) {
        let data = "";
        for (let i = 0; i < N; i += 4096)
          data += String.fromCharCode(...wash.dirt.subarray(i, i + 4096));
        localStorage.setItem(key, btoa(data));
      } else localStorage.removeItem(key);
      title.textContent = names[id];
    } catch {
      title.textContent = "Не удалось сохранить";
    }
  }
  try {
    const data = atob(localStorage.getItem(key) || "");
    if (data.length === N)
      for (let i = 0; i < N; i++) wash.dirt[i] = data.charCodeAt(i);
  } catch {
    title.textContent = "Не удалось загрузить";
  }
  function redraw() {
    frame = 0;
    wash.invalidate();
    wash.render(surface);
  }
  function draw(e) {
    if (pointer !== e.pointerId) return;
    const rect = surface.getBoundingClientRect();
    const x = ((e.clientX - rect.left) * W) / rect.width;
    const y = ((e.clientY - rect.top) * H) / rect.height;
    const dx = x - (last?.x ?? x),
      dy = y - (last?.y ?? y);
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 4));
    const r = erase ? 25 : 16;
    for (let step = 0; step < steps; step++) {
      const cx = step ? x - (dx * step) / steps : x;
      const cy = step ? y - (dy * step) / steps : y;
      for (
        let j = Math.max(0, Math.floor(cy - r));
        j < Math.min(H, cy + r);
        j++
      )
        for (
          let k = Math.max(0, Math.floor(cx - r));
          k < Math.min(W, cx + r);
          k++
        ) {
          const i = j * W + k;
          if (wash.alpha[i * 4 + 3] < 100) continue;
          const d = ((k - cx) ** 2 + (j - cy) ** 2) / (r * r);
          if (d < 1)
            wash.dirt[i] = erase
              ? 0
              : Math.max(
                  wash.dirt[i],
                  Math.min(255, Math.round(500 * (1 - d))),
                );
        }
    }
    last = { x, y };
    if (!frame) frame = requestAnimationFrame(redraw);
  }
  function finish() {
    if (pointer === null) return;
    pointer = null;
    save();
  }
  surface.onpointerdown = (e) => {
    if (pointer !== null || e.button) return;
    surface.setPointerCapture(e.pointerId);
    pointer = e.pointerId;
    last = null;
    draw(e);
  };
  surface.onpointermove = draw;
  surface.onpointerup = (e) => {
    if (pointer !== e.pointerId) return;
    draw(e);
    finish();
  };
  surface.onpointercancel = surface.onlostpointercapture = (e) => {
    if (pointer === e.pointerId) finish();
  };
  window.addEventListener("pagehide", finish);
  dialog.onclose = () => {
    finish();
    window.removeEventListener("pagehide", finish);
    cancelAnimationFrame(frame);
    dialog.remove();
    if (modal.open && st.finished) openStudio();
  };
  dialog.showModal();
  redraw();
}
