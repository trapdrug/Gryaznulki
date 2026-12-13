// All effects are transient and stay off the saved wash canvas.
function washEffects(room, model) {
  const layer = canvas(460, 1100);
  layer.id = "spray";
  layer.setAttribute("aria-hidden", "true");
  model.after(layer);
  const ctx = layer.getContext("2d");
  ctx.scale(layer.width / W, layer.height / H);
  let frame = 0,
    particles = [],
    lastSpray = 0;

  function draw(now) {
    ctx.clearRect(0, 0, W, H);
    particles = particles.filter((p) => {
      const t = (now - p.start) / p.duration;
      if (t >= 1) return false;
      if (t < 0) return true;
      ctx.save();
      ctx.translate(
        p.x + p.dx * t,
        p.y + p.dy * t + (p.type === "drop" ? 36 * t * t : 0),
      );
      ctx.globalAlpha = Math.min(1, (1 - t) * 2);
      ctx.beginPath();
      const r = p.r;
      if (p.type === "star") {
        ctx.rotate(t * 0.9);
        ctx.scale(Math.sin(Math.PI * t), Math.sin(Math.PI * t));
        ctx.moveTo(0, -r);
        for (let i = 0; i < 4; i++) {
          ctx.quadraticCurveTo(0, 0, r, 0);
          ctx.rotate(Math.PI / 2);
        }
        ctx.fillStyle = p.gold ? "#ffdf80" : "#fff";
        ctx.shadowColor = p.gold ? "#ffaf44" : "#bdfaff";
        ctx.shadowBlur = 7;
        ctx.fill();
      } else if (p.type === "bubble") {
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fillStyle = "#b9edff42";
        ctx.fill();
        ctx.strokeStyle = "#ffeaffcf";
        ctx.lineWidth = 0.55;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-r * 0.25, -r * 0.25, r * 0.43, 3.4, 4.7);
        ctx.strokeStyle = "white";
        ctx.lineWidth = 0.9;
        ctx.stroke();
      } else {
        ctx.rotate(-p.dx / 18);
        ctx.ellipse(0, 0, r, r * 1.65, 0, 0, Math.PI * 2);
        ctx.fillStyle = "#b5edffdc";
        ctx.fill();
      }
      ctx.restore();
      return true;
    });
    frame = particles.length ? requestAnimationFrame(draw) : 0;
  }
  function emit(type, x, y, gold = false, delay = 0) {
    if (reduced.matches || particles.length >= 110) return;
    const drop = type === "drop",
      star = type === "star";
    particles.push({
      x,
      y,
      gold,
      type,
      start: performance.now() + delay,
      duration: drop ? 400 : 620 + Math.random() * 310,
      dx: (Math.random() - 0.5) * (drop ? 52 : 18),
      dy: star ? -9 : -14 - Math.random() * 18,
      r: (0.55 + Math.random() * 0.65) * (drop ? 1.45 : star ? 6 : 4),
    });
    frame ||= requestAnimationFrame(draw);
  }
  function stroke(x0, y0, x, y, tool, gold) {
    const now = performance.now();
    if (now - lastSpray < 43 || reduced.matches) return;
    lastSpray = now;
    const steps = Math.min(6, Math.ceil(Math.hypot(x - x0, y - y0) / 20));
    for (let j = 1; j <= steps; j++) {
      const a = x0 + ((x - x0) * j) / steps,
        b = y0 + ((y - y0) * j) / steps;
      if (tool <= 4) {
        emit("drop", a, b);
        emit(tool === 0 ? "drop" : "bubble", a, b);
      }
      if (tool >= 5 || gold || Math.random() < 0.35) emit("star", a, b, gold);
    }
  }
  function shine(w, zone, gold) {
    // Reservoir sample keeps glints on the actual silhouette even for split zones.
    const spots = [];
    let n = 0;
    for (let i = 0; i < N; i++) {
      if (w.z[i] !== zone || w.alpha[4 * i + 3] < 100) continue;
      const slot = n < 16 ? n : Math.floor(Math.random() * (n + 1));
      if (slot < 16) spots[slot] = i;
      n++;
    }
    spots.forEach((i, j) =>
      emit("star", i % W, Math.floor(i / W), gold, j * 24),
    );
  }
  function notice(msg) {
    const box = $("#notices");
    if (box.children.length >= 3) box.firstChild.remove();
    const el = document.createElement("div");
    el.textContent = msg;
    el.onclick = () => el.remove();
    box.append(el);
    setTimeout(() => el.remove(), 1900);
  }
  function confetti(dialog) {
    if (reduced.matches) return;
    const box = document.createElement("div");
    box.className = "confetti";
    box.setAttribute("aria-hidden", "true");
    dialog.append(box);
    for (let j = 0; j < 68; j++) {
      const flake = document.createElement("i");
      flake.style.left = Math.random() * 100 + "%";
      flake.style.background = ["#fff4bf", "#ed86be", "#7aebeb", "#c49dff"][
        j % 4
      ];
      box.append(flake);
      flake.animate(
        [
          { transform: "translateY(-12px)" },
          {
            transform:
              "translate(" +
              (Math.random() * 180 - 90) +
              "px," +
              (dialog.offsetHeight + 20) +
              "px) rotate(680deg)",
            opacity: 0.2,
          },
        ],
        {
          duration: 1250 + Math.random() * 1450,
          delay: Math.random() * 850,
          fill: "both",
        },
      );
    }
    setTimeout(() => box.remove(), 3600);
  }
  return { stroke, shine, notice, confetti };
}

