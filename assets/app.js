(() => {
  "use strict";

  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const $ = (sel, root = document) => root.querySelector(sel);

  /* tiny element helper (no innerHTML, so data can never inject markup) */
  function h(tag, attrs = {}, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === false || v == null) continue;
      if (k === "class") el.className = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? "" : v);
    }
    for (const kid of kids.flat()) {
      if (kid == null || kid === false) continue;
      el.append(kid.nodeType ? kid : document.createTextNode(kid));
    }
    return el;
  }

  /* dates: "YYYY-MM-DD", "YYYY-MM" or "YYYY" */
  const parts = (d) => { const [y, m, dd] = d.split("-").map(Number); return { y, m: m || null, d: dd || null }; };
  const sortKey = (d) => { const p = parts(d); return `${p.y}-${String(p.m || 1).padStart(2, "0")}-${String(p.d || 1).padStart(2, "0")}`; };
  const time = (d) => Date.parse(sortKey(d) + "T00:00:00Z");
  const fmtFull = (d) => { const p = parts(d); return p.d ? `${p.d} ${MONTHS[p.m - 1]} ${p.y}` : p.m ? `${MONTHS[p.m - 1]} ${p.y}` : String(p.y); };
  const fmtShort = (d) => { const p = parts(d); return p.d ? `${p.d} ${MONTHS[p.m - 1]}` : p.m ? MONTHS[p.m - 1] : String(p.y); };

  let DATA, CERTS, CATS;
  const state = { field: "all", tag: "", q: "", sort: "newest" };
  const catOf = (id) => CATS.get(id) || { id, label: id, color: "#8a98a6" };

  /* ---------- state <-> URL ---------- */
  function readUrl() {
    const p = new URLSearchParams(location.search);
    if (p.get("field") && (p.get("field") === "all" || CATS.has(p.get("field")))) state.field = p.get("field");
    if (p.get("q")) state.q = p.get("q");
    if (p.get("tag")) state.tag = p.get("tag");
    if (["newest", "oldest", "title"].includes(p.get("sort"))) state.sort = p.get("sort");
  }
  function writeUrl() {
    const p = new URLSearchParams();
    if (state.field !== "all") p.set("field", state.field);
    if (state.q) p.set("q", state.q);
    if (state.tag) p.set("tag", state.tag);
    if (state.sort !== "newest") p.set("sort", state.sort);
    const qs = p.toString();
    history.replaceState(null, "", qs ? `?${qs}` : location.pathname);
  }

  /* ---------- hero + header ---------- */
  function renderHero() {
    const pr = DATA.profile || {};
    const name = pr.name || "Certificates";
    $("#name").textContent = name;
    $("#role").textContent = pr.role || "";
    $("#intro").textContent = pr.intro || "";
    document.title = `${name} | Certificates`;
    $("#mark").textContent = name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
    const links = pr.links || {};
    const nav = $("#links");
    const defs = [["github", "GitHub", (v) => v], ["linkedin", "LinkedIn", (v) => v], ["email", "Email", (v) => `mailto:${v}`]];
    for (const [key, label, href] of defs) if (links[key]) nav.append(h("a", { href: href(links[key]) }, label));
    if (links.github) $("#foot-note").append(" ", h("a", { href: links.github }, "Source on GitHub"), ".");
  }

  /* ---------- scope: one trace per field, one pulse per certificate ---------- */
  function renderScope() {
    const used = [...CATS.values()].filter((c) => CERTS.some((x) => x.category === c.id));
    for (const x of CERTS) if (!CATS.has(x.category)) used.push(catOf(x.category));

    const times = CERTS.map((c) => time(c.date));
    const y0 = new Date(Math.min(...times)).getUTCFullYear();
    const y1 = Math.max(new Date(Math.max(...times)).getUTCFullYear(), new Date().getUTCFullYear()) + 1;
    const t0 = Date.UTC(y0, 0, 1), t1 = Date.UTC(y1, 0, 1);
    const pos = (t) => ((t - t0) / (t1 - t0)) * 100;

    const box = $("#channels");
    box.replaceChildren();

    const ticks = h("div", { class: "ticks", "aria-hidden": "true" });
    const axisTrack = h("div", { class: "axis-track", "aria-hidden": "true" });
    const step = Math.ceil((y1 - y0) / 9);
    for (let y = y0; y < y1; y++) {
      const left = `${pos(Date.UTC(y, 0, 1))}%`;
      ticks.append(h("span", { class: "tick", style: `left:${left}` }));
      if ((y - y0) % step === 0) axisTrack.append(h("span", { class: "axis-year", style: `left:${left}` }, String(y)));
    }
    box.append(ticks);

    for (const cat of used) {
      const items = CERTS.filter((c) => c.category === cat.id).sort((a, b) => time(a.date) - time(b.date));
      const clusters = [];
      for (const c of items) {
        const p = pos(time(c.date));
        const last = clusters[clusters.length - 1];
        if (last && p - last.max < 1.3) { last.items.push(c); last.max = p; }
        else clusters.push({ items: [c], min: p, max: p });
      }
      const track = h("div", { class: "ch-track" });
      for (const cl of clusters) {
        const one = cl.items.length === 1;
        const first = cl.items[0], last = cl.items[cl.items.length - 1];
        const tip = one ? `${first.title}, ${fmtFull(first.date)}`
          : `${cl.items.length} certificates, ${fmtFull(first.date) === fmtFull(last.date) ? fmtFull(first.date) : `${fmtFull(first.date)} to ${fmtFull(last.date)}`}`;
        track.append(h("button", {
          class: "pulse" + (cl.min > 60 ? " to-left" : ""),
          type: "button", "data-tip": tip, "aria-label": tip + (one ? ". Open" : `. Show ${cat.label}`),
          style: `left:${cl.min}%;width:calc(${cl.max - cl.min}% + .55rem)`,
          onclick: () => { if (one) openModal(first); else { setField(cat.id); $("#list").scrollIntoView(); } },
        }));
      }
      const label = h("button", {
        class: "ch-label", type: "button", "data-cat": cat.id, "aria-pressed": "false",
        onclick: () => setField(state.field === cat.id ? "all" : cat.id),
      }, h("span", { class: "dot" }), cat.label, h("span", { class: "n" }, String(items.length)));
      box.append(h("div", { class: "channel", "data-cat": cat.id, style: `--cat:${cat.color}` }, label, track));
    }
    box.append(h("div", { class: "axis" }, h("span"), axisTrack));
    box.classList.add("sweep");

    const fields = used.length;
    $("#scope-sub").textContent = `${CERTS.length} certificates across ${fields} ${fields === 1 ? "field" : "fields"}. Select a field to filter the list.`;
  }

  function syncScope() {
    for (const ch of document.querySelectorAll(".channel")) {
      const on = state.field === "all" || ch.dataset.cat === state.field;
      ch.classList.toggle("dim", !on);
      $(".ch-label", ch).setAttribute("aria-pressed", String(state.field === ch.dataset.cat));
    }
  }

  /* ---------- controls ---------- */
  function renderControls() {
    $("#sort").addEventListener("change", (e) => { state.sort = e.target.value; update(); });
    $("#q").addEventListener("input", (e) => { state.q = e.target.value; update(); });
  }

  function setField(f) { state.field = f; state.tag = ""; update(); }

  function renderChips() {
    const groups = $("#groups");
    groups.replaceChildren(h("button", { class: "chip", type: "button", "aria-pressed": String(state.field === "all"), onclick: () => setField("all") },
      "All", h("span", { class: "n" }, String(CERTS.length))));
    const cats = [...CATS.values()];
    for (const c of CERTS) if (!CATS.has(c.category) && !cats.some((x) => x.id === c.category)) cats.push(catOf(c.category));
    for (const cat of cats) {
      const n = CERTS.filter((c) => c.category === cat.id).length;
      if (!n) continue;
      groups.append(h("button", { class: "chip", type: "button", style: `--cat:${cat.color}`, "aria-pressed": String(state.field === cat.id),
        onclick: () => setField(state.field === cat.id ? "all" : cat.id) },
        h("span", { class: "dot" }), cat.label, h("span", { class: "n" }, String(n))));
    }
    // tags available within the current field (shared tags only when viewing everything)
    const counts = new Map();
    for (const c of CERTS) {
      if (state.field !== "all" && c.category !== state.field) continue;
      for (const t of c.tags || []) { const k = t.toLowerCase(); counts.set(k, { t: counts.get(k)?.t || t, n: (counts.get(k)?.n || 0) + 1 }); }
    }
    const min = state.field === "all" ? 2 : 1;
    const list = [...counts.entries()].filter(([k, v]) => v.n >= min || k === state.tag.toLowerCase())
      .sort((a, b) => b[1].n - a[1].n || a[1].t.localeCompare(b[1].t));
    const box = $("#tags");
    box.replaceChildren(...list.map(([k, v]) => h("button", { class: "chip small", type: "button", "aria-pressed": String(k === state.tag.toLowerCase()),
      onclick: () => { state.tag = k === state.tag.toLowerCase() ? "" : v.t; update(); } }, v.t, h("span", { class: "n" }, String(v.n)))));
  }

  /* ---------- list ---------- */
  function filtered() {
    const q = state.q.trim().toLowerCase();
    let list = CERTS.filter((c) => {
      if (state.field !== "all" && c.category !== state.field) return false;
      if (state.tag && !(c.tags || []).some((t) => t.toLowerCase() === state.tag.toLowerCase())) return false;
      if (!q) return true;
      const hay = [c.title, c.issuer, c.description || "", (c.tags || []).join(" "), catOf(c.category).label].join(" ").toLowerCase();
      return hay.includes(q);
    });
    const byDate = (a, b) => sortKey(a.date).localeCompare(sortKey(b.date)) || a.title.localeCompare(b.title);
    if (state.sort === "newest") list.sort((a, b) => byDate(b, a));
    else if (state.sort === "oldest") list.sort(byDate);
    else list.sort((a, b) => a.title.localeCompare(b.title));
    return list;
  }

  function entry(c, grouped) {
    const cat = catOf(c.category);
    const li = h("li", { class: "entry" },
      h("button", { class: "hit", type: "button", "aria-label": `Open ${c.title}`, onclick: () => openModal(c) }),
      h("div", { class: "when" },
        h("time", { datetime: c.date }, grouped ? fmtShort(c.date) : fmtFull(c.date)),
        h("div", { class: "kind", style: `--cat:${cat.color}` }, h("span", { class: "dot" }), cat.label)),
      h("div", { class: "what" },
        h("h3", {}, c.title),
        h("p", { class: "issuer" }, c.issuer),
        h("ul", { class: "tags" }, (c.tags || []).slice(0, 4).map((t) =>
          h("li", {}, h("button", { type: "button", onclick: () => { state.tag = t; update(); } }, t))))),
      h("div", { class: "thumb" }, h("img", { src: c.image, alt: "", loading: "lazy" })));
    return li;
  }

  function renderList() {
    const list = filtered();
    const box = $("#entries");
    box.replaceChildren();
    const active = state.field !== "all" || state.q.trim() || state.tag;
    const clear = () => { state.field = "all"; state.tag = ""; state.q = ""; $("#q").value = ""; update(); };

    const count = $("#count");
    count.replaceChildren(`Showing ${list.length} of ${CERTS.length} certificates`);
    if (active) count.append(" ", h("button", { class: "linkish", type: "button", onclick: clear }, "Clear filters"));

    if (!list.length) {
      box.append(h("p", { class: "empty" }, "Nothing matches that search. ", h("button", { type: "button", onclick: clear }, "Clear filters"), "."));
      return;
    }
    if (state.sort === "title") {
      box.append(h("ul", { class: "entries" }, list.map((c) => entry(c, false))));
      return;
    }
    const groups = new Map();
    for (const c of list) { const y = parts(c.date).y; if (!groups.has(y)) groups.set(y, []); groups.get(y).push(c); }
    for (const [year, items] of groups) {
      box.append(h("section", { class: "year-group", "aria-label": String(year) },
        h("h2", { class: "year" }, String(year)),
        h("ul", { class: "entries" }, items.map((c) => entry(c, true)))));
    }
  }

  /* ---------- modal ---------- */
  function openModal(c) {
    const cat = catOf(c.category);
    $("#m-img").src = c.image;
    $("#m-img").alt = `${c.title} certificate`;
    $("#m-field").replaceChildren(h("span", { class: "dot", style: `--cat:${cat.color}` }), cat.label);
    $("#m-title").textContent = c.title;
    $("#m-issuer").textContent = c.issuer;
    const facts = [["Date", fmtFull(c.date)], ["Duration", c.duration], ["Credential ID", c.credentialId]].filter(([, v]) => v);
    $("#m-facts").replaceChildren(...facts.flatMap(([k, v]) => [h("dt", {}, k), h("dd", {}, v)]));
    $("#m-desc").textContent = c.description || "";
    $("#m-tags").replaceChildren(...(c.tags || []).map((t) => h("li", {}, h("button", { type: "button", onclick: () => {
      $("#modal").close(); state.field = "all"; state.tag = t; update(); $("#list").scrollIntoView();
    } }, t))));
    const dl = $("#m-dl");
    dl.href = c.file || c.image;
    dl.setAttribute("download", "");
    $("#modal").showModal();
  }
  function wireModal() {
    const m = $("#modal");
    $("#m-close").addEventListener("click", () => m.close());
    m.addEventListener("click", (e) => { if (e.target === m) m.close(); });
  }

  /* ---------- run ---------- */
  function update() {
    renderChips();
    $("#sort").value = state.sort;
    syncScope();
    renderList();
    writeUrl();
  }

  async function init() {
    try {
      const res = await fetch("certificates.json", { cache: "no-cache" });
      if (!res.ok) throw new Error(res.status);
      DATA = await res.json();
    } catch (err) {
      $("#entries").append(h("p", { class: "empty" },
        "Could not load certificates.json. If you opened this file directly, serve the folder instead: python -m http.server"));
      return;
    }
    CERTS = DATA.certificates || [];
    CATS = new Map((DATA.categories || []).map((c) => [c.id, c]));
    readUrl();
    renderHero();
    renderControls();
    renderScope();
    wireModal();
    $("#q").value = state.q;
    update();
  }
  init();
})();
