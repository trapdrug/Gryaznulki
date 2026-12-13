const consumables = { soap: 1, foam: 2, shampoo: 4, towel: 5 };
function toolLabel(i) {
  const active = profile.active.some((k) => consumables[k] === i);
  return (
    icon(i, profile.tools) +
    tools[i] +
    (active ? '<span class="boost" aria-label="Усилено">✦</span>' : "")
  );
}
function syncPurchases() {
  $("#coins").textContent = profile.coins;
  $("#shop").setAttribute(
    "aria-label",
    "Магазин · " + profile.coins + " монет",
  );
  $("#room").dataset.theme = profile.room;
  Array.from($("#tools").children).forEach(
    (el, i) => (el.innerHTML = toolLabel(i)),
  );
  cursor.innerHTML = icon(selected, profile.tools);
}
function productArt(item) {
  if (item.id === "soap")
    return `<svg viewBox="0 0 90 76" stroke="#432638" stroke-width="2" stroke-linejoin="round"><g transform="rotate(-20 45 39)"><rect x="7" y="21" width="72" height="48" rx="14" fill="#aa566a"/><rect x="7" y="10" width="72" height="44" rx="14" fill="#ee9fae"/><rect x="15" y="17" width="56" height="30" rx="11" fill="none" stroke="#f8c5c6"/><path d="M43 43Q19 19 43 25Q67 19 43 43Z" fill="#cb4e6a"/><path d="M44 27l-9-5 7 1 1-6 3 6 6-1Z" fill="#6d897c"/></g><g stroke="#f9eced" fill="#e1dbe264"><circle cx="79" cy="12" r="6"/><circle cx="68" cy="6" r="3"/><circle cx="82" cy="26" r="4"/></g></svg>`;
  if (item.type === "room")
    return '<img src="assets/' + item.id + '.webp" alt="">';
  return item.type === "tools" ? icon(6, item.id) : icon(consumables[item.id]);
}
function openShop(tab = "item") {
  if (st.finished) return;
  popup(
    "Магазин",
    '<div class="purse"></div><button id="leaveShop" aria-label="Закрыть магазин">×</button><div class="shopTabs"></div><p class="shopInfo"></p><div id="products"></div><div role="status" id="receipt"></div>',
    [],
    "store",
  );
  if (st.finished) return;
  $("#leaveShop").onclick = () => modal.close();
  const products = $("#products");
  function display(message = "") {
    const scroll = products.scrollTop;
    $("#receipt").textContent = message;
    $(".purse").textContent = "✦ " + profile.coins;
    $(".shopInfo").textContent =
      tab === "item"
        ? "Купи в запас и примени на одну мойку."
        : "Покупка навсегда. Выбранный стиль можно снять.";
    products.replaceChildren();
    function action(box, label, id, fn, disabled = false) {
      const b = button(box, label, () => {
        const result = fn();
        syncPurchases();
        display(result);
      });
      b.disabled = disabled;
      b.dataset.action = id;
    }
    for (const item of economy.catalog) {
      const { id, name, price, type, description } = item;
      if ((type === "item") !== (tab === "item")) continue;
      const row = document.createElement("div");
      row.dataset.sku = id;
      const owned = profile.owned.includes(id),
        used = profile.active.includes(id);
      row.innerHTML =
        '<div class="productArt">' +
        productArt(item) +
        '</div><div class="productText"><b>' +
        name +
        "</b><span>" +
        description +
        "</span>" +
        (type === "item"
          ? "<small>В запасе " +
            profile.stock[id] +
            (used ? " · Активно" : "") +
            "</small>"
          : "") +
        '</div><div class="actions"></div>';
      products.append(row);
      const box = row.lastElementChild;
      if (!owned) {
        const poor = profile.coins < price;
        action(
          box,
          "✦ " + price,
          "buy",
          () => (economy.buy(id) ? "Куплено · " + name : "Недостаточно монет"),
          poor,
        );
        box.lastElementChild.setAttribute(
          "aria-label",
          "Купить " + name + " за " + price + " монет",
        );
        if (poor)
          box.lastElementChild.title =
            "Не хватает " + (price - profile.coins) + " монет";
      }
      if (type === "item") {
        if (profile.stock[id] || used)
          action(
            box,
            used ? "Активно" : "Применить",
            "use",
            () =>
              economy.use(id)
                ? name + " · действует до конца мойки"
                : "Уже активно",
            used,
          );
      } else if (owned) {
        const on = profile[type] === id;
        action(box, on ? "Снять" : "Выбрать", "equip", () => {
          economy.equip(type, on ? "default" : id);
          return on ? "Возвращён исходный стиль" : "Выбрано · " + name;
        });
      }
    }
    products.scrollTop = scroll;
  }
  for (const [key, label] of [
    ["item", "Средства"],
    ["design", "Оформление"],
  ]) {
    const el = button($(".shopTabs"), label, () => {
      tab = key;
      for (const t of $(".shopTabs").children)
        t.setAttribute("aria-pressed", String(t === el));
      display();
      products.scrollTop = 0;
    });
    el.setAttribute("aria-pressed", String(tab === key));
  }
  display();
  $("#leaveShop").focus();
}
