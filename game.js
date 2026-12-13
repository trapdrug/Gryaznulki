const $ = (s) => document.querySelector(s);
const model = $("#model"),
  modal = $("dialog"),
  cursor = $("#cursor");
const tools = [
  "Душ",
  "Губка",
  "Пена",
  "Щётка",
  "Шампунь",
  "Полотенце",
  "Фен",
  "Расчёска",
];
const hints = [
  "Смой пену, пыль и жидкую грязь",
  "Води губкой по грязи, пыли и косметике",
  "Размягчи краску и масло пеной",
  "Ототри траву, грязь и краску в пене",
  "Вспень на волосах, затем смой",
  "Вытри лицо, одежду и обувь",
  "Высуши вымытые волосы",
  "Расчеши чистые сухие волосы",
];
const labels = ["Грязь", "Масло", "Краска", "Пыль", "Трава", "Косметика"];
const tips = [
  "Засохшие комки • губка или щётка",
  "Жирные следы • пена, затем душ",
  "Цветные брызги • пена, затем щётка",
  "Серый налёт • губка или душ",
  "Зелёные разводы • щётка",
  "Размазанный макияж • губка",
];
const profile = economy.profile;
let selected = 1,
  page = 0,
  state,
  drag = null,
  st,
  volume = profile.volume,
  winTimer,
  tipTimer,
  stuckTimer,
  reward = 0;
const main = $("main"),
  reduced = matchMedia("(prefers-reduced-motion: reduce)");
