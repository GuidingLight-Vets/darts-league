/* Flights Club league site */

/* Signup backend. mode: "pending" until the inbox is wired up,
   then "formsubmit" with the endpoint set, or "contact" with a note. */
const SIGNUP = {
  mode: "pending",
  endpoint: "",
  contactNote: ""
};

const $ = (sel) => document.querySelector(sel);

/* ---------- data load ---------- */

async function loadLeague() {
  try {
    const res = await fetch("data/league.json?v=" + Date.now());
    if (!res.ok) throw new Error("HTTP " + res.status);
    return await res.json();
  } catch (err) {
    console.error("Could not load league data:", err);
    return null;
  }
}

/* ---------- renderers ---------- */

function renderIdentity(d) {
  document.querySelectorAll("[data-league-name]").forEach((el) => (el.textContent = d.leagueName));
  document.querySelectorAll("[data-tagline]").forEach((el) => (el.textContent = d.tagline));
  document.querySelectorAll("[data-season]").forEach((el) => (el.textContent = d.season));
}

function renderRoster(d) {
  const count = $("#roster-count");
  const list = $("#roster");
  if (!count || !list) return;

  if (!d.players.length) {
    count.textContent = "No names on the board yet. Be the first.";
    return;
  }
  const n = d.players.length;
  count.textContent = n + (n === 1 ? " neighbor is" : " neighbors are") + " signed up.";
  list.innerHTML = "";
  d.players.forEach((p) => {
    const li = document.createElement("li");
    li.textContent = p;
    list.appendChild(li);
  });
}

function renderTeams(d) {
  const wrap = $("#teams");
  if (!wrap) return;

  if (!d.teams.length) {
    wrap.innerHTML = '<p class="muted">Teams get drawn at launch night: everyone throws 9 darts for seeding, then high seeds are paired with low seeds. Check back after the draw.</p>';
    return;
  }
  const grid = document.createElement("div");
  grid.className = "team-grid";
  d.teams.forEach((t) => {
    const tile = document.createElement("div");
    tile.className = "team-tile";
    const name = document.createElement("strong");
    name.textContent = t.name;
    const members = document.createElement("span");
    members.textContent = t.players.join(" & ");
    tile.appendChild(name);
    tile.appendChild(members);
    grid.appendChild(tile);
  });
  wrap.innerHTML = "";
  wrap.appendChild(grid);
}

function resultFor(d, week, a, b) {
  return d.results.find(
    (r) => r.week === week && ((r.home === a && r.away === b) || (r.home === b && r.away === a))
  );
}

function renderSchedule(d) {
  const wrap = $("#schedule");
  if (!wrap) return;

  if (!d.schedule.length) {
    wrap.innerHTML = '<p class="muted">The schedule drops once teams are drawn. Round robin first, top 4 make the playoffs.</p>';
    return;
  }
  wrap.innerHTML = "";
  d.schedule.forEach((wk) => {
    const block = document.createElement("div");
    block.className = "week-block";
    const h = document.createElement("h3");
    h.textContent = "Week " + wk.week + (wk.date ? " · " + wk.date : "");
    block.appendChild(h);
    wk.matches.forEach(([a, b]) => {
      const line = document.createElement("div");
      line.className = "match-line";
      const names = document.createElement("span");
      names.textContent = a + " vs " + b;
      const score = document.createElement("span");
      score.className = "score";
      const r = resultFor(d, wk.week, a, b);
      if (r) {
        const left = r.home === a ? r.homeLegs : r.awayLegs;
        const right = r.home === a ? r.awayLegs : r.homeLegs;
        score.textContent = left + " : " + right;
      } else {
        score.textContent = "";
      }
      line.appendChild(names);
      line.appendChild(score);
      block.appendChild(line);
    });
    wrap.appendChild(block);
  });
}

