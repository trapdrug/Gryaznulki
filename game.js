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
  "Три прохода по грязи, пыли и косметике",
  "Размягчи краску и масло пеной",
  "Ототри траву, грязь и краску в пене",
  "Вспень на волосах, затем смой",
  "Вытри лицо, одежду и обувь",
  "Высуши вымытые волосы",
  "Расчеши чистые сухие волосы",
];
const labels = ["Грязь", "Масло", "Краска", "Пыль", "Трава", "Косметика"];
const tips = [
  "Три прохода • губка или щётка",
  "Жирные следы • пена, затем до пяти проходов душем",
  "Цветные брызги • пена, затем до пяти проходов щёткой",
  "Серый налёт • губка или душ",
  "Зелёные разводы • до пяти проходов щёткой",
  "Размазанный макияж • губка",
];
const profile = economy.profile;
const zones = ["Волосы", "Лицо", "Одежда", "Руки", "Ноги", "Обувь"];
const fx = washEffects($("#room"), model);
let selected = 1,
  page = 0,
  state,
  drag = null,
  st,
  volume = profile.volume,
  winTimer,
  tipTimer,
  stuckTimer,
  run,
  reward = 0;
const main = $("main"),
  reduced = matchMedia("(prefers-reduced-motion: reduce)");
const previews = new Map();
const listen = $("#listen");
// Keep the same player accessible above modal backdrops and phone panels.
function placePlayer() {
  const heading =
    main.dataset.panel &&
    (main.dataset.panel === "gallery"
      ? $("#gallery .panelHead")
      : $("#journal .panelHead"));
  if (modal.open) modal.append(listen);
  else if (heading) heading.insertBefore(listen, heading.lastElementChild);
  else $("#session").append(listen);
}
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
  placePlayer();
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
    "Протри " + spot + " " + place + " губкой три раза.",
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
  $("#guidePrompt").hidden = !visible;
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
      ? selected !== st.next
        ? "Выбери «" + tools[st.next] + "». " + locationHint()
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
function locate(announce = true) {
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
  if (announce) tip(tools[st.next] + " · " + locationHint(), 1900);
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
  $("output").onclick = () => tip("");
  sound.music(profile.music);
  const song = $("#song");
  function showSong(on) {
    song.setAttribute("aria-pressed", String(on));
    song.title = on ? "Выключить песню" : "Включить песню с 0:36";
  }
  song.onclick = async () => {
    const on = song.getAttribute("aria-pressed") !== "true";
    showSong(on);
    try {
      if (on && !profile.music)
        tip("Громкость музыки на нуле. Измени её в настройках.");
      await sound.setSong(on);
    } catch {
      showSong(false);
      tip("Не удалось запустить песню.");
    }
  };
  listen.onclick = async () => {
    if (!(await sound.voice())) tip("Не удалось запустить запись.");
  };
  document.addEventListener("voicechange", (e) => {
    listen.classList.toggle("playing", e.detail);
    if ($("#stopVoice")) $("#stopVoice").hidden = !e.detail;
  });
  modal.onclose = () => {
    if (!modal.open) placePlayer();
  };
  modal.oncancel = (e) => {
    if (st.finished) e.preventDefault();
  };
  function onSettingsBackdrop(e) {
    if (e.target !== modal || !modal.classList.contains("settings")) return false;
    const { left, right, top, bottom } = modal.getBoundingClientRect();
    return e.clientX < left || e.clientX > right ||
      e.clientY < top || e.clientY > bottom;
  }
  let pressedBackdrop = false;
  modal.onpointerdown = (e) => {
    pressedBackdrop = onSettingsBackdrop(e);
  };
  modal.onclick = (e) => {
    if (pressedBackdrop && onSettingsBackdrop(e)) modal.close();
    pressedBackdrop = false;
  };
  $("#options").onclick = settings;
  $("#pause").onclick = pause;
  $("#shop").onclick = () => openShop();
  $("#openGallery").onclick = () => panel("gallery");
  $("#openTasks").onclick = () => panel("tasks");
  $("#openHelp").onclick = help;
  $("#bar").onclick = $("#locate").onclick = () => locate();
  for (const el of document.querySelectorAll(".closePanel"))
    el.onclick = () => panel();
  window.onkeydown = (e) => {
    if ($("#studio")) return;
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
    if (state && !modal.open && !st.finished && !$("#studio")) pause();
  };
  window.onresize = () => {
    stopHelp();
    if (drag) end();
    if ($("#mobileNav").offsetWidth === 0) main.dataset.panel = "";
    placePlayer();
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
  w ??= createWash(id, images[id], profile.order.indexOf(id));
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
  const count = Math.min(8, profile.done.length);
  const passedFinal = profile.done.includes(8);
  const unlocked = count === 8;
  $("#secret").classList.toggle("unlocked", unlocked);
  const cameo = $(".cameo");
  if (unlocked) {
    const img = new Image();
    img.src = preview(8)[passedFinal ? "after" : "before"];
    img.alt = names[8];
    cameo.replaceChildren(img);
  } else if (!cameo.querySelector("canvas")) {
    const shadow = canvas(120, 360);
    const ctx = shadow.getContext("2d");
    ctx.drawImage(images[8], 0, 0, 120, 360);
    ctx.globalCompositeOperation = "source-in";
    ctx.fillStyle = "#130c19";
    ctx.fillRect(0, 0, 120, 360);
    cameo.replaceChildren(shadow);
  }
  $("#secretTitle").textContent = unlocked
    ? "✦ " + names[8] + (passedFinal ? " · 100%" : " · Финал")
    : "🔒 Секретная гостья";
  $("#secretHint").textContent = unlocked
    ? passedFinal
      ? "Коллекция собрана!"
      : "Последняя мойка · +200 монет"
    : "Отмой всех, чтобы увидеть 👙";
  $("#keys").innerHTML =
    "<i class='lit'></i>".repeat(count) + "<i></i>".repeat(8 - count);
  $("#keyCount").textContent = count + "/8";
  for (const row of ["before", "after"]) {
    const el = $("#" + row);
    el.replaceChildren();
    if (
      row === "before" &&
      profile.order
        .slice(p * 4, p * 4 + 4)
        .some((id) => profile.done.includes(id))
    ) {
      const hint = document.createElement("span");
      hint.id = "galleryHint";
      hint.textContent = "Нажми на героиню, чтобы испачкать";
      el.append(hint);
    }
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
        row === "after"
          ? "<small>" +
              names[id] +
              (profile.stars.includes(id) ? " ★" : " ✓") +
              "</small>"
          : "",
        () =>
          passed ? openStudio(id) : tip(nickname(id) + " · Сейчас в мойке"),
        nickname(id) + (row === "before" ? " · До" : " · После"),
      );
      const img = new Image();
      img.src = preview(id)[row];
      img.alt = names[id];
      img.draggable = false;
      b.prepend(img);
      if (passed) b.title = "Пачкать и смывать · " + names[id];
      b.classList.toggle("selected", id === state.id);
    }
  }
}
function loadGuest(restart = false) {
  clearTimeout(winTimer);
  stopHelp();
  tip("");
  main.dataset.panel = "";
  placePlayer();
  reward = 0;
  const id = economy.current();
  const pos = profile.order.indexOf(id);
  if (restart) previews.delete(id);
  state = createWash(
    id,
    images[id],
    restart ? pos : economy.maskLevel(id, pos),
  );
  preview(id, state);
  if (!restart) economy.restore(state);
  else economy.remember(state);
  gallery(Math.min(1, pos >> 2));
  $("#badge").innerHTML = "<b>" + names[id] + "</b>" + (pos + 1) + " / 9";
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
  run = startRun(state, st);
  if (st.finished) victory();
  else if (!reduced.matches)
    model.animate([{ opacity: 0.3 }, { opacity: 1 }], { duration: 320 });
}
function update(play = true) {
  const old = st;
  st = state.status();
  if (play) run.update(st, old);
  if (st.finished && !profile.done.includes(state.id)) {
    reward = economy.finish(state.id);
    syncPurchases();
  }
  state.render(model);
  $("#bar > i").style.width = st.percent + "%";
  $("#bar strong").textContent = "Чистота: " + st.percent + "%";
  Array.from($("#marks").children).forEach((el, i) =>
    el.classList.toggle("lit", st.finished || profile.progress.milestones > i),
  );
  Array.from($("#tasks").children).forEach((b, i) =>
    b.classList.toggle("done", st.checks[i]),
  );
  describeStep();
  if (!play || old?.next !== st.next) locate(false);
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
  placePlayer();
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
  const final = state.id === 8,
    unlock = profile.done.length === 8,
    pair = preview(state.id);
  function advance() {
    modal.close();
    loadGuest();
  }
  popup(
    final
      ? "Вся коллекция чистая!"
      : unlock
        ? "Финальная мойка открыта!"
        : nickname(state.id) + " · 100%",
    '<div class="compare"><img alt="До" src="' +
      pair.before +
      '"><span>→</span><img alt="После" src="' +
      pair.after +
      '"></div>' +
      (reward
        ? '<div class="reward">✦ +' +
          reward +
          " монет" +
          (final ? " · Финальный бонус" : "") +
          "</div>"
        : "") +
      (unlock
        ? '<p class="unveil">🔓 ' + names[8] + " ждёт тебя · 👙</p>"
        : "") +
      "<p>Готово " +
      profile.done.length +
      " из 9 · Баланс " +
      profile.coins +
      "</p><p>★ " +
      profile.stars.length +
      "/9 · Рекорд комбо ×" +
      profile.record +
      "</p>",
    final
      ? [["Начать заново", newQueue]]
      : [[unlock ? "К финалу" : "Дальше", advance]],
    "result",
  );
  if (final) button(modal, "Коллекция", () => openStudio());
  if (unlock || final) {
    if (reward) sound.celebrate();
    fx.confetti(modal);
  }
  if (!final) winTimer = setTimeout(advance, unlock ? 4500 : 2500);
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
  const level = Math.round(profile.music * 100);
  popup(
    "Настройки",
    '<label for="music">Музыка · <span id="level">' +
      level +
      '%</span></label><input id="music" type="range" min="0" max="100" value="' +
      level +
      '"><button id="stopVoice" hidden>Остановить запись</button>',
    [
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
    ],
    "settings",
  );
  if (!$("#music")) return;
  $("#stopVoice").hidden = !listen.classList.contains("playing");
  $("#stopVoice").onclick = sound.stopVoice;
  $("#music").oninput = (e) => {
    profile.music = Number(e.target.value) / 100;
    $("#level").textContent = e.target.value + "%";
    sound.music(profile.music);
    economy.save();
  };
}
function help() {
  popup(
    "Как играть",
    "<p>Веди пальцем или зажатой мышью через пятно и обратно. Губке нужно три прохода. По краске и маслу сначала пройдись пеной. Краску и траву ототри щёткой, масло смой душем. Стойким пятнам нужно до пяти проходов.</p>" +
      "<p>Намыль волосы шампунем, смой пену душем. Вытрись полотенцем, высуши волосы феном и расчеши. Инструменты выбирай касанием или клавишами 1–8. «Показать» подсветит пропуски.</p>" +
      "<p>★ Очисти отмеченную зону первой за 10 монет. Продолжай стирать пятна без пауз дольше 5 секунд. Каждые пять комбо дают монету, с ×10 — две.</p>" +
      "<p>На отметках 25%, 50% и 75% получишь по 5 монет, за мойку 50, за финал 200. В магазине можно купить и применить средство на одну мойку.</p>",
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
  const changed = state.stroke(x, y, selected, profile.active);
  if (changed) {
    fx.stroke(drag.x, drag.y, x, y, selected, run.combo >= 10);
    drag.changed = true;
    stopHelp();
  } else if (profile.guide && !stuckTimer && e.type !== "pointerup") {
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
  if (changed && performance.now() - lastSound > 83) {
    lastSound = performance.now();
    sound(0);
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
  state.beginStroke(x, y);
  model.setPointerCapture(e.pointerId);
  move(e);
};
model.onpointermove = move;
model.onpointerup = (e) => {
  if (drag?.id !== e.pointerId) return;
  move(e);
  end();
};
model.onpointercancel = (e) => {
  if (drag?.id === e.pointerId) end();
};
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