const previews = new Map();
const images = sprites.map((src) => {
  let img = new Image();
  img.src = src;
  return img;
});
function panel(name = "") {
  end();
  stopHelp();
  if (st.finished) return;
  tip("");
  main.dataset.panel = name;
  if (name)
    $(
      name === "gallery" ? "#gallery .closePanel" : "#journal .closePanel",
    ).focus();
}
function locationHint() {
  const place = [
    "на волосах",
    "на лице",
    "на одежде",
    "на руках",
    "на ногах",
    "на обуви",
  ][st.zone];
  const spot = ["грязь", "масло", "краску", "пыль", "следы травы", "косметику"][
    st.stain
  ];
  return [
    (st.stain === 1 ? "Смой масло и пену " : "Смой пену ") + place + ".",
    "Сотри " + spot + " " + place + ".",
    "Покрой пеной " + spot + " " + place + ".",
    "Ототри " + spot + " " + place + ".",
    "Помассируй волосы с шампунем.",
    "Убери влагу " + place + ".",
    "Просуши волосы от корней до кончиков.",
    "Проведи расчёской по сухим прядям.",
  ][st.next];
}
function describeStep() {
  const visible = profile.guide && !st.finished;
  Array.from($("#tools").children).forEach((el, i) =>
    el.classList.toggle("suggested", visible && i === st.next),
  );
  const title = st.finished
    ? "Мойка завершена"
    : visible
      ? "Шаг " +
        (st.steps.indexOf(st.next) + 1) +
        " из " +
        st.steps.length +
        " · " +
        tools[st.next]
      : tools[selected];
  const text = st.finished
    ? "Готово! Все задачи выполнены."
    : visible
      ? !st.percent && !st.stepProgress && st.next === 1
        ? matchMedia("(pointer: coarse)").matches
          ? "Веди пальцем по пятнам."
          : "Зажми кнопку мыши и веди по пятнам."
        : locationHint()
      : hints[selected];
  if ($("#stepTitle").textContent !== title)
    $("#stepTitle").textContent = title;
  if ($("#stepText").textContent !== text) $("#stepText").textContent = text;
  $("#stepTitle").dataset.percent = visible ? st.stepProgress + "%" : "";
  $("#stepProgress").value = st.finished
    ? 100
    : visible
      ? st.stepProgress
      : st.percent;
  $("#locate").hidden = !visible;
  $("#bar").title = visible ? "Показать пропущенные участки" : "Общая чистота";
}
// Transient overlay shares the sprite rectangle. Never paint hints into a wash layer.
const glow = canvas(W, H);
glow.id = "glow";
glow.setAttribute("aria-hidden", "true");
model.after(glow);
function locate() {
  if (!profile.guide || modal.open || st.finished || main.dataset.panel) return;
  const ctx = glow.getContext("2d");
  const mask = ctx.createImageData(W, H);
  for (let i = 0; i < N; i++)
    if (state.target(i, st)) {
      mask.data.set([255, 196, 217, 225], 4 * i);
    }
  ctx.putImageData(mask, 0, 0);
  for (const animation of glow.getAnimations()) animation.cancel();
  glow.animate(
    reduced.matches
      ? [{ opacity: 0.26 }, { opacity: 0.26 }]
      : [0, 0.38, 0.16, 0.38, 0].map((opacity) => ({ opacity })),
    { duration: 2100 },
  );
  tip(tools[st.next] + " · " + locationHint(), 1900);
}
function stopHelp() {
  clearTimeout(stuckTimer);
  stuckTimer = 0;
  for (const a of glow.getAnimations()) a.cancel();
}
function wrongTool(point) {
  const i = Math.floor(point.y) * W + Math.floor(point.x);
  if (point.x >= 0 && point.x < W && state.alpha[i * 4 + 3] >= 100) {
    const hair = state.z[i] === 0;
    if (hair && state.dirt[i] && selected !== 4)
      return "Для волос нужен шампунь.";
    if (!hair && [4, 6, 7].includes(selected))
      return (
        "Этот инструмент только для волос. " +
        tools[st.next] +
        " · " +
        locationHint()
      );
    if (!hair && state.dirt[i] && [1, 2].includes(state.kind[i])) {
      if (!state.foam[i]) return "Сначала размягчи пятно пеной.";
      return state.kind[i] === 1
        ? "Смой масло душем."
        : "Ототри краску щёткой.";
    }
    if (state.foam[i] && [5, 6, 7].includes(selected))
      return "Сначала смой пену душем.";
    if (hair && state.wet[i] && selected === 7)
      return "Сначала высуши волосы феном.";
  }
  if (selected === st.next) return locationHint();
  if (selected === 7) return "Сначала вымой и высуши волосы.";
  if (selected === 1 && st.next === 4) return "Для волос нужен шампунь.";
  if (selected === 3 && st.next === 2) return "Сначала размягчи пятно пеной.";
  if ((selected === 5 || selected === 6) && state.foam.some(Boolean))
    return "Сначала смой пену душем.";
  if (selected === 5 && st.next === 6) return "Для волос нужен фен.";
  if (selected === 4 && st.next === 0) return "Теперь смой шампунь душем.";
  return tools[st.next] + " · " + locationHint();
}
function bindUI() {
  modal.oncancel = (e) => {
    if (st.finished) e.preventDefault();
  };
  $("#options").onclick = settings;
  $("#pause").onclick = pause;
  $("#shop").onclick = () => openShop();
  $("#openGallery").onclick = () => panel("gallery");
  $("#openTasks").onclick = () => panel("tasks");
  $("#openHelp").onclick = help;
  $("#bar").onclick = $("#locate").onclick = locate;
  for (const el of document.querySelectorAll(".closePanel"))
    el.onclick = () => panel();
  window.onkeydown = (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      if (st.finished) return;
      if (modal.open) modal.close();
      else if (main.dataset.panel) panel();
      else pause();
    }
    if (
      !modal.open &&
      !main.dataset.panel &&
      !st.finished &&
      /^[1-8]$/.test(e.key)
    )
      choose(+e.key - 1);
  };
  window.onblur = () => {
    if (state && !modal.open && !st.finished) pause();
  };
  window.onresize = () => {
    stopHelp();
    if (drag) end();
    if ($("#mobileNav").offsetWidth === 0) main.dataset.panel = "";
  };
  window.addEventListener("pagehide", end);
  choose(1);
}
function nickname(id) {
  return [1, 3, 6].includes(id) ? "Грязнулька " + names[id] : names[id];
}
// Only the current guest needs a full simulation. Thumbnails are cached on reveal.
function preview(id, w) {
  if (previews.has(id)) return previews.get(id);
  w ??= createWash(id, images[id]);
  const dirty = canvas(460, 1100);
  w.render(dirty);
  const result = {};
  const width = Math.min(
    460,
    Math.ceil((images[id].width / images[id].height) * 1080) + 6,
  );
  for (const row of ["before", "after"]) {
    const tile = canvas(Math.round(width / 2), 550);
    tile
      .getContext("2d")
      .drawImage(
        row === "before" ? dirty : w.base,
        (460 - width) / 2,
        0,
        width,
        1100,
        0,
        0,
        tile.width,
        550,
      );
    result[row] = tile.toDataURL("image/webp", 0.94);
  }
  previews.set(id, result);
  return result;
}
function gallery(p) {
  page = p;
  for (const row of ["before", "after"]) {
    const el = $("#" + row);
    el.replaceChildren();
    for (let pos = p * 4; pos < p * 4 + 4; pos++) {
      const id = profile.order[pos],
        passed = profile.done.includes(id);
      if (!passed && !(id === state.id && row === "before")) {
        const tile = document.createElement("button");
        tile.className = "locked";
        tile.disabled = true;
        tile.textContent = "?";
        tile.setAttribute("aria-label", "Пока закрыто");
        el.append(tile);
        continue;
      }
      const b = button(
        el,
        row === "after" ? "<small>" + names[id] + " ✓</small>" : "",
        () => tip(nickname(id) + (passed ? " · Готово" : " · Сейчас в мойке")),
        nickname(id) + (row === "before" ? " · До" : " · После"),
      );
      const img = new Image();
      img.src = preview(id)[row];
      img.alt = names[id];
      img.draggable = false;
      b.prepend(img);
      b.classList.toggle("selected", id === state.id);
    }
  }
}
function loadGuest(restart = false) {
  clearTimeout(winTimer);
  stopHelp();
  tip("");
  main.dataset.panel = "";
  reward = 0;
  const id = economy.current();
  state = createWash(id, images[id]);
  preview(id, state);
  if (!restart) economy.restore(state);
  else economy.remember(state);
  const pos = profile.order.indexOf(id);
  gallery(pos >> 2);
  $("#badge").innerHTML = "<b>" + nickname(id) + "</b>" + (pos + 1) + " / 8";
  $("#tasks").innerHTML = [
    tasks[0],
    tasks[special[id]],
    "Вымыть волосы",
    "Очистить и высушить",
    "Чистота 100%",
  ]
    .map((t) => "<div>" + t + "</div>")
    .join("");
  choose(1);
  syncPurchases();
  update(false);
  if (st.finished) victory();
  else if (!reduced.matches)
    model.animate([{ opacity: 0.3 }, { opacity: 1 }], { duration: 320 });
}
function update(play = true) {
  const old = st;
  st = state.status();
  if (st.finished && !profile.done.includes(state.id)) {
    for (const a of [state.dirt, state.foam, state.wet, state.tangle])
      a.fill(0);
    state.invalidate();
    reward = economy.finish(state.id);
    syncPurchases();
  }
  state.render(model);
  $("#bar i").style.width = st.percent + "%";
  $("strong").textContent = "Чистота: " + st.percent + "%";
  Array.from($("#tasks").children).forEach((b, i) =>
    b.classList.toggle("done", st.checks[i]),
  );
  describeStep();
  if (play && st.finished && !old?.finished) {
    drag = null;
    stopHelp();
    cursor.style.display = "none";
    tip("");
    sound(784, 0.5);
    gallery(page);
    winTimer = setTimeout(victory, 550);
  } else if (play && profile.guide && old?.next !== st.next) sound(690);
}
function popup(title, body, buttons, css = "") {
  end();
  stopHelp();
  if (st.finished && css !== "result") return;
  cursor.style.display = "none";
  main.dataset.panel = "";
  tip("");
  modal.className = css;
  modal.innerHTML = "<h1>" + title + "</h1>" + body;
  for (let [label, action] of buttons)
    button(modal, label, () => {
      modal.close();
      action?.();
    });
  if (!modal.open) modal.showModal();
}
function restart() {
  loadGuest(true);
}
function newQueue() {
  if (economy.resetCycle()) {
    previews.clear();
    loadGuest();
  }
}
function victory() {
  clearTimeout(winTimer);
  const final = profile.done.length === 8,
    pair = preview(state.id);
  function advance() {
    modal.close();
    loadGuest();
  }
  popup(
    final ? "Вся коллекция чистая!" : nickname(state.id) + " · 100%",
    '<div class="compare"><img alt="До" src="' +
      pair.before +
      '"><span>→</span><img alt="После" src="' +
      pair.after +
      '"></div>' +
      (reward
        ? '<div class="reward">✦ +' +
          reward +
          " монет" +
          (final ? " · Бонус за серию +100 включён" : "") +
          "</div>"
        : "") +
      "<p>Готово " +
      profile.done.length +
      " из 8 · Баланс " +
      profile.coins +
      "</p>",
    final ? [["Начать заново", newQueue]] : [["Дальше", advance]],
    "result",
  );
  if (!final) winTimer = setTimeout(advance, 2500);
}
function pause() {
  if (st.finished) return;
  popup("Пауза", "<p>" + nickname(state.id) + " · " + st.percent + "%</p>", [
    ["Продолжить"],
    ["Как играть", help],
    [
      "Начать заново",
      () =>
        popup(
          "Начать заново?",
          "<p>Прогресс этой мойки сбросится. Активные средства останутся.</p>",
          [["Отмена"], ["Начать заново", restart]],
        ),
    ],
  ]);
}
function settings() {
  popup("Настройки", "<p>Отмой Альтушку</p>", [
    [
      "Звук · " + (volume ? "вкл" : "выкл"),
      () => {
        volume = profile.volume = !volume;
        economy.save();
        settings();
      },
    ],
    [
      "Подсказки · " + (profile.guide ? "вкл" : "выкл"),
      () => {
        profile.guide = !profile.guide;
        economy.save();
        describeStep();
        settings();
      },
    ],
    ["Как играть", help],
    ["Вернуться"],
  ]);
}
function help() {
  popup(
    "Как играть",
    "<p>Веди пальцем или зажатой мышью по пятнам. Сотри грязь губкой. На краску и масло нанеси пену. Ототри краску и траву щёткой.</p><p>Намыль волосы шампунем. Душ смоет пену и масло. Вытри одежду и лицо полотенцем. Высуши волосы феном и расчеши.</p><p>Выбирай инструменты касанием или клавишами 1–8. Кнопка «Показать» подсветит нужные места.</p><p>За мойку получишь 50 монет, за серию ещё 100. В магазине можно купить средство и включить его на текущую мойку.</p>",
    [["Понятно"]],
  );
}
function button(parent, html, fn, title) {
  const b = document.createElement("button");
  b.innerHTML = html;
  b.onclick = () => {
    sound(520);
    fn();
  };
  if (title) b.title = title;
  parent.append(b);
  return b;
}
function tip(msg, delay = 2400) {
  clearTimeout(tipTimer);
  const o = $("output");
  o.innerText = msg;
  o.style.display = msg ? "block" : "none";
  if (msg) tipTimer = setTimeout(() => tip(""), delay);
}
function choose(i) {
  stopHelp();
  selected = i;
  Array.from($("#tools").children).forEach((el, j) => {
    el.classList.toggle("selected", i === j);
    el.setAttribute("aria-pressed", i === j);
  });
  cursor.innerHTML = icon(i, profile.tools);
  $("#hint").textContent = hints[i];
  tip("");
  if (st) describeStep();
}
function controls() {
  tools.forEach((name, i) => {
    const b = button(
      $("#tools"),
      icon(i) + name,
      () => {
        if (!drag && selected !== i) choose(i);
      },
      hints[i],
    );
    // A quick tap followed immediately by a stroke can cancel the browser's
    // synthetic click. Pick the tool before the next finger reaches the canvas.
    b.onpointerdown = (e) => {
      if (e.pointerType === "touch" && e.isPrimary && !drag) choose(i);
    };
  });
  labels.forEach((name, i) => {
    const b = button($("#stains"), name, () => tip(tips[i]));
    b.onmouseenter = () => tip(tips[i], 6000);
    b.onmouseleave = () => tip("");
    let c = canvas(150, 110),
      ctx = c.getContext("2d"),
      rand = rng(795 + i);
    b.prepend(c);
    for (let n = 0; n < 450; n++) {
      let a = rand() * 6.28,
        r = rand() ** 2 * 69;
      ctx.fillStyle =
        "rgba(" +
        colors[i]
          .map((v) => Math.max(0, Math.round(v + rand() * 42 - 11)))
          .join(",") +
        "," +
        (0.3 + rand() * 0.65) +
        ")";
      ctx.beginPath();
      ctx.ellipse(
        75 + Math.cos(a) * r,
        55 + Math.sin(a) * r * 0.75,
        rand() * (r > 41 ? 4 : 11),
        rand() * (i === 4 ? 25 : 8),
        i === 4 ? a + 1.57 : a,
        0,
        7,
      );
      ctx.fill();
    }
  });
  $("#prev").onclick = $("#next").onclick = () => gallery(1 - page);
  $("#gallery").onwheel = (e) => gallery(+(e.deltaY > 0));
  let start;
  $("#gallery").ontouchstart = (e) => (start = e.touches[0].pageX);
  $("#gallery").ontouchend = (e) => {
    let dx = start - e.changedTouches[0].pageX;
    if (Math.abs(dx) > 40) gallery(+(dx > 0));
  };
  bindUI();
}
function coords(e) {
  const b = model.getBoundingClientRect(),
    s = Math.min(b.width / W, b.height / H);
  return [
    (e.clientX - b.left - b.width / 2) / s + W / 2,
    (e.clientY - b.top - b.height / 2) / s + H / 2,
    s,
  ];
}
let lastSound = 0,
  frame = 0;
