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
  "Смывает пену, пыль и жидкую грязь",
  "Оттирает грязь, пыль и косметику",
  "Размягчает краску и масло",
  "Чистит траву, грязь и краску в пене",
  "Вспеньте на волосах, затем смойте",
  "Вытрите лицо, одежду и обувь",
  "Высушите вымытые волосы",
  "Расчешите чистые сухие волосы",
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
let selected = 1,
  page = 0,
  state,
  drag = null,
  st,
  volume = true,
  guide = true,
  winTimer,
  tipTimer;
const washes = [],
  dirty = [],
  done = new Set();
function save() {
  try {
    localStorage.setItem(
      "alt-1",
      JSON.stringify({ volume, guide, done: [...done] }),
    );
  } catch {}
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
  selected = i;
  Array.from($("#tools").children).forEach((el, j) => {
    el.classList.toggle("selected", i === j);
    el.setAttribute("aria-pressed", i === j);
  });
  cursor.innerHTML = icon(i);
  $("#hint").textContent = hints[i];
  tip("");
}
function controls() {
  tools.forEach((name, i) =>
    button($("#tools"), icon(i) + name, () => choose(i), hints[i]),
  );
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
  $("#options").onclick = settings;
  $("#pause").onclick = pause;
  window.onkeydown = (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      if (st.finished) return;
      if (modal.open) modal.close();
      else pause();
    }
    if (!modal.open && /^[1-8]$/.test(e.key)) choose(+e.key - 1);
  };
  window.onblur = () => {
    if (state && !modal.open && !st.finished) pause();
  };
  choose(1);
}
function nickname(id) {
  return [1, 3, 6].includes(id) ? "Грязнулька " + names[id] : names[id];
}
function gallery(p) {
  page = p;
  for (const row of ["before", "after"]) {
    let el = $("#" + row);
    el.replaceChildren();
    for (let id = p * 4; id < p * 4 + 4; id++) {
      const w = washes[id];
      const b = button(
        el,
        row === "after"
          ? "<small>" + names[id] + (done.has(id) ? " ✓" : "") + "</small>"
          : "",
        () =>
          tip(
            nickname(id) +
              " • " +
              (state.id === id
                ? "сейчас в мойке"
                : done.has(id)
                  ? "готово"
                  : "№ " + (id + 1) + " в очереди"),
          ),
        nickname(id) + " • " + (row === "before" ? "до" : "после"),
      );
      const cw = Math.ceil((w.image.width / w.image.height) * 1080) + 6;
      const c = canvas(cw, 1100),
        ctx = c.getContext("2d");
      ctx.drawImage(
        row === "before" ? dirty[id] : w.base,
        (460 - cw) / 2,
        0,
        cw,
        1100,
        0,
        0,
        c.width,
        c.height,
      );
      b.prepend(c);
      b.classList.toggle("selected", id === state.id);
    }
  }
}
function faces() {
  const el = $("#faces");
  el.replaceChildren();
  const [x, y, r] = geometry[state.id];
  for (let j = 0; j < 4; j++) {
    const f = document.createElement("figure"),
      c = canvas(220, 220),
      ctx = c.getContext("2d");
    f.append(c);
    el.append(f);
    let size = r * 2.85;
    ctx.drawImage(
      j < 2 ? dirty[state.id] : state.base,
      (x - size / 2) * 2.5,
      (y - size * 0.53) * 2.5,
      size * 2.5,
      size * 2.5,
      0,
      0,
      220,
      220,
    );
    const rand = rng(35);
    if (j === 1)
      for (let k = 0; k < 470; k++) {
        let a = rand() * 220,
          b = rand() * 90 + 95;
        if (Math.abs(a - 110) < 36 && b < 157) continue;
        ctx.beginPath();
        ctx.arc(a, b, rand() * 13, 0, 7);
        ctx.fillStyle = "rgba(240,232,241,.24)";
        ctx.fill();
        ctx.strokeStyle = "#ffffff65";
        ctx.stroke();
      }
    if (j === 2)
      for (let k = 0; k < 44; k++) {
        let a = rand() * 220,
          b = rand() * 180;
        ctx.strokeStyle = "#c2dfeb66";
        ctx.lineWidth = rand() * 4;
        ctx.beginPath();
        ctx.moveTo(a, b);
        ctx.lineTo(a - 3, b + rand() * 85);
        ctx.stroke();
      }
  }
}
function select(id) {
  end();
  clearTimeout(winTimer);
  tip("");
  state = washes[id];
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
    model.animate(
      [
        { opacity: 0, translate: "-4% 0" },
        { opacity: 1, translate: "0 0" },
      ],
      { duration: 380, easing: "ease-out" },
    );
  gallery(id >> 2);
  faces();
  $("#badge").innerHTML =
    "<b>" + nickname(id) + "</b>В очереди " + (id + 1) + " / 8";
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
  update(false);
  if (st.finished) victory();
}
function update(play = true) {
  let old = st;
  st = state.status();
  if (st.finished) {
    for (const a of [state.dirt, state.foam, state.wet, state.tangle])
      a.fill(0);
    done.add(state.id);
    remember(state);
    save();
  }
  state.render(model);
  $("#bar i").style.width = st.percent + "%";
  $("strong").textContent = "Чистота: " + st.percent + "%";
  Array.from($("#tools").children).forEach((el, i) =>
    el.classList.toggle("suggested", guide && !st.finished && i === st.next),
  );
  Array.from($("#tasks").children).forEach((b, i) =>
    b.classList.toggle("done", st.checks[i]),
  );
  let stage = st.finished
    ? 3
    : state.foam.some(Boolean)
      ? 1
      : state.wet.some(Boolean) || st.percent >= 70
        ? 2
        : 0;
  Array.from($("#faces").children).forEach((f, j) =>
    f.classList.toggle("active", j === stage),
  );
  if (play && st.finished) {
    end();
    sound(784, 0.5);
    gallery(page);
    winTimer = setTimeout(victory, 650);
  } else if (play && old.next !== st.next && guide) {
    tip("Дальше • " + tools[st.next]);
    sound(690);
  }
}
function popup(title, body, buttons) {
  end();
  clearTimeout(winTimer);
  cursor.style.display = "none";
  modal.innerHTML = "<h1>" + title + "</h1>" + body;
  for (let [label, action] of buttons)
    button(modal, label, () => {
      modal.close();
      action?.();
    });
  if (!modal.open) modal.showModal();
}
function restart() {
  let id = state.id;
  washes[id] = createWash(id, washes[id].image);
  washes[id].image = images[id];
  remember(washes[id]);
  select(id);
}
function newQueue() {
  done.clear();
  save();
  images.forEach((img, id) => {
    let w = createWash(id, img);
    w.image = img;
    washes[id] = w;
    try {
      localStorage.removeItem("wash2-" + id);
    } catch {}
  });
  select(0);
}
function victory() {
  const i = state.id,
    final = i === 7;
  function advance() {
    modal.close();
    select(i + 1);
  }
  popup(
    final ? "Вся коллекция чистая!" : nickname(i) + " • 100%",
    '<img alt="До" src="' +
      dirty[i].toDataURL() +
      '"><img alt="После" src="' +
      state.base.toDataURL() +
      '"><p>Готово ' +
      done.size +
      " из 8" +
      (final ? "" : " • Следующая — " + names[i + 1]) +
      "</p>",
    final ? [["Начать заново", newQueue]] : [["Дальше", advance]],
  );
  if (!final) winTimer = setTimeout(advance, 2500);
}
function pause() {
  if (st.finished) return victory();

  popup("Пауза", "<p>" + names[state.id] + " • " + st.percent + "%</p>", [
    ["Продолжить"],
    ["Как играть", help],
    [
      "Начать заново",
      () =>
        popup("Начать заново?", "<p>Текущая мойка начнётся с нуля.</p>", [
          ["Отмена"],
          ["Начать заново", restart],
        ]),
    ],
  ]);
}
function settings() {
  if (st.finished) return victory();
  popup("Настройки", "<p>Отмой Альтушку</p>", [
    [
      "Звук • " + (volume ? "вкл" : "выкл"),
      () => {
        volume = !volume;
        save();
        settings();
      },
    ],
    [
      "Подсказки • " + (guide ? "вкл" : "выкл"),
      () => {
        guide = !guide;
        save();
        update(false);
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
    "<p>Водите по пятнам пальцем или зажатой мышью. Губка сотрёт грязь и макияж. На краску и масло нанесите пену. Краску и траву ототрите щёткой.</p><p>Намыльте волосы шампунем. Душ смоет пену и масло. Вытрите одежду, лицо и обувь полотенцем, высушите волосы феном и расчешите.</p><p>Клавиши 1–8 выбирают инструмент. Розовая точка подскажет следующий шаг. Нажмите на процент, чтобы найти пропуски.</p>",
    [["Понятно"]],
  );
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
  const [x, y, s] = coords(e),
    r = $("#room").getBoundingClientRect();
  Object.assign(cursor.style, {
    display: "block",
    left: e.clientX - r.left + "px",
    top: e.clientY - r.top + "px",
    width: state.radius[selected] * 2 * s + "px",
    height: state.radius[selected] * 2 * s + "px",
  });
  if (!drag || drag.id !== e.pointerId || modal.open || st.finished) return;
  let n = Math.max(1, Math.ceil(Math.hypot(x - drag.x, y - drag.y) / 6));
  for (let i = 1; i <= n; i++)
    state.stroke(
      drag.x + ((x - drag.x) * i) / n,
      drag.y + ((y - drag.y) * i) / n,
      selected,
    );
  drag.x = x;
  drag.y = y;
  if (!frame)
    frame = requestAnimationFrame(() => {
      frame = 0;
      update();
    });
  if (performance.now() - lastSound > 83) {
    lastSound = performance.now();
    sound(0);
  }
  if (Math.random() < 0.42) {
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
function remember(w) {
  try {
    const key = "wash2-" + w.id;
    const layers = [w.dirt, w.foam, w.wet, w.tangle];
    let str = "";
    for (const map of layers)
      for (let i = 0; i < N; i += 8192)
        str += String.fromCharCode(...map.subarray(i, i + 8192));
    localStorage.setItem(key, btoa(str));
  } catch {}
}
function restore(w) {
  try {
    const str = atob(localStorage.getItem("wash2-" + w.id) || "");
    if (str.length === N * 4)
      [w.dirt, w.foam, w.wet, w.tangle].forEach((a, j) => {
        for (let i = 0; i < N; i++) a[i] = str.charCodeAt(i + N * j);
      });
  } catch {}
}
function end() {
  if (frame) {
    cancelAnimationFrame(frame);
    frame = 0;
    update();
  }
  if (drag) remember(state);
  if (drag && guide && !st.finished && selected !== st.next)
    tip("Следующий шаг • " + tools[st.next]);
  drag = null;
}
model.onpointerdown = (e) => {
  if (e.button || drag || st.finished) return;
  const [x, y] = coords(e);
  drag = { x, y, id: e.pointerId };
  model.setPointerCapture(e.pointerId);
  move(e);
};
model.onpointermove = move;
model.onlostpointercapture = end;
model.onpointerleave = () => (cursor.style.display = "none");
$("#bar").style.cursor = "help";
$("#bar").title = "Показать пропущенные участки";
$("#bar").onclick = () => {
  if (st.finished) {
    victory();
    return;
  }
  tip("Попробуйте • " + tools[st.next]);
  const ctx = model.getContext("2d");
  ctx.fillStyle = "#ff84c3bb";
  for (let i = 0; i < N; i++) {
    const h = state.z[i] === 0,
      d = state.dirt[i],
      t = state.kind[i],
      f = state.foam[i],
      w = state.wet[i];
    if (
      [
        f || (t === 1 && d),
        !h && d && [0, 3, 5].includes(t),
        d && !f && (t === 1 || t === 2),
        d && (t === 2 || t === 4),
        h && d,
        !h && w,
        h && w,
        state.tangle[i],
      ][st.next]
    )
      ctx.fillRect((i % W) * 2.5, ((i / W) | 0) * 2.5, 3, 3);
  }
  setTimeout(() => state.render(model), 1800);
};
const images = sprites.map((src) => {
  let img = new Image();
  img.src = src;
  return img;
});
Promise.all(images.map((img) => img.decode()))
  .then(() => {
    try {
      const data = JSON.parse(localStorage.getItem("alt-1"));
      if (data) {
        volume = data.volume;
        guide = data.guide;
        data.done.forEach((i) => done.add(i));
      }
    } catch {}
    images.forEach((img, id) => {
      let w = createWash(id, img);
      w.image = img;
      washes.push(w);
      let c = canvas(460, 1100);
      w.render(c);
      dirty.push(c);
      restore(w);
    });
    controls();
    modal.close();
    select(Math.min(7, done.size));
  })
  .catch((err) => {
    modal.innerText = "Ошибка загрузки: " + err.message;
    console.error(err);
  });