function renderStandings(d) {
  const wrap = $("#standings");
  if (!wrap) return;

  if (!d.teams.length || !d.results.length) {
    wrap.innerHTML = "";
    return;
  }

  const rows = {};
  d.teams.forEach((t) => {
    rows[t.name] = { team: t.name, played: 0, wins: 0, losses: 0, legsFor: 0, legsAgainst: 0 };
  });

  d.results.forEach((r) => {
    const home = rows[r.home];
    const away = rows[r.away];
    if (!home || !away) return;
    home.played++; away.played++;
    home.legsFor += r.homeLegs; home.legsAgainst += r.awayLegs;
    away.legsFor += r.awayLegs; away.legsAgainst += r.homeLegs;
    if (r.homeLegs > r.awayLegs) { home.wins++; away.losses++; } else { away.wins++; home.losses++; }
  });

  const table = Object.values(rows).sort(
    (a, b) =>
      b.wins - a.wins ||
      (b.legsFor - b.legsAgainst) - (a.legsFor - a.legsAgainst) ||
      b.legsFor - a.legsFor ||
      a.team.localeCompare(b.team)
  );

  let html =
    '<table class="standings-table"><thead><tr>' +
    "<th>#</th><th>Team</th><th class=\"num\">P</th><th class=\"num\">W</th><th class=\"num\">L</th><th class=\"num\">Legs</th>" +
    "</tr></thead><tbody>";
  table.forEach((row, i) => {
    html +=
      "<tr" + (i === 0 ? ' class="leader"' : "") + ">" +
      "<td>" + (i + 1) + "</td>" +
      "<td>" + row.team + "</td>" +
      '<td class="num">' + row.played + "</td>" +
      '<td class="num">' + row.wins + "</td>" +
      '<td class="num">' + row.losses + "</td>" +
      '<td class="num">' + row.legsFor + ":" + row.legsAgainst + "</td>" +
      "</tr>";
  });
  html += "</tbody></table>";
  wrap.innerHTML = html;
}

function renderChampions(d) {
  const wrap = $("#champions");
  if (!wrap) return;
  if (!d.champions.length) {
    wrap.innerHTML = '<p class="champs">🏆 Hall of Fame: empty. Season 1 crowns the first champions.</p>';
    return;
  }
  wrap.innerHTML =
    '<p class="champs">🏆 ' +
    d.champions.map((c) => c.season + ": " + c.team).join(" · ") +
    "</p>";
}

/* ---------- signup ---------- */

function setMsg(text, cls) {
  const msg = $("#signup-msg");
  msg.textContent = text;
  msg.className = "signup-msg " + (cls || "");
}

function initSignup() {
  const form = $("#signup-form");
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const nameInput = $("#player-name");
    const honey = form.querySelector('[name="_honey"]');
    const name = nameInput.value.trim();

    if (honey && honey.value) return; /* bot */
    if (name.length < 2) {
      setMsg("Give us at least a couple of letters.", "err");
      return;
    }

    if (SIGNUP.mode === "pending") {
      setMsg("Signups are being switched on right now. Check back in a bit, your name is not saved yet.", "warn");
      return;
    }

    if (SIGNUP.mode === "contact") {
      setMsg(SIGNUP.contactNote || "Send your name to the commissioner to get on the list.", "warn");
      return;
    }

    if (SIGNUP.mode === "formsubmit") {
      const btn = form.querySelector("button");
      btn.disabled = true;
      setMsg("Sending...", "");
      try {
        const res = await fetch(SIGNUP.endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            name: name,
            _subject: "Darts league signup: " + name,
            _template: "table"
          })
        });
        if (!res.ok) throw new Error("HTTP " + res.status);
        setMsg("You're in, " + name + ". Watch for launch night details on this page. 🎯", "ok");
        nameInput.value = "";
      } catch (err) {
        console.error(err);
        setMsg("That did not go through. Try again, or tell the commissioner in person.", "err");
      } finally {
        btn.disabled = false;
      }
    }
  });
}

/* ---------- boot ---------- */

(async function () {
  initSignup();
  const d = await loadLeague();
  if (!d) return;
  renderIdentity(d);
  renderRoster(d);
  renderTeams(d);
  renderSchedule(d);
  renderStandings(d);
  renderChampions(d);
})();
