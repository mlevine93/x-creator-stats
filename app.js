/* X Creator Stats League - Client Application */
(function () {
  "use strict";

  const DATA = window.X_STATS_DATA;
  if (!DATA) {
    document.body.innerHTML = "<div style='padding:24px;font-weight:700;'>Tracker data failed to load.</div>";
    return;
  }

  const METRICS = [
    { key: "replies", label: "Replies Received", short: "REPLIES", type: "int", topKey: "replies" },
    { key: "bookmarks", label: "Bookmarks", short: "BOOKMARKS", type: "int", topKey: "bookmarks" },
    { key: "likes", label: "Likes", short: "LIKES", type: "int", topKey: "likes" },
    { key: "views", label: "Views", short: "VIEWS", type: "int", topKey: "views" },
    { key: "reposts", label: "Reposts", short: "REPOSTS", type: "int", topKey: "reposts" },
    { key: "quotes", label: "Quotes Received", short: "QUOTES", type: "int", topKey: "quotes" },
    { key: "posts", label: "Posts Published", short: "POSTS", type: "int", topKey: "replies" },
    { key: "bookmarksPerLike", label: "Bookmarks / Like (50+ likes)", short: "BMK / LIKE", type: "ratio", topKey: "bookmarks" },
    { key: "repliesPerLike", label: "Replies / Like (50+ likes)", short: "REP / LIKE", type: "ratio", topKey: "replies" },
    { key: "repliesPer1kViews", label: "Replies / 1K Views (1K+ views)", short: "REP / 1K", type: "rate", topKey: "replies" }
  ];

  const STATE = {
    window: "30",
    postType: "all",
    group: "all",
    metric: "replies",
    category: "all",
    followers: "all",
    sport: "all",
    role: "all",
    search: "",
    selectedPlayer: "levelsio",
    fgSort: "net",
    fgPeriod: "actual",
    fgAll: false,
    catMom: "wow7"
  };

  const creatorByHandle = {};
  DATA.creators.forEach(function (c) { creatorByHandle[c.handle] = c; });

  function fmtInt(n) {
    if (n === null || n === undefined || Number.isNaN(n)) return "N/A";
    return Number(n).toLocaleString("en-US");
  }

  function fmtMetric(val, type) {
    if (val === null || val === undefined || Number.isNaN(val)) return "N/A";
    if (type === "int") return fmtInt(Math.round(val));
    if (type === "ratio") return Number(val).toFixed(3);
    if (type === "rate") return Number(val).toFixed(2);
    return String(val);
  }

  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function metricDef(key) {
    return METRICS.find(function (m) { return m.key === key; }) || METRICS[0];
  }

  function matchesFollowerBucket(followers, bucket) {
    if (bucket === "all") return true;
    const f = Number(followers || 0);
    if (bucket === "under100k") return f < 100000;
    if (bucket === "100k-500k") return f >= 100000 && f < 500000;
    if (bucket === "500k-1m") return f >= 500000 && f < 1000000;
    if (bucket === "1m+") return f >= 1000000;
    return true;
  }

  function initControls() {
    // Hero metadata
    document.getElementById("meta-anchor").textContent = DATA.meta.anchorEndEt + ". End of all time windows, separate from capture times.";
    document.getElementById("meta-capture").textContent = DATA.meta.captureRangeEt || "Unavailable";
    const filterToggle = document.getElementById("filter-toggle");
    filterToggle.addEventListener("click", function () {
      const open = filterToggle.getAttribute("aria-expanded") !== "true";
      filterToggle.setAttribute("aria-expanded", open ? "true" : "false");
      document.getElementById("filter-body").classList.toggle("is-open", open);
      updateFilterToggle();
    });
    const gc = DATA.meta.groupCoverage;
    if (gc) {
      const lineHtml = function (lines) {
        return lines.map(function (line) { return "<span class='meta-line'>" + esc(line) + "</span>"; }).join("");
      };
      document.getElementById("meta-coverage").innerHTML = lineHtml(gc.coverageLines);
      document.getElementById("meta-capture").innerHTML =
        (gc.captureNote ? "<span class='meta-line'>" + esc(gc.captureNote) + "</span>" : "") + lineHtml(gc.captureLines);
    } else {
      document.getElementById("meta-coverage").textContent = DATA.meta.coverageStartEt + " to " + DATA.meta.anchorEndEt;
    }
    document.getElementById("meta-roster").textContent =
      DATA.meta.original50Count + " original + " + DATA.meta.expansionCount + " Expansion";
    if (gc) {
      document.getElementById("meta-120").innerHTML = gc.status120Lines.map(function (line) {
        return "<span class='meta-line'>" + esc(line) + "</span>";
      }).join("");
    } else {
      document.getElementById("meta-120").textContent = DATA.meta.backfill120Complete
        ? "Complete"
        : "Pending (days 91 to 120 not pulled yet)";
    }
    document.getElementById("hero-scope-badge").textContent = DATA.meta.totalTracked + " TRACKED CREATORS";

    // Window buttons
    const winWrap = document.getElementById("window-buttons");
    ["7", "30", "60", "90", "120"].forEach(function (d) {
      const w = DATA.windows[d];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ctrl-btn" + (d === STATE.window ? " active" : "") + (!w.complete ? " pending-tab" : "");
      btn.dataset.window = d;
      btn.textContent = w.complete ? (d + " DAY") : (d + " DAY (PENDING)");
      if (w.complete && w.includedCount < w.totalTrackedCount) {
        btn.textContent += " (" + w.includedCount + " of " + w.totalTrackedCount + ")";
        btn.title = w.includedCount + " of " + w.totalTrackedCount + " tracked creators cover this full window";
      }
      btn.addEventListener("click", function () {
        STATE.window = d;
        syncButtonGroup("window-buttons", "window", d);
        syncFollowerPeriod();
        renderAll();
      });
      winWrap.appendChild(btn);
    });

    // Post type buttons
    document.querySelectorAll("#posttype-buttons .ctrl-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        STATE.postType = btn.dataset.posttype;
        syncButtonGroup("posttype-buttons", "posttype", STATE.postType);
        renderAll();
      });
    });

    // Comparison group buttons
    document.querySelectorAll("#group-buttons .ctrl-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        STATE.group = btn.dataset.group;
        syncButtonGroup("group-buttons", "group", STATE.group);
        renderAll();
      });
    });

    // Metric select
    const mSel = document.getElementById("metric-select");
    METRICS.forEach(function (m) {
      const opt = document.createElement("option");
      opt.value = m.key;
      opt.textContent = m.label;
      if (m.key === STATE.metric) opt.selected = true;
      mSel.appendChild(opt);
    });
    mSel.addEventListener("change", function () {
      STATE.metric = mSel.value;
      renderAll();
    });

    // Category select & pills
    const cSel = document.getElementById("category-select");
    const pillsWrap = document.getElementById("category-pills");

    const allOpt = document.createElement("option");
    allOpt.value = "all";
    allOpt.textContent = "All 19 Categories (" + DATA.meta.totalTracked + " tracked)";
    cSel.appendChild(allOpt);

    const allPill = document.createElement("button");
    allPill.type = "button";
    allPill.className = "cat-pill active";
    allPill.dataset.cat = "all";
    allPill.textContent = "All Categories (" + DATA.meta.totalTracked + ")";
    allPill.addEventListener("click", function () { setCategory("all"); });
    pillsWrap.appendChild(allPill);

    DATA.categories.forEach(function (cat) {
      const opt = document.createElement("option");
      opt.value = cat.name;
      opt.textContent = cat.name + " (" + cat.checkedCount + "/" + cat.targetSlots + ")";
      cSel.appendChild(opt);

      const pill = document.createElement("button");
      pill.type = "button";
      pill.className = "cat-pill" + (cat.checkedCount === 0 ? " empty-cat" : "");
      pill.dataset.cat = cat.name;
      pill.textContent = cat.name + " (" + cat.checkedCount + ")";
      pill.addEventListener("click", function () { setCategory(cat.name); });
      pillsWrap.appendChild(pill);
    });

    cSel.addEventListener("change", function () { setCategory(cSel.value); });

    // Sports sub-filters
    const spSel = document.getElementById("sport-select");
    const rlSel = document.getElementById("role-select");
    spSel.innerHTML = "<option value='all'>All Sports</option>" +
      DATA.sportsCoverage.sports.map(function (s) {
        return "<option value='" + esc(s.name) + "'>" + esc(s.name) + " (" + s.count + ")</option>";
      }).join("");
    rlSel.innerHTML = "<option value='all'>All Sports Roles</option>" +
      DATA.sportsCoverage.roles.map(function (r) {
        return "<option value='" + esc(r.name) + "'>" + esc(r.name) + " (" + r.count + ")</option>";
      }).join("");
    spSel.addEventListener("change", function () { STATE.sport = spSel.value; renderAll(); });
    rlSel.addEventListener("change", function () { STATE.role = rlSel.value; renderAll(); });

    // Follower size select
    const fSel = document.getElementById("followers-select");
    fSel.addEventListener("change", function () {
      STATE.followers = fSel.value;
      renderAll();
    });

    // Search input
    const sIn = document.getElementById("search-input");
    sIn.addEventListener("input", function () {
      STATE.search = sIn.value.trim().toLowerCase();
      renderAll();
    });

    // Reset filters
    document.getElementById("reset-filters").addEventListener("click", function () {
      STATE.window = "30";
      STATE.postType = "all";
      STATE.group = "all";
      STATE.metric = "replies";
      STATE.category = "all";
      STATE.followers = "all";
      STATE.sport = "all";
      STATE.role = "all";
      STATE.search = "";
      syncButtonGroup("window-buttons", "window", "30");
      syncButtonGroup("posttype-buttons", "posttype", "all");
      syncButtonGroup("group-buttons", "group", "all");
      mSel.value = "replies";
      cSel.value = "all";
      fSel.value = "all";
      spSel.value = "all";
      rlSel.value = "all";
      sIn.value = "";
      syncCategoryPills("all");
      toggleSportsSubrow();
      syncFollowerPeriod();
      renderAll();
    });

    // Player select
    const pSel = document.getElementById("player-select");
    pSel.addEventListener("change", function () {
      STATE.selectedPlayer = pSel.value;
      renderPlayerCard(getFilteredRows());
    });

    // Follower growth sort
    document.querySelectorAll("#fg-sort-buttons .ctrl-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        STATE.fgSort = btn.dataset.fgsort;
        syncButtonGroup("fg-sort-buttons", "fgsort", STATE.fgSort);
        renderFollowerGrowth();
      });
    });

    document.getElementById("fg-period").addEventListener("change", function (e) {
      STATE.fgPeriod = e.target.value;
      STATE.fgAll = false;
      renderFollowerGrowth();
    });
    document.querySelectorAll("#catmom-buttons .ctrl-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        STATE.catMom = btn.dataset.catmom;
        syncButtonGroup("catmom-buttons", "catmom", STATE.catMom);
        renderCategoryMomentum();
      });
    });

    // Empty categories remain documented in the category standings below.
    const media = window.matchMedia("(max-width: 600px)");
    function syncMobileCategories() {
      DATA.categories.forEach(function (cat) {
        Array.from(cSel.options).forEach(function (opt) {
          if (opt.value === cat.name) {
            const hide = media.matches && cat.checkedCount === 0;
            opt.hidden = hide;
            opt.disabled = hide;
          }
        });
      });
      if (media.matches && STATE.category !== "all") {
        const active = DATA.categories.find(function (c) { return c.name === STATE.category; });
        if (active && active.checkedCount === 0) setCategory("all");
      }
    }
    media.addEventListener("change", syncMobileCategories);
    syncMobileCategories();
    syncFollowerPeriod();

    // Render static/semi-static sections once
    renderStreaks();
    renderTrendAnalytics();
    renderFollowerGrowth();
    renderExcludedCategories();
    renderSportsCoverage();
    renderMethodologyFooter();
  }

  function syncButtonGroup(wrapId, dataKey, activeVal) {
    document.querySelectorAll("#" + wrapId + " .ctrl-btn").forEach(function (b) {
      b.classList.toggle("active", b.dataset[dataKey] === activeVal);
    });
  }

  function syncCategoryPills(catName) {
    document.querySelectorAll("#category-pills .cat-pill").forEach(function (p) {
      p.classList.toggle("active", p.dataset.cat === catName);
    });
  }

  function setCategory(catName) {
    STATE.category = catName;
    document.getElementById("category-select").value = catName;
    syncCategoryPills(catName);
    toggleSportsSubrow();
    renderAll();
  }

  function toggleSportsSubrow() {
    const row = document.getElementById("sports-subrow");
    row.classList.toggle("hidden", STATE.category !== "Sports");
  }

  function matchesCreatorFilters(c) {
    if (!c) return false;
    if (STATE.group === "original50" && !c.isOriginal50) return false;
    if (STATE.group === "expansion" && c.isOriginal50) return false;
    if (STATE.category !== "all" && c.category !== STATE.category) return false;
    if (!matchesFollowerBucket(c.followers, STATE.followers)) return false;
    if (STATE.category === "Sports") {
      if (STATE.sport !== "all" && c.sport !== STATE.sport) return false;
      if (STATE.role !== "all" && c.role !== STATE.role) return false;
    }
    if (STATE.search) {
      const hay = ("@" + c.handle + " " + c.category + " " + c.sport + " " + c.role).toLowerCase();
      if (hay.indexOf(STATE.search) === -1) return false;
    }
    return true;
  }

  function filteredFollowerView(view) {
    const creators = DATA.creators.filter(matchesCreatorFilters);
    const allowed = new Set(creators.map(function (c) { return c.handle; }));
    const rows = ((view && view.rows) || []).filter(function (r) { return allowed.has(r.handle); });
    const covered = new Set(rows.map(function (r) { return r.handle; }));
    return {
      rows: rows,
      allowed: allowed,
      creatorCount: creators.length,
      coveredCount: rows.length,
      totalNetNew: rows.reduce(function (sum, r) { return sum + r.netNew; }, 0),
      gainedCount: rows.filter(function (r) { return r.netNew > 0; }).length,
      lostCount: rows.filter(function (r) { return r.netNew < 0; }).length,
      flatCount: rows.filter(function (r) { return r.netNew === 0; }).length,
      missing: creators.filter(function (c) { return !covered.has(c.handle); }).map(function (c) { return c.handle; })
    };
  }

  function signedCount(n) {
    return (n > 0 ? "+" : "") + fmtInt(n);
  }

  function getFilteredRows() {
    const win = DATA.windows[STATE.window];
    if (!win || !win.complete) return [];
    const mDef = metricDef(STATE.metric);
    const pt = STATE.postType;

    // Filter creators included in this window
    const filtered = [];
    Object.keys(win.creatorStats).forEach(function (handle) {
      const c = creatorByHandle[handle];
      if (!matchesCreatorFilters(c)) return;
      const st = win.creatorStats[handle][pt];
      if (!st) return;
      filtered.push({
        handle: handle,
        creator: c,
        stats: st,
        metricVal: st[mDef.key]
      });
    });

    // Sort descending by selected metric (nulls last)
    filtered.sort(function (a, b) {
      const av = a.metricVal === null || a.metricVal === undefined ? -1 : a.metricVal;
      const bv = b.metricVal === null || b.metricVal === undefined ? -1 : b.metricVal;
      if (bv !== av) return bv - av;
      return a.handle.toLowerCase().localeCompare(b.handle.toLowerCase());
    });

    // Compute prior rank movement on the SAME filtered creator subset when priorStats exist
    const priorRankMap = {};
    if (win.hasPriorMovement && mDef.type === "int") {
      const priorSortable = filtered
        .filter(function (r) {
          return win.priorStats[r.handle] && win.priorStats[r.handle][pt] && win.priorStats[r.handle][pt].posts > 0 && r.stats.posts > 0;
        })
        .map(function (r) {
          return { handle: r.handle, val: win.priorStats[r.handle][pt][mDef.key] || 0 };
        });
      priorSortable.sort(function (a, b) {
        if (b.val !== a.val) return b.val - a.val;
        return a.handle.toLowerCase().localeCompare(b.handle.toLowerCase());
      });
      priorSortable.forEach(function (item, idx) {
        priorRankMap[item.handle] = idx + 1;
      });
    }

    const currQualifiedRank = {};
    let qIdx = 0;
    filtered.forEach(function (r) {
      if (priorRankMap[r.handle] !== undefined) {
        qIdx += 1;
        currQualifiedRank[r.handle] = qIdx;
      }
    });

    filtered.forEach(function (r, idx) {
      r.rank = idx + 1;
      if (priorRankMap[r.handle] !== undefined) {
        r.movement = priorRankMap[r.handle] - currQualifiedRank[r.handle];
      } else {
        r.movement = null;
      }
    });

    return filtered;
  }

  function syncFollowerPeriod() {
    const ws = (DATA.followerGrowth.windowStatus || {})[STATE.window];
    STATE.fgPeriod = ws && ws.available ? STATE.window : "actual";
    STATE.fgAll = false;
    renderFollowerGrowth();
  }

  function updateFilterToggle() {
    const btn = document.getElementById("filter-toggle");
    if (!btn) return;
    const open = btn.getAttribute("aria-expanded") === "true";
    const cat = STATE.category === "all" ? "All categories" : STATE.category;
    btn.textContent = (open ? "Hide filters" : "Show filters") + " (" + STATE.window + " day, " + metricDef(STATE.metric).short.toLowerCase() + ", " + cat + ")";
  }

  function creatorListHtml(title, handles) {
    if (!handles.length) return "";
    return "<details class='creator-list'><summary>" + esc(title) + " (" + handles.length + ")</summary>" +
      "<p>" + handles.map(function (h) { return "@" + esc(h); }).join(", ") + "</p></details>";
  }

  function coverageHtml(cov) {
    if (!cov) return "";
    const range = cov.label.indexOf(" with full post coverage from ");
    const period = range >= 0 ? " Full coverage from " + cov.label.slice(range + " with full post coverage from ".length) : "";
    const summary = range >= 0
      ? cov.included.length + " of " + cov.totalTrackedCount + " creators included, " + cov.excluded.length + " left out."
      : cov.label;
    return "<div class='coverage-label'>" + esc(summary + period) + "</div>" +
      creatorListHtml("Show included creators", cov.included) +
      creatorListHtml("Show creators left out", cov.excluded);
  }

  function changeBadge(ch) {
    if (ch === null || ch === undefined) return "N/A";
    const cls = ch > 0 ? "move-up" : (ch < 0 ? "move-down" : "move-even");
    const arrow = ch > 0 ? "&#9650; +" : (ch < 0 ? "&#9660; " : "");
    return "<span class='move-badge " + cls + "'>" + arrow + ch + "%</span>";
  }

  function renderCategoryMomentum() {
    const cm = DATA.trends.categoryMomentum[STATE.catMom];
    document.getElementById("catmom-note").textContent = "Prior period (" + cm.prevLabel + ") vs latest period (" + cm.currLabel + ").";
    document.getElementById("catmom-coverage").innerHTML = coverageHtml(cm.coverage);
    const tbody = document.getElementById("catmom-tbody");
    if (!cm.rows.length) {
      tbody.innerHTML = "<tr><td colspan='9'><div class='empty-state'>No tracked creators cover both periods.</div></td></tr>";
      return;
    }
    tbody.innerHTML = cm.rows.map(function (r) {
      return "<tr><td><strong>" + esc(r.category) + "</strong></td>" +
        "<td class='col-num'>" + r.coveredCount + " / " + r.trackedCount + "</td>" +
        "<td class='col-num'>" + fmtInt(r.prevPosts) + " to " + fmtInt(r.currPosts) + "</td>" +
        "<td class='col-num'>" + fmtInt(r.prevReplies) + "</td>" +
        "<td class='col-num'>" + fmtInt(r.currReplies) + "</td>" +
        "<td class='col-num'>" + changeBadge(r.repliesChangePct) + "</td>" +
        "<td class='col-num'>" + r.prevReplySharePct + "% to " + r.currReplySharePct + "%</td>" +
        "<td class='col-num'>" + fmtInt(r.prevBookmarks) + " to " + fmtInt(r.currBookmarks) + "</td>" +
        "<td class='col-num'>" + changeBadge(r.bookmarksChangePct) + "</td></tr>";
    }).join("");
  }

  function renderAll() {
    const win = DATA.windows[STATE.window];
    const rows = getFilteredRows();

    const windowBadge = win.label.toUpperCase() + (win.complete && win.includedCount < win.totalTrackedCount
      ? " | " + win.includedCount + " OF " + win.totalTrackedCount + " CREATORS" : "");
    document.getElementById("hero-window-badge").textContent = win.label.toUpperCase() + " WINDOW" +
      (win.complete && win.includedCount < win.totalTrackedCount ? " | " + win.includedCount + " OF " + win.totalTrackedCount + " CREATORS" : "");
    document.getElementById("standings-badge").textContent = windowBadge;
    document.getElementById("heatmap-badge").textContent = windowBadge;
    document.getElementById("playercard-badge").textContent = windowBadge;

    renderCoverageBanner(win, rows);
    renderScoreboardTiles(win, rows);
    renderStandings(win, rows);
    renderHeatMap(win, rows);
    syncPlayerPicker(rows);
    renderPlayerCard(rows);
    renderWeeklyTrend(rows);
    renderDivisions(win);
    renderFollowerGrowth();
    updateFilterToggle();
  }

  function renderCoverageBanner(win, rows) {
    const el = document.getElementById("coverage-banner");
    const scope = "<div class='coverage-scope'>" + esc(fmtInt(DATA.meta.totalTracked) + " creators tracked. Next milestone: " + fmtInt(DATA.meta.plannedCreators) + " creators, on the way to " + fmtInt(DATA.meta.longTermCreators) + ". Tracked creators, not all of X. Deleted posts can remain in cached totals until a later re-pull or reconciliation.") + "</div>";
    if (!win.complete) {
      el.className = "coverage-banner warn";
      el.innerHTML = "<strong>" + esc(win.label.toUpperCase()) + " WINDOW INCOMPLETE:</strong> " + esc(win.incompleteNote) + scope;
      return;
    }
    const excluded = win.excludedForCoverage || [];
    let html = "<div class='coverage-main'><span><strong>" + esc(win.label.toUpperCase()) + " COVERAGE:</strong> " +
      win.includedCount + " of " + win.totalTrackedCount + " creators included, " + excluded.length +
      " left out. " + rows.length + " match active filters.</span>";
    const included = DATA.creators.filter(function (c) { return !!win.creatorStats[c.handle]; }).map(function (c) { return c.handle; });
    html += "<details class='coverage-toggle'><summary>Creator lists</summary>" +
      "<div class='coverage-expanded'><p>Window: " + esc(win.startEt) + " to " + esc(win.endEt) + ". Only creators covering this full window are included.</p>";
    if (excluded.length) {
      const origExcluded = excluded.filter(function (e) { return e.isOriginal50; }).length;
      const expExcluded = excluded.length - origExcluded;
      const reasons = new Map();
      excluded.forEach(function (e) {
        if (!reasons.has(e.reason)) reasons.set(e.reason, []);
        reasons.get(e.reason).push("@" + e.handle);
      });
      html += "<p><strong>Left out (" + excluded.length + "):</strong> " + origExcluded + " original, " + expExcluded + " expansion.</p>";
      reasons.forEach(function (handles, reason) {
        html += "<p class='coverage-reason'>" + esc(reason) + "</p>";
        html += "<ul class='creator-list-items'>" + handles.map(function (h) { return "<li>" + esc(h) + "</li>"; }).join("") + "</ul>";
      });
    }
    html += creatorListHtml("Show included creators", included) + "</div></details></div>";
    el.className = "coverage-banner" + (excluded.length > 0 ? " warn" : "");
    el.innerHTML = html + scope;
  }

  function renderScoreboardTiles(win, rows) {
    const el = document.getElementById("scoreboard-tiles");
    if (!win.complete) {
      el.innerHTML = "<div class='tile tile-yellow' style='grid-column:1/-1'><div class='tile-k'>120 DAY WINDOW PENDING</div><div class='tile-v'>NOT PULLED YET</div><div class='tile-sub'>" + esc(win.incompleteNote) + "</div></div>";
      return;
    }
    const mDef = metricDef(STATE.metric);
    const leader = rows[0];
    const totalMetric = mDef.type === "int"
      ? rows.reduce(function (s, r) { return s + (r.metricVal || 0); }, 0)
      : null;
    const totalPosts = rows.reduce(function (s, r) { return s + r.stats.posts; }, 0);
    const topBmk = rows.slice().sort(function (a, b) { return b.stats.bookmarks - a.stats.bookmarks; })[0];

    el.innerHTML =
      "<div class='tile tile-dark'>" +
        "<div class='tile-k'>" + esc(mDef.short) + " LEADER</div>" +
        "<div class='tile-v'>" + (leader ? "@" + esc(leader.handle) : "NONE") + "</div>" +
        "<div class='tile-sub'>" + (leader ? fmtMetric(leader.metricVal, mDef.type) + " " + esc(mDef.label.toLowerCase()) : "No matching creators") + "</div>" +
      "</div>" +
      "<div class='tile tile-yellow'>" +
        "<div class='tile-k'>" + (totalMetric !== null ? "TOTAL " + esc(mDef.short) : "TOP " + esc(mDef.short)) + "</div>" +
        "<div class='tile-v'>" + (totalMetric !== null ? fmtInt(totalMetric) : (leader ? fmtMetric(leader.metricVal, mDef.type) : "N/A")) + "</div>" +
        "<div class='tile-sub'>Active filter view (" + esc(STATE.postType) + " posts)</div>" +
      "</div>" +
      "<div class='tile'>" +
        "<div class='tile-k'>POSTS IN VIEW</div>" +
        "<div class='tile-v'>" + fmtInt(totalPosts) + "</div>" +
        "<div class='tile-sub'>" + rows.length + " tracked creators in this view</div>" +
      "</div>" +
      "<div class='tile'>" +
        "<div class='tile-k'>MOST BOOKMARKS</div>" +
        "<div class='tile-v'>" + (topBmk ? fmtInt(topBmk.stats.bookmarks) : "0") + "</div>" +
        "<div class='tile-sub'>" + (topBmk ? "@" + esc(topBmk.handle) : "No matching creators") + "</div>" +
      "</div>";
  }

  function renderStandings(win, rows) {
    const tbody = document.getElementById("standings-tbody");
    const note = document.getElementById("standings-note");
    const mDef = metricDef(STATE.metric);
    const secKey = mDef.key === "bookmarks" ? "replies" : "bookmarks";
    const secLabel = secKey === "replies" ? "REPLIES" : "BOOKMARKS";

    document.getElementById("th-primary").textContent = mDef.short;
    document.getElementById("th-secondary").textContent = secLabel;

    if (!win.complete) {
      note.textContent = win.incompleteNote;
      tbody.innerHTML = "<tr><td colspan='9'><div class='empty-state'>" + esc(win.incompleteNote) + "</div></td></tr>";
      return;
    }

    let noteText = "Ranked by " + mDef.label.toLowerCase() + " in the " + win.label + " window (" + STATE.postType + " posts). ";
    if (win.hasPriorMovement && mDef.type === "int") {
      noteText += "Movement compares against the prior non-overlapping " + win.label + " period.";
      const priorCount = Object.keys(win.priorStats || {}).length;
      if (priorCount < win.includedCount) {
        noteText += " " + priorCount + " of " + win.includedCount + " creators in this window cover that prior period. Movement is unavailable for creators without prior coverage.";
      }
    } else if (win.priorMovementNote) {
      noteText += win.priorMovementNote;
    } else {
      noteText += "Movement badges apply to volume totals with a full prior period.";
    }
    note.textContent = noteText;

    if (rows.length === 0) {
      tbody.innerHTML = "<tr><td colspan='9'><div class='empty-state'>" + (win.includedCount < win.totalTrackedCount ? "This " + esc(win.label) + " window includes only creators who cover the full window. " : "") + "No tracked creators match the active filters. Try clearing Category, Group, Follower Size, or Search.</div></td></tr>";
      return;
    }

    const maxVal = Math.max.apply(null, rows.map(function (r) { return r.metricVal || 0; })) || 1;
    tbody.innerHTML = rows.map(function (r) {
      const pct = r.metricVal && maxVal > 0 ? Math.max(2, Math.round((r.metricVal / maxVal) * 100)) : 0;
      let moveHtml = "<span class='move-badge move-even'>N/A</span>";
      if (r.movement !== null) {
        if (r.movement > 0) moveHtml = "<span class='move-badge move-up'>&#9650; UP +" + r.movement + "</span>";
        else if (r.movement < 0) moveHtml = "<span class='move-badge move-down'>&#9660; DN " + r.movement + "</span>";
        else moveHtml = "<span class='move-badge move-even'>EVEN 0</span>";
      }
      const tagHtml = r.creator.isOriginal50
        ? "<span class='tag-orig'>ORIG 50</span>"
        : "<span class='tag-exp'>EXP</span>";
      const topLink = r.stats.topLinks && r.stats.topLinks[mDef.topKey];
      const linkHtml = topLink
        ? "<a href='" + esc(topLink.url) + "' target='_blank' rel='noopener noreferrer'>View on X</a>"
        : "None";
      const catExtra = r.creator.sport ? (" (" + r.creator.sport + (r.creator.role ? " / " + r.creator.role : "") + ")") : "";

      return "<tr class='" + (r.rank === 1 ? "rank-1-row" : "") + "'>" +
        "<td class='col-rank'><span class='rank-box" + (r.rank === 1 ? " r1" : "") + "'>" + r.rank + "</span></td>" +
        "<td class='col-move'>" + moveHtml + "</td>" +
        "<td><button type='button' class='creator-btn' data-pick-player='" + esc(r.handle) + "'>@" + esc(r.handle) + "</button>" + tagHtml + "</td>" +
        "<td>" + esc(r.creator.category + catExtra) + "</td>" +
        "<td class='col-bar'><div class='bar-track'><div class='bar-fill" + (r.rank === 1 ? " leader" : "") + "' style='width:" + pct + "%'></div></div></td>" +
        "<td class='col-num'>" + fmtMetric(r.metricVal, mDef.type) + "</td>" +
        "<td class='col-num'>" + fmtInt(r.stats.posts) + "</td>" +
        "<td class='col-num'>" + fmtInt(r.stats[secKey]) + "</td>" +
        "<td class='col-link'>" + linkHtml + "</td>" +
      "</tr>";
    }).join("");

    tbody.querySelectorAll("[data-pick-player]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        STATE.selectedPlayer = btn.dataset.pickPlayer;
        document.getElementById("player-select").value = STATE.selectedPlayer;
        renderPlayerCard(rows);
        document.getElementById("player-card").scrollIntoView({ behavior: "smooth" });
      });
    });
  }

  function quartileBounds(values) {
    const clean = values.filter(function (v) { return v !== null && v !== undefined && !Number.isNaN(v); }).sort(function (a, b) { return a - b; });
    if (clean.length < 4) return { low: -Infinity, high: Infinity };
    return {
      low: clean[Math.floor(clean.length * 0.25)],
      high: clean[Math.floor(clean.length * 0.75)]
    };
  }

  function heatCell(val, bounds, type) {
    if (val === null || val === undefined) {
      return "<td class='hm-cell hm-mid'>N/A</td>";
    }
    const formatted = fmtMetric(val, type);
    if (val >= bounds.high && bounds.high > bounds.low) {
      return "<td class='hm-cell hm-high'>" + formatted + "<span class='hm-cue'>&#9650; HIGH</span></td>";
    }
    if (val <= bounds.low && bounds.high > bounds.low) {
      return "<td class='hm-cell hm-low'>" + formatted + "<span class='hm-cue'>&#9660; LOW</span></td>";
    }
    return "<td class='hm-cell hm-mid'>" + formatted + "</td>";
  }

  function renderHeatMap(win, rows) {
    const tbody = document.getElementById("heatmap-tbody");
    if (!win.complete || rows.length === 0) {
      tbody.innerHTML = "<tr><td colspan='8'><div class='empty-state'>" +
        esc(!win.complete ? win.incompleteNote : "No creators in active filter view.") + "</div></td></tr>";
      return;
    }
    const topRows = rows.slice(0, 20);
    const bRep = quartileBounds(topRows.map(function (r) { return r.stats.replies; }));
    const bBmk = quartileBounds(topRows.map(function (r) { return r.stats.bookmarks; }));
    const bVws = quartileBounds(topRows.map(function (r) { return r.stats.views; }));
    const bBpl = quartileBounds(topRows.map(function (r) { return r.stats.bookmarksPerLike; }));
    const bRpl = quartileBounds(topRows.map(function (r) { return r.stats.repliesPerLike; }));
    const bR1k = quartileBounds(topRows.map(function (r) { return r.stats.repliesPer1kViews; }));

    tbody.innerHTML = topRows.map(function (r) {
      return "<tr>" +
        "<td class='col-rank'><span class='rank-box'>" + r.rank + "</span></td>" +
        "<td><strong>@" + esc(r.handle) + "</strong></td>" +
        heatCell(r.stats.replies, bRep, "int") +
        heatCell(r.stats.bookmarks, bBmk, "int") +
        heatCell(r.stats.views, bVws, "int") +
        heatCell(r.stats.bookmarksPerLike, bBpl, "ratio") +
        heatCell(r.stats.repliesPerLike, bRpl, "ratio") +
        heatCell(r.stats.repliesPer1kViews, bR1k, "rate") +
      "</tr>";
    }).join("");
  }

  function syncPlayerPicker(rows) {
    const sel = document.getElementById("player-select");
    if (rows.length === 0) {
      sel.innerHTML = "<option value=''>No creators available</option>";
      return;
    }
    const handles = rows.map(function (r) { return r.handle; });
    if (handles.indexOf(STATE.selectedPlayer) === -1) {
      STATE.selectedPlayer = handles[0];
    }
    sel.innerHTML = rows.map(function (r) {
      return "<option value='" + esc(r.handle) + "'" + (r.handle === STATE.selectedPlayer ? " selected" : "") + ">" +
        "#" + r.rank + " @" + esc(r.handle) + " (" + esc(r.creator.category) + ")</option>";
    }).join("");
  }

  function rankInRows(rows, handle, key) {
    const sorted = rows.slice().sort(function (a, b) {
      return (b.stats[key] || 0) - (a.stats[key] || 0);
    });
    const idx = sorted.findIndex(function (r) { return r.handle === handle; });
    const total = sorted.reduce(function (s, r) { return s + (r.stats[key] || 0); }, 0);
    const val = idx >= 0 ? (sorted[idx].stats[key] || 0) : 0;
    const share = total > 0 ? ((val / total) * 100).toFixed(1) : "0.0";
    return { rank: idx + 1, totalCount: sorted.length, share: share };
  }

  function renderPlayerCard(rows) {
    const wrap = document.getElementById("player-card-content");
    const win = DATA.windows[STATE.window];
    if (!win.complete || rows.length === 0) {
      wrap.innerHTML = "<div class='empty-state'>" + esc(!win.complete ? win.incompleteNote : "No creator selected.") + "</div>";
      return;
    }
    const row = rows.find(function (r) { return r.handle === STATE.selectedPlayer; }) || rows[0];
    const s = row.stats;
    const c = row.creator;
    const mDef = metricDef(STATE.metric);

    const rRep = rankInRows(rows, row.handle, "replies");
    const rBmk = rankInRows(rows, row.handle, "bookmarks");
    const rVws = rankInRows(rows, row.handle, "views");
    const rLik = rankInRows(rows, row.handle, "likes");
    const rQuo = rankInRows(rows, row.handle, "quotes");
    const rRpo = rankInRows(rows, row.handle, "reposts");

    const topRepLink = s.topLinks && s.topLinks.replies;
    const weekly = (DATA.trends.weeklyByCreator && DATA.trends.weeklyByCreator[row.handle]) || [];
    const maxW = Math.max.apply(null, weekly.map(function (w) { return w.r; })) || 1;

    const barsHtml = weekly.map(function (w, idx) {
      const hPct = Math.max(4, Math.round((w.r / maxW) * 100));
      return "<div class='pc-bar-col'>" +
        "<div class='pc-bar-val'>" + fmtInt(w.r) + "</div>" +
        "<div class='pc-bar-rect" + (idx === 11 ? " young" : "") + "' style='height:" + hPct + "%'></div>" +
        "<div class='pc-bar-lbl'>" + esc(w.w) + "</div>" +
      "</div>";
    }).join("");

    wrap.innerHTML =
      "<div class='pc-grid'>" +
        "<div class='pc-hero'>" +
          "<div>" +
            "<div class='kicker'>X LEAGUE PLAYER CARD</div>" +
            "<div class='pc-rank'>#" + row.rank + "</div>" +
            "<div class='tile-sub'>" + esc(mDef.label) + " rank of " + rows.length + " in view</div>" +
            "<div class='pc-handle'>@" + esc(row.handle) + "</div>" +
            "<div class='tile-sub'>" + esc(c.category) + " | " + (c.isOriginal50 ? "Original 50" : "Expansion") + " | " + fmtInt(c.followers) + " followers</div>" +
          "</div>" +
          "<div class='pc-window-box'>" + esc(win.startEt) + " to " + esc(win.endEt) + "<br>Recorded post coverage for @" + esc(c.handle) + ": " + esc(c.coverageStartEt) + " to " + esc(c.coverageEndEt) + "</div>" +
        "</div>" +
        "<div class='pc-stats-grid'>" +
          "<div class='pc-stat-tile featured'>" +
            "<div class='pc-stat-k'>REPLIES RECEIVED</div>" +
            "<div class='pc-stat-v'>" + fmtInt(s.replies) + "</div>" +
            "<div class='pc-stat-sub'>Rank #" + rRep.rank + " of " + rRep.totalCount + " (" + rRep.share + "% share)</div>" +
          "</div>" +
          "<div class='pc-stat-tile'>" +
            "<div class='pc-stat-k'>BOOKMARKS</div>" +
            "<div class='pc-stat-v'>" + fmtInt(s.bookmarks) + "</div>" +
            "<div class='pc-stat-sub'>Rank #" + rBmk.rank + " of " + rBmk.totalCount + " (" + rBmk.share + "% share)</div>" +
          "</div>" +
          "<div class='pc-stat-tile'>" +
            "<div class='pc-stat-k'>VIEWS</div>" +
            "<div class='pc-stat-v'>" + fmtInt(s.views) + "</div>" +
            "<div class='pc-stat-sub'>Rank #" + rVws.rank + " of " + rVws.totalCount + " (" + rVws.share + "% share)</div>" +
          "</div>" +
          "<div class='pc-stat-tile'>" +
            "<div class='pc-stat-k'>LIKES</div>" +
            "<div class='pc-stat-v'>" + fmtInt(s.likes) + "</div>" +
            "<div class='pc-stat-sub'>Rank #" + rLik.rank + " of " + rLik.totalCount + " (" + rLik.share + "% share)</div>" +
          "</div>" +
          "<div class='pc-stat-tile'>" +
            "<div class='pc-stat-k'>QUOTES RECEIVED</div>" +
            "<div class='pc-stat-v'>" + fmtInt(s.quotes) + "</div>" +
            "<div class='pc-stat-sub'>Rank #" + rQuo.rank + " of " + rQuo.totalCount + " (" + rQuo.share + "% share)</div>" +
          "</div>" +
          "<div class='pc-stat-tile'>" +
            "<div class='pc-stat-k'>REPOSTS / POSTS</div>" +
            "<div class='pc-stat-v'>" + fmtInt(s.reposts) + "</div>" +
            "<div class='pc-stat-sub'>Rank #" + rRpo.rank + " | " + fmtInt(s.posts) + " posts</div>" +
          "</div>" +
        "</div>" +
      "</div>" +
      "<div class='pc-milestones'>" +
        "Milestones (" + esc(win.label) + "): " + fmtInt(s.posts100Replies) + " posts with 100+ replies | " +
        fmtInt(s.posts100kViews) + " posts with 100K+ views | " +
        fmtInt(s.originalPosts) + " original, " + fmtInt(s.quotePosts) + " quote" +
        (topRepLink ? " | Top reply post: <a href='" + esc(topRepLink.url) + "' target='_blank' rel='noopener noreferrer'>Open on X</a> (" + esc(topRepLink.createdEt) + ")" : "") +
      "</div>" +
      "<div class='pc-bars-wrap'>" +
        (weekly.length ?
          "<div class='panel-note' style='margin-bottom:4px;'>12 week replies received for @" + esc(row.handle) + ", original and quote posts. W12 yellow bar is the newest week with young posts. " + esc(DATA.trends.coverage.weekly.label) + "</div>" +
          "<div class='pc-bars'>" + barsHtml + "</div>" :
          "<div class='empty-state'>12 week trend unavailable for @" + esc(row.handle) + ". This creator does not cover the full 84 day span.</div>") +
      "</div>";
  }

  function renderWeeklyTrend(rows) {
    const box = document.getElementById("weekly-trend-chart");
    const weeks = DATA.trends.weeks || [];
    const weeklyAllowed = new Set(DATA.trends.coverage.weekly.included);
    const top5 = rows.filter(function (r) { return weeklyAllowed.has(r.handle); }).slice(0, 5);
    document.getElementById("weekly-coverage").innerHTML =
      coverageHtml(DATA.trends.coverage.weekly) +
      (top5.length ? "<div class='coverage-label'>Chart lines: " + top5.map(function (r) { return "@" + esc(r.handle); }).join(", ") + ". The highest ranked creators in the current view who cover all 12 weeks.</div>" : "");
    if (top5.length === 0 || weeks.length === 0) {
      box.innerHTML = "<div class='empty-state'>No weekly trend lines available for the active filter view.</div>";
      return;
    }

    const palette = ["#2f52f5", "#14161a", "#136f3a", "#b3261e", "#b45309"];
    const series = top5.map(function (r, idx) {
      const pts = (DATA.trends.weeklyByCreator[r.handle] || []).map(function (w) { return w.r; });
      return { handle: r.handle, color: palette[idx % palette.length], pts: pts };
    });

    const maxY = Math.max(10, Math.max.apply(null, series.reduce(function (acc, s) { return acc.concat(s.pts); }, [])));
    const W = 900, H = 290, padL = 62, padR = 24, padT = 18, padB = 38;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const stepX = plotW / Math.max(1, weeks.length - 1);

    let svg = "<svg viewBox='0 0 " + W + " " + H + "' width='100%' style='height:auto;display:block' role='img' aria-label='12 week replies trend chart'>";
    // Highlight W12 young week band
    const w12X = padL + 11 * stepX - stepX * 0.45;
    svg += "<rect x='" + w12X.toFixed(1) + "' y='" + padT + "' width='" + (stepX * 0.9).toFixed(1) + "' height='" + plotH + "' fill='#fff6cf' stroke='#14161a' stroke-width='1' />";

    // Horizontal gridlines
    for (let g = 0; g <= 4; g++) {
      const yVal = Math.round((maxY * g) / 4);
      const y = padT + plotH - (g / 4) * plotH;
      svg += "<line x1='" + padL + "' y1='" + y.toFixed(1) + "' x2='" + (W - padR) + "' y2='" + y.toFixed(1) + "' stroke='#d8d3c6' stroke-width='1' />";
      svg += "<text x='" + (padL - 8) + "' y='" + (y + 4).toFixed(1) + "' text-anchor='end' font-size='11' font-family='Liberation Mono, monospace' fill='#14161a'>" + fmtInt(yVal) + "</text>";
    }

    // X-axis labels
    weeks.forEach(function (wk, i) {
      const x = padL + i * stepX;
      svg += "<text x='" + x.toFixed(1) + "' y='" + (H - 12) + "' text-anchor='middle' font-size='11' font-weight='700' font-family='Liberation Sans Narrow, Arial Narrow, sans-serif' fill='#14161a'>" + esc(wk.week) + "</text>";
    });

    // Plot lines
    series.forEach(function (s) {
      const coords = s.pts.map(function (v, i) {
        const x = padL + i * stepX;
        const y = padT + plotH - (v / maxY) * plotH;
        return x.toFixed(1) + "," + y.toFixed(1);
      });
      svg += "<polyline fill='none' stroke='" + s.color + "' stroke-width='3' points='" + coords.join(" ") + "' />";
      s.pts.forEach(function (v, i) {
        const x = padL + i * stepX;
        const y = padT + plotH - (v / maxY) * plotH;
        svg += "<rect x='" + (x - 3.5).toFixed(1) + "' y='" + (y - 3.5).toFixed(1) + "' width='7' height='7' fill='" + s.color + "' stroke='#ffffff' stroke-width='1' />";
      });
    });

    // Outer plot frame
    svg += "<rect x='" + padL + "' y='" + padT + "' width='" + plotW + "' height='" + plotH + "' fill='none' stroke='#14161a' stroke-width='2' />";
    svg += "</svg>";

    const legend = "<div class='chart-legend'>" + series.map(function (s) {
      return "<span class='legend-item'><span class='legend-swatch' style='background:" + s.color + "'></span>@" + esc(s.handle) + "</span>";
    }).join("") + "<span class='legend-item'><span class='legend-swatch' style='background:#fff6cf'></span>W12 newest week</span></div>";

    box.innerHTML = legend + svg;
  }

  function renderStreaks() {
    const st = DATA.trends.streaks;
    document.getElementById("streaks-coverage").innerHTML = coverageHtml(DATA.trends.coverage.streaks);
    document.getElementById("streaks-note").textContent =
      "Comparing settled week (" + st.settledLabel + ") minus prior week (" + st.priorLabel + "). The newest 7 days are excluded so every post had at least 7 days to collect replies.";
    const maxDelta = Math.max(
      1,
      Math.max.apply(null, st.hot.map(function (r) { return Math.abs(r.delta); })),
      Math.max.apply(null, st.cold.map(function (r) { return Math.abs(r.delta); }))
    );

    function buildTable(list, isHot) {
      return "<table class='board-table'><thead><tr>" +
        "<th>CREATOR</th><th>CHANGE</th><th class='col-num'>PRIOR WK</th><th class='col-num'>SETTLED WK</th>" +
        "</tr></thead><tbody>" +
        list.slice(0, 8).map(function (r) {
          const pct = Math.max(4, Math.round((Math.abs(r.delta) / maxDelta) * 100));
          const sign = isHot ? "+" : "";
          const cls = isHot ? "good" : "bad";
          const bCls = isHot ? "move-up" : "move-down";
          return "<tr>" +
            "<td><strong>@" + esc(r.handle) + "</strong></td>" +
            "<td><span class='move-badge " + bCls + "'>" + sign + fmtInt(r.delta) + "</span>" +
            "<div class='bar-track' style='margin-top:4px;height:10px;'><div class='bar-fill " + cls + "' style='width:" + pct + "%'></div></div></td>" +
            "<td class='col-num'>" + fmtInt(r.priorWk) + "</td>" +
            "<td class='col-num'>" + fmtInt(r.settledWk) + "</td>" +
          "</tr>";
        }).join("") +
        "</tbody></table>";
    }

    document.getElementById("streaks-grid").innerHTML =
      "<div class='streak-panel'><div class='streak-hdr hot'>HEATING UP (BIGGEST REPLY GAINS)</div><div class='table-wrap' style='border:none'>" + buildTable(st.hot, true) + "</div></div>" +
      "<div class='streak-panel'><div class='streak-hdr cold'>COOLING OFF (BIGGEST REPLY DROPS)</div><div class='table-wrap' style='border:none'>" + buildTable(st.cold, false) + "</div></div>";
  }

  function renderDivisions(win) {
    const tbody = document.getElementById("divisions-tbody");
    const pt = STATE.postType;

    tbody.innerHTML = DATA.categories.map(function (cat) {
      const catCreators = DATA.creators.filter(function (c) { return c.category === cat.name; });
      let posts = 0, replies = 0, bookmarks = 0, topH = "None yet", topR = -1;
      const coveredInCategory = catCreators.filter(function (c) { return !!(win.complete && win.creatorStats[c.handle]); }).length;
      const noCoverage = catCreators.length > 0 && coveredInCategory === 0;
      if (win.complete) {
        catCreators.forEach(function (c) {
          const st = win.creatorStats[c.handle] && win.creatorStats[c.handle][pt];
          if (!st) return;
          posts += st.posts;
          replies += st.replies;
          bookmarks += st.bookmarks;
          if (st.replies > topR) { topR = st.replies; topH = "@" + c.handle + " (" + fmtInt(st.replies) + ")"; }
        });
      }
      const statusHtml = cat.checkedCount > 0
        ? "<span class='move-badge move-up'>" + esc(cat.gapNote) + "</span>"
        : "<span class='move-badge move-even'>No checked creators yet (0 of " + cat.targetSlots + ")</span>";

      const value = function (n) {
        if (noCoverage) return "Unavailable";
        return win.complete && cat.checkedCount > 0 ? fmtInt(n) : "0";
      };
      return "<tr>" +
        "<td><strong>" + esc(cat.name) + "</strong></td>" +
        "<td class='col-num'>" + cat.checkedCount + " / " + cat.targetSlots + "</td>" +
        "<td class='col-num'>" + value(posts) + "</td>" +
        "<td class='col-num'>" + value(replies) + "</td>" +
        "<td class='col-num'>" + value(bookmarks) + "</td>" +
        "<td>" + esc(noCoverage ? "Unavailable for this window" : (cat.checkedCount > 0 && win.complete ? topH : "Pending discovery")) + "</td>" +
        "<td>" + statusHtml + (catCreators.length ? "<div style='margin-top:5px;font-size:12px'>" + coveredInCategory + " of " + catCreators.length + " cover the " + esc(win.label) + " window</div>" : "") + "</td>" +
      "</tr>";
    }).join("");
  }

  function renderSportsCoverage() {
    const sc = DATA.sportsCoverage;
    const sportRows = sc.sports.map(function (s) {
      const badge = s.count > 0
        ? "<span class='move-badge move-up'>" + s.count + " checked</span>"
        : "<span class='move-badge move-even'>Missing (0 checked)</span>";
      return "<tr><td><strong>" + esc(s.name) + "</strong></td><td>" + badge + "</td></tr>";
    }).join("");

    const roleRows = sc.roles.map(function (r) {
      const badge = r.count > 0
        ? "<span class='move-badge move-up'>" + r.count + " checked</span>"
        : "<span class='move-badge move-even'>Missing (0 checked)</span>";
      return "<tr><td><strong>" + esc(r.name) + "</strong></td><td>" + badge + "</td></tr>";
    }).join("");

    document.getElementById("sports-coverage-grid").innerHTML =
      "<div class='table-wrap'><table class='board-table'><thead><tr><th>SPORT</th><th>COVERAGE</th></tr></thead><tbody>" + sportRows + "</tbody></table></div>" +
      "<div class='table-wrap'><table class='board-table'><thead><tr><th>SPORTS ROLE</th><th>COVERAGE</th></tr></thead><tbody>" + roleRows + "</tbody></table></div>";
  }

  function renderExcludedCategories() {
    const tbody = document.getElementById("excluded-cats-tbody");
    tbody.innerHTML = (DATA.excludedCategories || []).map(function (c) {
      return "<tr>" +
        "<td><strong>" + esc(c.name) + "</strong></td>" +
        "<td><span class='move-badge move-even'>" + esc(c.status) + "</span></td>" +
        "<td>" + esc(c.reason) + "</td>" +
      "</tr>";
    }).join("");
  }

  function renderTrendAnalytics() {
    const cov = DATA.trends.coverage;
    document.getElementById("wow-coverage").innerHTML = coverageHtml(cov.wow);
    document.getElementById("topics-coverage").innerHTML = coverageHtml(cov.topics);
    renderCategoryMomentum();
    const wow = DATA.trends.wow;
    document.getElementById("wow-note").textContent = "Prior week (" + wow.prevLabel + ") vs latest week (" + wow.currLabel + ").";
    document.getElementById("wow-tbody").innerHTML = !cov.wow.available ? "<tr><td colspan='4'>No tracked creators cover both weeks.</td></tr>" : wow.rows.map(function (r) {
      const ch = r.changePct;
      let chHtml = "N/A";
      if (ch !== null && ch !== undefined) {
        const cls = ch > 0 ? "move-up" : (ch < 0 ? "move-down" : "move-even");
        const arrow = ch > 0 ? "&#9650; +" : (ch < 0 ? "&#9660; " : "");
        chHtml = "<span class='move-badge " + cls + "'>" + arrow + ch + "%</span>";
      }
      return "<tr>" +
        "<td><strong>" + esc(r.measure) + "</strong></td>" +
        "<td class='col-num'>" + fmtInt(r.prev) + "</td>" +
        "<td class='col-num'>" + fmtInt(r.curr) + "</td>" +
        "<td class='col-num'>" + chHtml + "</td>" +
      "</tr>";
    }).join("");

    document.getElementById("format-coverage").innerHTML = "<details><summary>Creators included in each format window</summary>" +
      (DATA.trends.formatSplit || []).map(function (r) {
        return "<div class='format-coverage-row'><strong>" + esc(r.label) + "</strong>" + coverageHtml(r.coverage) + "</div>";
      }).join("") + "</details>";
    document.getElementById("format-tbody").innerHTML = (DATA.trends.formatSplit || []).map(function (r) {
      if (!r.coverage.available) {
        return "<tr><td><strong>" + esc(r.label) + "</strong></td><td class='col-num'>0 / " + r.coverage.totalTrackedCount + "</td><td colspan='4'>Unavailable, incomplete post coverage</td></tr>";
      }
      return "<tr>" +
        "<td><strong>" + esc(r.label) + "</strong></td>" +
        "<td class='col-num'>" + r.coverage.includedCount + " / " + r.coverage.totalTrackedCount + "</td>" +
        "<td class='col-num'>" + fmtInt(r.originalCount) + "</td>" +
        "<td class='col-num'>" + fmtInt(r.quoteCount) + "</td>" +
        "<td class='col-num'>" + r.quoteSharePct + "%</td>" +
        "<td class='col-num'>" + fmtInt(r.quoteReplies) + "</td>" +
      "</tr>";
    }).join("");

    document.getElementById("topics-tbody").innerHTML = !cov.topics.available ? "<tr><td colspan='6'>No tracked creators cover both 30 day periods.</td></tr>" : (DATA.trends.topics || []).map(function (t) {
      const ch = t.changePct;
      let chHtml = "N/A";
      if (ch !== null && ch !== undefined) {
        const cls = ch > 0 ? "move-up" : (ch < 0 ? "move-down" : "move-even");
        const arrow = ch > 0 ? "&#9650; +" : (ch < 0 ? "&#9660; " : "");
        chHtml = "<span class='move-badge " + cls + "'>" + arrow + ch + "%</span>";
      }
      return "<tr>" +
        "<td><strong>" + esc(t.label) + "</strong></td>" +
        "<td>" + esc(t.desc) + "</td>" +
        "<td class='col-num'>" + fmtInt(t.prev30) + "</td>" +
        "<td class='col-num'>" + fmtInt(t.curr30) + "</td>" +
        "<td class='col-num'>" + chHtml + "</td>" +
        "<td class='col-num'>" + t.sharePct + "%</td>" +
      "</tr>";
    }).join("");
  }

  function renderFollowerGrowth() {
    const fg = DATA.followerGrowth;
    const note = document.getElementById("fg-note");
    const grid = document.getElementById("fg-window-grid");
    const tbody = document.getElementById("fg-tbody");
    const missing = document.getElementById("fg-missing");
    const expansion = document.getElementById("fg-expansion");
    const select = document.getElementById("fg-period");
    if (!fg) return;
    select.value = STATE.fgPeriod;

    grid.innerHTML = ["7", "30", "60", "90", "120"].map(function (d) {
      const ws = (fg.windowStatus || {})[d];
      const fv = filteredFollowerView(ws);
      const available = !!(ws && ws.available && fv.coveredCount > 0);
      let text = ws ? ws.note : "No dated baseline.";
      if (ws && ws.available) {
        text = available
          ? "Available from " + ws.baselineEt + " to " + ws.endEt + ". " + fv.coveredCount + " of " + fv.creatorCount + " filtered creators have both counts."
          : "Unavailable. No comparable dated follower counts for the filtered creators.";
      } else {
        text += " " + fv.creatorCount + " filtered creator" + (fv.creatorCount === 1 ? "" : "s") + " without comparable counts.";
      }
      return "<div class='fg-win-card" + (available ? " avail" : "") + "'>" +
        "<div class='fg-win-title'>" + d + " DAY FOLLOWER GROWTH</div>" +
        "<div class='fg-win-status'>" + (available ? "AVAILABLE" : "UNAVAILABLE") + "</div>" +
        "<div class='fg-win-note'>" + esc(text) + "</div>" +
      "</div>";
    }).join("");

    const sorted = function (list) {
      return (list || []).slice().sort(function (a, b) {
        if (STATE.fgSort === "pct") {
          const av = a.pctChange === null || a.pctChange === undefined ? -Infinity : a.pctChange;
          const bv = b.pctChange === null || b.pctChange === undefined ? -Infinity : b.pctChange;
          if (bv !== av) return bv - av;
        } else if (b.netNew !== a.netNew) return b.netNew - a.netNew;
        return a.handle.toLowerCase().localeCompare(b.handle.toLowerCase());
      });
    };
    const rowHtml = function (r, idx) {
      const cls = r.netNew > 0 ? "move-up" : (r.netNew < 0 ? "move-down" : "move-even");
      const sign = r.netNew > 0 ? "+" : "";
      const pct = r.pctChange === null || r.pctChange === undefined ? "N/A" : (r.pctChange > 0 ? "+" : "") + Number(r.pctChange).toFixed(2) + "%";
      return "<tr>" +
        "<td class='col-rank'><span class='rank-box" + (idx === 0 ? " r1" : "") + "'>" + (idx + 1) + "</span></td>" +
        "<td><strong>@" + esc(r.handle) + "</strong>" + (r.isOriginal50 ? "" : "<span class='tag-exp'>EXP</span>") + "</td>" +
        "<td>" + esc(r.category) + "</td>" +
        "<td class='col-num'>" + fmtInt(r.startFollowers) + "<div class='date-sub'>" + esc(r.startEt) + "</div></td>" +
        "<td class='col-num'>" + fmtInt(r.endFollowers) + "<div class='date-sub'>" + esc(r.endEt) + "</div></td>" +
        "<td class='col-num'><span class='move-badge " + cls + "'>" + sign + fmtInt(r.netNew) + "</span></td>" +
        "<td class='col-num'>" + pct + "</td>" +
      "</tr>";
    };

    let view = null;
    let label = "";
    if (STATE.fgPeriod === "actual") {
      if (fg.mainAvailable) {
        view = fg;
        label = "Actual available period: " + fg.startEt + " to " + fg.endEt + " (" + fg.lengthLabel + ").";
      }
      document.getElementById("fg-badge").textContent = fg.mainAvailable && fg.lengthLabel ? fg.lengthLabel.toUpperCase() : "UNAVAILABLE";
    } else {
      const ws = (fg.windowStatus || {})[STATE.fgPeriod];
      if (ws && ws.available) {
        view = ws;
        label = STATE.fgPeriod + " day follower growth: " + ws.baselineEt + " to " + ws.endEt + ". Separately captured creators use their own counts near these times, shown under each count.";
      }
      document.getElementById("fg-badge").textContent = STATE.fgPeriod + " DAY" + (view ? "" : " UNAVAILABLE");
    }

    if (view) view = filteredFollowerView(view);
    const selected = view || filteredFollowerView(null);
    const hasCounts = !!(view && selected.coveredCount > 0);
    if (view && !hasCounts) {
      document.getElementById("fg-badge").textContent = (STATE.fgPeriod === "actual" ? "" : STATE.fgPeriod + " DAY ") + "UNAVAILABLE";
    }
    const summaryItems = [
      ["FILTERED CREATORS", fmtInt(selected.creatorCount)],
      ["WITH BOTH COUNTS", selected.coveredCount + " / " + selected.creatorCount],
      ["NET NEW FOLLOWERS", hasCounts ? signedCount(selected.totalNetNew) : "UNAVAILABLE"],
      ["GAINED / LOST", hasCounts ? selected.gainedCount + " / " + selected.lostCount : "UNAVAILABLE"],
      ["UNCHANGED / MISSING COUNTS", (hasCounts ? String(selected.flatCount) : "N/A") + " / " + selected.missing.length]
    ];
    document.getElementById("fg-summary").innerHTML = summaryItems.map(function (item) {
      return "<div><div class='fg-summary-k'>" + esc(item[0]) + "</div><div class='fg-summary-v'>" + esc(item[1]) + "</div></div>";
    }).join("");

    const activeFilters = [];
    if (STATE.group !== "all") activeFilters.push(STATE.group === "original50" ? "Original 50" : "Expansion");
    if (STATE.category !== "all") activeFilters.push(STATE.category);
    if (STATE.category === "Sports" && STATE.sport !== "all") activeFilters.push(STATE.sport);
    if (STATE.category === "Sports" && STATE.role !== "all") activeFilters.push(STATE.role);
    if (STATE.followers !== "all") {
      const size = document.getElementById("followers-select");
      activeFilters.push(size.options[size.selectedIndex].textContent + " followers");
    }
    if (STATE.search) activeFilters.push("search: " + STATE.search);
    const selectionText = activeFilters.length ? "Showing: " + activeFilters.join(" | ") + ". " : "Showing all tracked creators. ";
    const missingText = " If a baseline or a later count is missing, follower growth is unavailable for that creator. ";

    if (view) {
      let context = "";
      const mainView = (fg.windowStatus || {})[STATE.window];
      const mainFiltered = filteredFollowerView(mainView);
      if (STATE.fgPeriod === "actual" && !(mainView && mainView.available && mainFiltered.coveredCount)) {
        context = STATE.window + " day follower growth is unavailable. Showing the actual period that was recorded. ";
      }
      note.textContent = selectionText + context + label + " " + view.coveredCount + " of " + view.creatorCount +
        " filtered creators covered (" + DATA.meta.totalTracked + " tracked overall). " +
        (hasCounts ? signedCount(view.totalNetNew) + " combined net new followers (" +
        view.gainedCount + " gained, " + view.lostCount + " lost, " + view.flatCount + " unchanged). " :
        "Follower growth is unavailable for this selection. ") + (fg.caveat || "") + missingText;
      const rows = sorted(view.rows);
      const shown = STATE.fgAll ? rows : rows.slice(0, 25);
      tbody.innerHTML = rows.length ? shown.map(rowHtml).join("") :
        "<tr><td colspan='7'><div class='empty-state'>" + (view.creatorCount ?
        "Unavailable. No filtered creator has comparable dated follower counts for this period." :
        "No tracked creators match the active creator filters.") + "</div></td></tr>";
      missing.innerHTML =
        (rows.length > 25 ? "<p>Showing " + shown.length + " of " + rows.length + " creators with comparable counts. <button type='button' class='ctrl-btn' id='fg-more'>" + (STATE.fgAll ? "Show top 25" : "Show all") + "</button></p>" : "") +
        ((view.missing || []).length ? "<details class='creator-list'><summary>" + view.missing.length + " creators without comparable counts</summary><p>" + view.missing.map(function (h) { return "@" + esc(h); }).join(", ") + "</p></details>" : "");
      const more = document.getElementById("fg-more");
      if (more) more.addEventListener("click", function () { STATE.fgAll = !STATE.fgAll; renderFollowerGrowth(); });
    } else {
      const ws = (fg.windowStatus || {})[STATE.fgPeriod];
      note.textContent = selectionText + (ws ? ws.note : ((fg.note || "Follower growth snapshots are not available yet."))) +
        " Unavailable for all " + selected.creatorCount + " filtered creators. " + (fg.caveat || "") + missingText;
      tbody.innerHTML = "<tr><td colspan='7'><div class='empty-state'>Unavailable. No comparable dated follower counts for this period.</div></td></tr>";
      missing.innerHTML = creatorListHtml("Show creators without comparable counts", selected.missing);
    }

    const er = (fg.expansionRows || []).filter(function (r) { return selected.allowed.has(r.handle); });
    const ew = (fg.expansionWaiting || []).filter(function (r) { return selected.allowed.has(r.handle); });
    if (er.length || ew.length) {
      let html = "<div class='subpanel'><h3>EXPANSION CREATORS SINCE THEIR FIRST FOLLOWER COUNT</h3>" +
        "<p class='panel-note'>Each expansion creator starts when first recorded. These individual periods differ, so they are listed separately from the shared period above and are not added to its summary. This list uses the same creator filters as the shared period.</p>";
      if (er.length) {
        html += "<div class='table-wrap'><table class='board-table'><thead><tr><th class='col-rank'>#</th><th>CREATOR</th><th>CATEGORY</th><th class='col-num'>START FOLLOWERS</th><th class='col-num'>END FOLLOWERS</th><th class='col-num'>NET NEW</th><th class='col-num'>% CHANGE</th></tr></thead><tbody>" +
          sorted(er).map(rowHtml).join("") + "</tbody></table></div>";
      }
      if (ew.length) {
        html += "<details class='creator-list' style='margin-top:10px'><summary>Growth unavailable for " + ew.length +
          " creators until a second dated count is recorded</summary><p>" +
          ew.map(function (e) {
            return "@" + esc(e.handle) + (e.followers !== null ? " (" + fmtInt(e.followers) + " on " + esc(e.capturedEt) + ")" : " (no dated count)");
          }).join(", ") + "</p></details>";
      }
      expansion.innerHTML = html + "</div>";
    } else {
      expansion.innerHTML = "";
    }
  }

  function renderMethodologyFooter() {
    const gc = DATA.meta.groupCoverage;
    document.getElementById("method-footer").textContent =
      "Point-in-time snapshot, does not update automatically yet | Window end: " + DATA.meta.anchorEndEt +
      " | " + (gc ? gc.captureSummary : "Posts captured: " + (DATA.meta.captureRangeEt || "Unavailable")) +
      " | Post coverage: " + (gc ? gc.coverageSummary : DATA.meta.coverageStartEt + " to " + DATA.meta.anchorEndEt) +
      (gc ? " | 120 day status: " + gc.status120Lines.join(" ") : "") +
      " | Main follower snapshot: " + (DATA.meta.followerSnapshotEt || "Unavailable") +
      " | Scope: " + DATA.meta.totalTracked + " creators tracked. Next milestone: " + DATA.meta.plannedCreators + " creators, on the way to " + DATA.meta.longTermCreators + ". Tracked creators, not all of X.";
  }

  initControls();
  renderAll();
})();
