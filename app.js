(function () {
  function fmtNum(n) {
    if (n === null || n === undefined || Number.isNaN(n)) return "N/A";
    return Number(n).toLocaleString("en-US");
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  async function fetchJson(path) {
    const res = await fetch(path);
    if (!res.ok) throw new Error("Could not load " + path);
    return res.json();
  }

  function renderHeaderMeta(meta) {
    const lu = document.getElementById("snapshot-time");
    const foot = document.getElementById("footer-meta");
    if (lu) lu.textContent = meta.snapshotLabel;
    const ms = document.getElementById("methods-snapshot");
    const ma = document.getElementById("methods-all");
    const mn = document.getElementById("methods-newer");
    if (ms) ms.textContent = meta.snapshotLabel;
    if (ma) ma.textContent = "all " + fmtNum(meta.trackedCreators) + " tracked";
    if (mn) mn.textContent = fmtNum(meta.newerCreatorsCount) + " newer";
    ["board-capture-time", "dir-capture-time", "prof-capture-time", "history-capture-time"].forEach(function(id) {
      var el = document.getElementById(id);
      if (el) el.textContent = meta.snapshotLabel;
    });
    if (foot) {
      foot.textContent =
        meta.tagline +
        " | " +
        fmtNum(meta.trackedCreators) +
        " tracked creators | " +
        fmtNum(meta.activePosts) +
        " active posts displayed";
    }
  }

  // PAGE 1: LEADERBOARDS
  async function initLeaderboards(meta) {
    const lbs = await fetchJson("./data/leaderboards.json");
    const kpiEl = document.getElementById("home-kpis");
    if (kpiEl) {
      kpiEl.innerHTML =
        '<div class="kpi-card"><div class="kpi-label">Tracked Creators</div><div class="kpi-value">' +
        fmtNum(meta.trackedCreators) +
        '</div><div class="kpi-note">Original ' +
        meta.original50Count +
        " plus " +
        meta.newerCreatorsCount +
        " added</div></div>" +
        '<div class="kpi-card"><div class="kpi-label">Active Posts Shown</div><div class="kpi-value">' +
        fmtNum(meta.activePosts) +
        '</div><div class="kpi-note">Original and quote posts only</div></div>' +
        '<div class="kpi-card"><div class="kpi-label">Snapshot</div><div class="kpi-value" style="font-size:20px;">' +
        esc(meta.lastUpdatedEt) +
        '</div><div class="kpi-note">Not refreshed automatically yet</div></div>' +
        '<div class="kpi-card"><div class="kpi-label">Long History</div><div class="kpi-value">120 day</div><div class="kpi-note">Original 50 since Aug 31, 2026</div></div>';
    }

    let currentWindow = "7";
    let currentBoard = "bookmarks_per_like";
    let currentCat = "ALL";

    const winBtns = document.getElementById("window-buttons");
    const boardBtns = document.getElementById("board-buttons");
    const catSelect = document.getElementById("category-filter");

    if (catSelect) {
      catSelect.innerHTML =
        '<option value="ALL">All categories (' + meta.categories.length + ")</option>" +
        meta.categories.map((c) => '<option value="' + esc(c) + '">' + esc(c) + "</option>").join("");
      catSelect.addEventListener("change", () => {
        currentCat = catSelect.value;
        renderBoard();
      });
    }

    function renderControls() {
      const winKeys = ["7", "30", "60", "90", "120"];
      winBtns.innerHTML = winKeys
        .map(
          (k) =>
            '<button type="button" class="btn secondary' +
            (k === currentWindow ? " active" : "") +
            '" data-win="' +
            k +
            '">' +
            esc(lbs[k].meta.label) +
            "</button>"
        )
        .join("");
      winBtns.querySelectorAll("button").forEach((b) => {
        b.addEventListener("click", () => {
          currentWindow = b.getAttribute("data-win");
          const availableBoards = Object.keys(lbs[currentWindow].boards);
          if (!availableBoards.includes(currentBoard)) {
            currentBoard = availableBoards[0];
          }
          renderControls();
          renderBoard();
        });
      });

      const boards = lbs[currentWindow].boards;
      boardBtns.innerHTML = Object.keys(boards)
        .map(
          (bk) =>
            '<button type="button" class="btn' +
            (bk === currentBoard ? " active" : "") +
            '" data-board="' +
            bk +
            '">' +
            esc(boards[bk].title) +
            "</button>"
        )
        .join("");
      boardBtns.querySelectorAll("button").forEach((b) => {
        b.addEventListener("click", () => {
          currentBoard = b.getAttribute("data-board");
          renderControls();
          renderBoard();
        });
      });
    }

    function renderBoard() {
      const wData = lbs[currentWindow];
      const board = wData.boards[currentBoard];
      document.getElementById("board-title").textContent = board.title + " (" + wData.meta.label + ")";
      document.getElementById("board-rule").textContent = board.rule + " | " + wData.meta.scopeNote;

      const notice = document.getElementById("window-notice");
      if (wData.meta.historyNote) {
        notice.style.display = "block";
        notice.textContent = wData.meta.scopeNote + ". " + wData.meta.historyNote + ".";
      } else {
        notice.style.display = "none";
      }

      const rows = board.rows.filter((r) => currentCat === "ALL" || r.category === currentCat);
      const top10 = rows.slice(0, 10);
      const maxVal = top10.length ? Math.max(...top10.map((r) => Math.max(0, Number(r.value) || 0)), 1) : 1;

      const chartEl = document.getElementById("board-chart");
      if (!top10.length) {
        chartEl.innerHTML = "<p>No qualifying posts in this category for this window.</p>";
      } else {
        chartEl.innerHTML = top10
          .map((r, i) => {
            const pct = Math.max(2, Math.round((Math.max(0, Number(r.value) || 0) / maxVal) * 100));
            return (
              '<div class="chart-row">' +
              '<div class="chart-rank' +
              (i === 0 ? " top1" : "") +
              '">' +
              (i + 1) +
              "</div>" +
              '<div class="chart-handle"><a href="./creators.html?handle=' +
              encodeURIComponent(r.handle.toLowerCase()) +
              '">@' +
              esc(r.handle) +
              "</a></div>" +
              '<div class="chart-track"><div class="chart-fill' +
              (i === 0 ? " top1" : "") +
              '" style="width:' +
              pct +
              '%"></div></div>' +
              '<div class="chart-val">' +
              esc(r.valueLabel) +
              "</div>" +
              "</div>"
            );
          })
          .join("");
      }

      const tbody = document.getElementById("board-tbody");
      tbody.innerHTML = rows
        .map(
          (r, i) =>
            "<tr>" +
            '<td class="num">' +
            (i + 1) +
            "</td>" +
            '<td><a href="./creators.html?handle=' +
            encodeURIComponent(r.handle.toLowerCase()) +
            '">@' +
            esc(r.handle) +
            "</a></td>" +
            "<td>" +
            esc(r.category) +
            "</td>" +
            '<td class="num">' +
            esc(r.valueLabel) +
            "</td>" +
            "<td>" +
            esc(r.sub) +
            "</td>" +
            '<td><a class="x-link" href="' +
            esc(r.url) +
            '" target="_blank" rel="noopener noreferrer">View on X</a></td>' +
            "</tr>"
        )
        .join("");
    }

    renderControls();
    renderBoard();
  }

  // PAGE 2: CREATORS DIRECTORY + PROFILE
  async function initCreators(meta) {
    const params = new URLSearchParams(window.location.search);
    const handleParam = (params.get("handle") || "").trim().toLowerCase();
    const dirPanel = document.getElementById("directory-panel");
    const profPanel = document.getElementById("profile-panel");

    if (handleParam) {
      dirPanel.style.display = "none";
      profPanel.style.display = "block";
      try {
        let c;
        if (meta.creatorShardLookup) {
          const first = handleParam.slice(0, 1);
          const shard = Object.prototype.hasOwnProperty.call(meta.creatorShardLookup, first) ? meta.creatorShardLookup[first] : "other";
          const records = await fetchJson("./data/creators-" + encodeURIComponent(shard) + ".json");
          if (!Object.prototype.hasOwnProperty.call(records, handleParam)) throw new Error("Creator not found");
          c = records[handleParam];
        } else {
          c = await fetchJson("./data/creators/" + encodeURIComponent(handleParam) + ".json");
        }
        renderCreatorProfile(c);
      } catch (e) {
        profPanel.innerHTML =
          '<div class="panel"><h2>Creator not found</h2><p>This handle is not on the active display list.</p><p><a href="./creators.html">Back to all creators</a></p></div>';
      }
      return;
    }

    dirPanel.style.display = "block";
    profPanel.style.display = "none";

    const index = await fetchJson("./data/creators-index.json");
    const searchEl = document.getElementById("creator-search");
    const catEl = document.getElementById("creator-cat");
    const sortEl = document.getElementById("creator-sort");
    const countEl = document.getElementById("creator-count");
    const tbody = document.getElementById("creators-tbody");

    catEl.innerHTML =
      '<option value="ALL">All categories</option>' +
      meta.categories.map((c) => '<option value="' + esc(c) + '">' + esc(c) + "</option>").join("");

    function renderDir() {
      const q = (searchEl.value || "").trim().toLowerCase().replace(/^@/, "");
      const cat = catEl.value;
      const sortBy = sortEl.value;
      let list = index.filter((c) => {
        if (cat !== "ALL" && c.category !== cat) return false;
        if (q && !c.slug.includes(q) && !c.category.toLowerCase().includes(q)) return false;
        return true;
      });
      list.sort((a, b) => {
        if (sortBy === "handle") return a.slug.localeCompare(b.slug);
        return (Number(b[sortBy]) || -999999999) - (Number(a[sortBy]) || -999999999);
      });
      countEl.textContent = "Showing " + fmtNum(list.length) + " of " + fmtNum(index.length) + " tracked creators";
      tbody.innerHTML = list
        .slice(0, 150)
        .map((c) => {
          const netTxt =
            c.followerNet === null || c.followerNet === undefined
              ? "N/A"
              : (c.followerNet >= 0 ? "+" : "") + fmtNum(c.followerNet);
          return (
            "<tr>" +
            '<td><a href="./creators.html?handle=' +
            encodeURIComponent(c.slug) +
            '">@' +
            esc(c.handle) +
            "</a></td>" +
            "<td>" +
            esc(c.category) +
            "</td>" +
            "<td>" +
            esc(c.historyStart) +
            "</td>" +
            '<td class="num">' +
            fmtNum(c.followers) +
            "</td>" +
            '<td class="num">' +
            esc(netTxt) +
            "</td>" +
            '<td class="num">' +
            fmtNum(c.posts7d) +
            "</td>" +
            '<td class="num">' +
            fmtNum(c.bookmarks7d) +
            "</td>" +
            '<td class="num">' +
            fmtNum(c.medianLikes7d) +
            "</td>" +
            "</tr>"
          );
        })
        .join("");
    }

    searchEl.addEventListener("input", renderDir);
    catEl.addEventListener("change", renderDir);
    sortEl.addEventListener("change", renderDir);
    renderDir();
  }

  function renderCreatorProfile(c) {
    document.getElementById("prof-handle").textContent = "@" + c.handle;
    document.getElementById("prof-sub").textContent =
      c.category + " | History starts " + c.historyStart + " | " + fmtNum(c.totalActivePosts) + " active posts stored";
    const xBtn = document.getElementById("prof-x-link");
    xBtn.href = "https://x.com/" + c.handle;

    let activeWin = "7";
    const winWrap = document.getElementById("prof-window-btns");
    const winKpis = document.getElementById("prof-window-kpis");

    function drawWin() {
      const keys = ["7", "30", "60", "90", "120"];
      winWrap.innerHTML = keys
        .map(
          (k) =>
            '<button type="button" class="btn secondary' +
            (k === activeWin ? " active" : "") +
            '" data-w="' +
            k +
            '">' +
            k +
            " day</button>"
        )
        .join("");
      winWrap.querySelectorAll("button").forEach((b) => {
        b.addEventListener("click", () => {
          activeWin = b.getAttribute("data-w");
          drawWin();
        });
      });

      const w = c.windows[activeWin];
      if (!w || !w.available) {
        winKpis.innerHTML =
          '<div class="notice-bar">' +
          esc((w && w.note) || "History starts " + c.historyStart) +
          ". Switch to 7 day to view full metrics for this creator.</div>";
        return;
      }

      winKpis.innerHTML =
        '<div class="kpi-grid">' +
        '<div class="kpi-card"><div class="kpi-label">Posts (' +
        w.days +
        ' day)</div><div class="kpi-value">' +
        fmtNum(w.posts) +
        '</div><div class="kpi-note">Active original and quote posts</div></div>' +
        '<div class="kpi-card"><div class="kpi-label">Total Bookmarks</div><div class="kpi-value">' +
        fmtNum(w.totalBookmarks) +
        '</div><div class="kpi-note">Median ' +
        fmtNum(w.medianBookmarks) +
        " per post</div></div>" +
        '<div class="kpi-card"><div class="kpi-label">Total Likes</div><div class="kpi-value">' +
        fmtNum(w.totalLikes) +
        '</div><div class="kpi-note">Median ' +
        fmtNum(w.medianLikes) +
        " per post</div></div>" +
        '<div class="kpi-card"><div class="kpi-label">Total Views</div><div class="kpi-value">' +
        fmtNum(w.totalViews) +
        '</div><div class="kpi-note">Median ' +
        fmtNum(w.medianViews) +
        " per post</div></div>" +
        "</div>";
    }
    drawWin();

    // Follower trend
    const fEl = document.getElementById("prof-followers");
    const netLabel =
      c.followerNet === null || c.followerNet === undefined
        ? "No baseline comparison yet"
        : (c.followerNet >= 0 ? "+" : "") + fmtNum(c.followerNet) + " since " + (c.followerBaseLabel || "baseline");
    const pts = c.followerTrend || [];
    const minF = pts.length ? Math.min(...pts.map((p) => p.followers)) : 0;
    const maxF = pts.length ? Math.max(...pts.map((p) => p.followers)) : 1;
    const span = Math.max(1, maxF - minF);

    fEl.innerHTML =
      "<p><strong>Latest: " +
      fmtNum(c.followers) +
      "</strong> (" +
      esc(netLabel) +
      ")</p>" +
      '<div class="trend-bars">' +
      pts
        .map((p) => {
          const pct = pts.length === 1 ? 100 : Math.max(12, Math.round(((p.followers - minF) / span) * 88) + 12);
          return (
            '<div class="trend-row">' +
            "<div>" +
            esc(p.date) +
            "</div>" +
            '<div class="chart-track"><div class="chart-fill" style="width:' +
            pct +
            '%"></div></div>' +
            '<div class="chart-val">' +
            fmtNum(p.followers) +
            "</div>" +
            "</div>"
          );
        })
        .join("") +
      "</div>";

    // Best posts
    const bEl = document.getElementById("prof-best");
    bEl.innerHTML = (c.bestPosts || [])
      .map(
        (p) =>
          '<div class="best-card">' +
          '<div class="tag highlight">' +
          esc(p.badge) +
          "</div>" +
          '<p style="margin:8px 0 4px;font-weight:800;">' +
          esc(p.dateEt) +
          " (" +
          esc(p.type) +
          ")</p>" +
          '<p style="margin:0 0 8px;font-size:13px;">' +
          fmtNum(p.bookmarks) +
          " bookmarks, " +
          fmtNum(p.likes) +
          " likes, " +
          fmtNum(p.views) +
          " views (" +
          esc(p.bookmarksPerLikePct) +
          "% bookmarks per like)</p>" +
          '<a class="x-link" href="' +
          esc(p.url) +
          '" target="_blank" rel="noopener noreferrer">View on X</a>' +
          "</div>"
      )
      .join("");

    // Posts history table
    const pTbody = document.getElementById("prof-posts-tbody");
    pTbody.innerHTML = (c.posts || [])
      .map(
        (p) =>
          "<tr>" +
          "<td>" +
          esc(p.createdEt) +
          "</td>" +
          "<td>" +
          esc(p.type) +
          "</td>" +
          '<td class="num">' +
          fmtNum(p.bookmarks) +
          "</td>" +
          '<td class="num">' +
          fmtNum(p.likes) +
          "</td>" +
          '<td class="num">' +
          fmtNum(p.views) +
          "</td>" +
          '<td class="num">' +
          fmtNum(p.replies) +
          "</td>" +
          '<td class="num">' +
          fmtNum(p.quotes) +
          "</td>" +
          '<td class="num">' +
          esc(p.bookmarksPerLikePct) +
          "%</td>" +
          '<td><a class="x-link" href="' +
          esc(p.url) +
          '" target="_blank" rel="noopener noreferrer">View on X</a></td>' +
          "</tr>"
      )
      .join("");
  }

  // PAGE 3: HISTORY
  async function initHistory() {
    const h = await fetchJson("./data/history.json");
    const snaps = h.snapshots || [];
    const maxCreators = Math.max(...snaps.map((s) => s.trackedCreators || 0), 1);

    const chartEl = document.getElementById("history-chart");
    chartEl.innerHTML = snaps
      .map(
        (s) =>
          '<div class="chart-row">' +
          '<div class="chart-rank">' +
          esc(s.date.slice(5)) +
          "</div>" +
          '<div class="chart-handle">' +
          fmtNum(s.trackedCreators) +
          " creators</div>" +
          '<div class="chart-track"><div class="chart-fill' +
          (s.trackedCreators === maxCreators ? " top1" : "") +
          '" style="width:' +
          Math.max(4, Math.round((s.trackedCreators / maxCreators) * 100)) +
          '%"></div></div>' +
          '<div class="chart-val">' +
          fmtNum(s.snapshotPosts) +
          " posts</div>" +
          "</div>"
      )
      .join("");

    const tbody = document.getElementById("history-tbody");
    tbody.innerHTML = snaps
      .slice()
      .reverse()
      .map(
        (s) =>
          "<tr>" +
          "<td><strong>" +
          esc(s.date) +
          "</strong></td>" +
          "<td>" +
          esc(s.capturedEt) +
          "</td>" +
          '<td class="num">' +
          fmtNum(s.trackedCreators) +
          "</td>" +
          '<td class="num">' +
          fmtNum(s.snapshotPosts) +
          "</td>" +
          '<td class="num">' +
          fmtNum(s.totalBookmarks) +
          "</td>" +
          '<td class="num">' +
          fmtNum(s.totalLikes) +
          "</td>" +
          "<td>" +
          (s.topCreator && s.topCreator !== "Not recorded"
            ? '<a href="./creators.html?handle=' +
              encodeURIComponent(s.topCreator.toLowerCase()) +
              '">@' +
              esc(s.topCreator) +
              "</a> (" +
              esc(s.topMetric) +
              ")"
            : esc(s.topMetric)) +
          "</td>" +
          "</tr>"
      )
      .join("");
  }

  async function boot() {
    try {
      const meta = await fetchJson("./data/meta.json");
      renderHeaderMeta(meta);
      const page = document.body.getAttribute("data-page");
      if (page === "leaderboards") await initLeaderboards(meta);
      if (page === "creators") await initCreators(meta);
      if (page === "history") await initHistory();
    } catch (err) {
      const el = document.getElementById("app-error");
      if (el) {
        el.style.display = "block";
        el.textContent = "Error loading data: " + err.message;
      }
    }
  }

  document.addEventListener("DOMContentLoaded", boot);
})();