function move(e) {
  if (
    !state ||
    st.finished ||
    modal.open ||
    main.dataset.panel ||
    (drag && drag.id !== e.pointerId)
  )
    return;
  cursor.classList.toggle("touch", e.pointerType === "touch");
  const [x, y, s] = coords(e),
    r = $("#room").getBoundingClientRect();
  Object.assign(cursor.style, {
    display: "block",
    left: e.clientX - r.left + "px",
    top: e.clientY - r.top + "px",
    width:
      Math.max(
        32,
        Math.min(83, state.toolRadius(selected, profile.active) * 2 * s),
      ) + "px",
    height:
      Math.max(
        32,
        Math.min(83, state.toolRadius(selected, profile.active) * 2 * s),
      ) + "px",
  });
  if (!drag || drag.id !== e.pointerId || modal.open || st.finished) return;
  let n = Math.max(1, Math.ceil(Math.hypot(x - drag.x, y - drag.y) / 6));
  let changed = false;
  for (let i = 1; i <= n; i++)
    changed =
      state.stroke(
        drag.x + ((x - drag.x) * i) / n,
        drag.y + ((y - drag.y) * i) / n,
        selected,
        profile.active,
      ) || changed;
  if (changed) {
    drag.changed = true;
    stopHelp();
  } else if (profile.guide && !stuckTimer) {
    stuckTimer = setTimeout(() => {
      stuckTimer = 0;
      locate();
    }, 3000);
  }
  drag.x = x;
  drag.y = y;
  if (changed && !frame)
    frame = requestAnimationFrame(() => {
      frame = 0;
      update();
    });
  if (performance.now() - lastSound > 83) {
    lastSound = performance.now();
    sound(0);
  }
  if (changed && !reduced.matches && Math.random() < 0.42) {
    const dot = document.createElement("i");
    $("#room").append(dot);
    dot.style.cssText =
      "pointer-events:none;position:absolute;border-radius:50%;border:1px solid #fff9;width:1cqh;height:1cqh;left:" +
      cursor.style.left +
      ";top:" +
      cursor.style.top +
      ";background:" +
      [
        "#8fc5e6",
        "#966951",
        "#fff9",
        "#a88153",
        "#efdce8",
        "#b992b5",
        "#eee6",
        "#ffd8ed",
      ][selected];
    dot.animate(
      [
        { transform: "scale(.6)" },
        {
          transform:
            "translate(" +
            (Math.random() * 8 - 4) +
            "cqh," +
            (selected === 0 ? 8 : -6) +
            "cqh) scale(1.3)",
          opacity: 0,
        },
      ],
      450,
    ).onfinish = () => dot.remove();
  }
}
function end() {
  if (frame) {
    cancelAnimationFrame(frame);
    frame = 0;
    update();
  }
  if (!drag) return;
  const last = drag;
  drag = null;
  if (model.hasPointerCapture(last.id)) model.releasePointerCapture(last.id);
  if (last.touch) cursor.style.display = "none";
  if (st.finished) return;
  if (last.changed) economy.remember(state);
  else if (profile.guide) tip(wrongTool(last));
}
model.onpointerdown = (e) => {
  if (
    !state ||
    e.button ||
    drag ||
    st.finished ||
    modal.open ||
    main.dataset.panel
  )
    return;
  const [x, y] = coords(e);
  drag = {
    x,
    y,
    id: e.pointerId,
    touch: e.pointerType === "touch",
    changed: false,
  };
  model.setPointerCapture(e.pointerId);
  move(e);
};
model.onpointermove = move;
model.onlostpointercapture = (e) => {
  if (e.pointerId === drag?.id) end();
};
model.onpointerleave = () => (cursor.style.display = "none");
Promise.all(images.map((img) => img.decode()))
  .then(() => {
    controls();
    modal.close();
    loadGuest();
  })
  .catch((err) => {
    modal.innerText = "Ошибка загрузки: " + err.message;
    if (!modal.open) modal.showModal();
    console.error(err);
  });