function startRun(w, status) {
  const goal = [5, 1, 3, 4, 0, 2][(w.id + profile.cycle) % 6];
  const challenge = $("#challenge");
  const streak = $("#streak");
  let dismissed = false;
  streak.onclick = () => {
    dismissed = true;
    streak.hidden = true;
  };
  challenge.onclick = () => {
    challenge.hidden = true;
  };
  streak.hidden = true;
  $("#notices").replaceChildren();
  challenge.hidden =
    status.finished || status.zones.some(Boolean) || profile.progress.star;
  challenge.innerHTML =
    "★ Бонус +10<b>Сначала " + zones[goal].toLowerCase() + "</b>";
  let remainder = 0,
    last = 0,
    expiry;
  w.comboCoins ??= 0;
  const run = {
    combo: 0,
    update(s, old) {
      const now = performance.now();
      const cells = s.cleaned - old.cleaned;
      if (cells > 0) {
        if (now - last > 5000) {
          run.combo = remainder = 0;
          dismissed = false;
        }
        last = now;
        remainder += cells;
        while (remainder >= 440) {
          remainder -= 440;
          run.combo++;
          if (run.combo % 5 === 0) w.comboCoins += run.combo >= 10 ? 2 : 1;
        }
        if (run.combo > 0) {
          streak.hidden = dismissed;
          streak.classList.toggle("hot", run.combo >= 10);
          streak.innerHTML =
            "Комбо<b>×" +
            run.combo +
            "</b>" +
            (run.combo >= 10 ? "Монеты ×2" : "") +
            "<i></i>";
          clearTimeout(expiry);
          expiry = setTimeout(() => {
            run.combo = 0;
            dismissed = false;
            if (state === w) streak.hidden = true;
          }, 5000);
        }
      }
      const star = !old.zones.some(Boolean) && s.zones[goal];
      s.zones.forEach((done, i) => {
        if (!done || old.zones[i]) return;
        challenge.hidden = true;
        sound.zone(run.combo);
        fx.shine(w, i, star && i === goal);
        fx.notice(zones[i] + " ✓" + (star && i === goal ? " ★" : ""));
      });
      const checkpoint = profile.progress.milestones;
      const bonus = economy.award(
        w.id,
        s.percent,
        run.combo,
        w.comboCoins,
        star,
      );
      if (bonus) {
        $("#coins").textContent = profile.coins;
        $("#shop").setAttribute(
          "aria-label",
          "Магазин · " + profile.coins + " монет",
        );
        const reached = profile.progress.milestones;
        const prefix =
          reached > checkpoint
            ? reached * 25 + "% · "
            : star
              ? "★ "
              : "Комбо ×" + run.combo + " · ";
        fx.notice(prefix + "+" + bonus + " ✦");
        if (reached > checkpoint) sound(988, 0.19);
      }
    },
  };
  return run;
}
