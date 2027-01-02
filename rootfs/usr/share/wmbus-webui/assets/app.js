(() => {
  const app = document.getElementById("app");

  const navItems = [
    ["dashboard", "nav_dashboard", "dashboard"],
    ["meters", "nav_meters", "meters"],
    ["discover", "nav_discover", "discover"],
    // Legacy SEARCH mode hidden from nav — its main use-case (find your meter
    // by matching expected m³) is now covered by the Discover page's
    // "Filter by value" input + always-on parallel LISTEN. searchPage()
    // function and backend search-control endpoint remain available via
    // direct URL hash (#search) for advanced users who set it up before.
    // ["search", "nav_search", "discover"],
    ["logs", "nav_logs", "logs"],
    ["esp-logs", "nav_esp_logs", "esp-logs"],
    ["radio-env", "nav_radio_env", "radio-env"],
    ["spectrum", "nav_spectrum", "spectrum"],
    ["diagnostics", "nav_diagnostics", "diagnostics"],
    ["esp-yaml", "nav_esp_yaml", "esp-yaml"],
    ["settings", "nav_settings", "settings"],
    ["about", "nav_about", "about"],
  ];

  // Menu icons: own outline paths on a 24x24 grid, drawn with currentColor so
  // they follow the colour of the menu entry. Keys match the third navItems field.
  const NAV_ICONS = {
    dashboard: '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
    meters: '<path d="M4.5 17a7.5 7.5 0 1 1 15 0"/><path d="M12 17l3.5-4.5"/><path d="M4 20.5h16"/>',
    discover: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>',
    mbus: '<path d="M9 3v4M15 3v4"/><path d="M6 7h12v4a6 6 0 0 1-12 0z"/><path d="M12 17v4"/>',
    logs: '<path d="M5 6h14M5 10h14M5 14h14M5 18h9"/>',
    "esp-logs": '<rect x="5" y="6" width="14" height="12" rx="1.5"/><path d="M8.5 10h7M8.5 14h5"/><path d="M2.5 9.5H5M2.5 14.5H5M19 9.5h2.5M19 14.5h2.5"/>',
    "radio-env": '<circle cx="12" cy="12" r="1.5"/><path d="M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7M5.5 5.5a9 9 0 0 0 0 13M18.5 5.5a9 9 0 0 1 0 13"/>',
    spectrum: '<path d="M3 20h18"/><path d="M4 17l2.5-3 2 1.5L11 8l2 6 2-3 2 2 3-4"/>',
    diagnostics: '<rect x="6" y="6" width="12" height="12" rx="1.5"/><rect x="10" y="10" width="4" height="4"/><path d="M9.5 3v3M14.5 3v3M9.5 18v3M14.5 18v3M3 9.5h3M3 14.5h3M18 9.5h3M18 14.5h3"/>',
    drivers: '<path d="M9 7l-5 5 5 5M15 7l5 5-5 5"/>',
    "esp-yaml": '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4"/><path d="M10.5 12l-2 2 2 2M14.5 12l2 2-2 2"/>',
    settings: '<path d="M18.6 9.6 L21.3 10.2 L21.3 13.8 L18.6 14.4 L18.3 15.0 L19.9 17.3 L17.3 19.9 L15.0 18.3 L14.4 18.6 L13.8 21.3 L10.2 21.3 L9.6 18.6 L9.0 18.3 L6.7 19.9 L4.1 17.3 L5.7 15.0 L5.4 14.4 L2.7 13.8 L2.7 10.2 L5.4 9.6 L5.7 9.0 L4.1 6.7 L6.7 4.1 L9.0 5.7 L9.6 5.4 L10.2 2.7 L13.8 2.7 L14.4 5.4 L15.0 5.7 L17.3 4.1 L19.9 6.7 L18.3 9.0Z" stroke-linejoin="round"/><circle cx="12" cy="12" r="3"/>',
    about: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>',
  };

  function navIcon(key) {
    const body = NAV_ICONS[key] || "";
    return `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
  }

  // Wired M-Bus is behind two independent gates: this one only shows the tab,
  // the switch inside it actually starts the engine. Users without a bus see
  // no change at all. The hash route is guarded too — hiding a nav entry while
  // #/mbus still opens the page would make the gate decorative.
  function mbusTabVisible() {
    // The flag has to come from the main payload, not from state.mbus: that one
    // is fetched only when the tab is opened, so relying on it alone made the
    // tab permanently invisible - it could never be reached to load its own
    // visibility. api/app carries mbus_tab_visible for exactly this reason.
    if (state.mbus && typeof state.mbus.tab_visible === "boolean") {
      return state.mbus.tab_visible;
    }
    return Boolean(state.data?.mbus_tab_visible);
  }

  // External drivers (.xmq): the tab exists only with custom_drivers_enabled,
  // and the route is gated the same way as #mbus.
  function driversTabVisible() {
    return Boolean(state.data?.custom_drivers_enabled);
  }

  function visibleNavItems() {
    const mbus = mbusTabVisible();
    const drivers = driversTabVisible();
    if (!mbus && !drivers) return navItems;
    const out = [];
    for (const item of navItems) {
      if (mbus && item[0] === "logs") out.push(["mbus", "nav_mbus", "mbus"]);
      if (drivers && item[0] === "settings") out.push(["drivers", "nav_drivers", "drivers"]);
      out.push(item);
    }
    return out;
  }

  const textAliases = {
    webui_language: "show",
    webui_restart: "restart_addon",
    webui_updated: "updated_label",
    webui_online: "online_label",
    webui_raw_input: "raw_telegrams_received",
    webui_recent_meters: "configured_meters",
    webui_top_candidates: "best_candidate",
    webui_no_meters: "no_configured_meters_yet",
    webui_no_candidates: "no_candidates_yet",
    webui_no_events: "no_events_yet",
    webui_id: "id_label",
    webui_name: "meter_name_label",
    webui_value: "value_label",
    webui_last_seen: "last_telegram",
    webui_add: "add_meter",
    webui_remove: "delete",
    webui_stop: "save_disable_search",
    webui_search_cache: "candidates_for_search_label",
    webui_matches: "search_matches",
    webui_runtime_events: "recent_events_title",
    webui_diagnostics: "esp_diag_title",
    webui_suggestion: "esp_suggestion_title",
    webui_boot: "esp_boot_title",
    webui_esp_events: "esp_events_title",
    webui_search_mode: "search_config",
    webui_options_snapshot: "json_preview",
    webui_data_path: "runtime_files",
    webui_add_meter: "add_meter",
    webui_meter_name: "meter_name_label",
    webui_aes_key: "aes_key_label",
    webui_cancel: "cancel_label",
  };

  // Candidate table order, clickable column headers like a spreadsheet. The
  // default is by ID: the backend order follows the newest telegram, so with
  // live updates the rows kept moving under the reader. Persisted per browser.
  const LS_CAND_SORT_KEY = "wmbus.candidateSort";
  const CAND_SORT_KEYS = ["id", "last_seen", "seen_15m", "seen_60m", "rssi"];
  function loadCandidateSort() {
    try {
      const v = JSON.parse(window.localStorage.getItem(LS_CAND_SORT_KEY) || "null");
      if (v && CAND_SORT_KEYS.includes(v.key) && (v.dir === 1 || v.dir === -1)) return v;
    } catch (_) {}
    return {key: "id", dir: 1};
  }
  function saveCandidateSort(v) {
    try { window.localStorage.setItem(LS_CAND_SORT_KEY, JSON.stringify(v)); } catch (_) {}
  }

  // Skins: dark (default), light, auto (follows the system) and contrast. The
  // choice is kept per browser; index.html applies it before the first paint
  // and this code keeps it in sync afterwards. Only light and contrast have a
  // block in app.css, auto resolves to light or to the default dark one.
  const LS_THEME_KEY = "wmbus-webui-theme";
  const THEME_MODES = ["dark", "light", "auto", "contrast"];
  function loadThemeMode() {
    try {
      const v = window.localStorage.getItem(LS_THEME_KEY);
      if (THEME_MODES.includes(v)) return v;
    } catch (_) {}
    return "dark";
  }
  function systemPrefersLight() {
    try { return window.matchMedia("(prefers-color-scheme: light)").matches; } catch (_) { return false; }
  }
  function applyTheme(mode) {
    const theme = mode === "auto" ? (systemPrefersLight() ? "light" : "dark") : mode;
    document.documentElement.setAttribute("data-theme", theme === "light" || theme === "contrast" ? theme : "dark");
  }
  function setThemeMode(mode) {
    if (!THEME_MODES.includes(mode)) mode = "dark";
    try { window.localStorage.setItem(LS_THEME_KEY, mode); } catch (_) {}
    applyTheme(mode);
    render();
  }
  window.__setTheme = setThemeMode;
  try {
    const themeQuery = window.matchMedia("(prefers-color-scheme: light)");
    const onSystemTheme = () => {
      if (loadThemeMode() !== "auto") return;
      applyTheme("auto");
      render();
    };
    if (themeQuery.addEventListener) themeQuery.addEventListener("change", onSystemTheme);
    else if (themeQuery.addListener) themeQuery.addListener(onSystemTheme);
  } catch (_) {}
  applyTheme(loadThemeMode());

  const state = {
    route: currentRoute(),
    data: null,
    loading: true,
    error: "",
    modal: null,
    // Per-driver field catalog from api/driver-fields, keyed by lowercase
    // driver name: {loading, fields:[{name, description}], error}.
    driverFields: {},
    // Candidate "export for issue report" modal: {id, loading, report, error}.
    reportModal: null,
    // Wired M-Bus panel payload from api/mbus (ports, meters, access state).
    // null = not fetched yet; fetched lazily when the tab is opened.
    mbus: null,
    mbusLoading: false,
    // Drivers tab (api/drivers): null = not fetched yet. xdrvBusy while an
    // upload or a removal runs.
    xdrv: null,
    xdrvLoading: false,
    xdrvBusy: false,
    // Board YAML generator (api/esp-yaml): catalog, the form, the last result.
    ey: null,
    eyLoading: false,
    eyForm: null,
    eyResult: null,
    eyBusy: false,
    // "Save to ESPHome": what the last attempt returned, null = none yet.
    eySaved: null,
    xdrvNotNda: false,
    // api/drivers/matches: with trial decodes for the Drivers tab, and the
    // id -> driver names map (refreshed once a minute) for the RX pills.
    xdrvMatches: null,
    xdrvMatchesLoading: false,
    xdrvMatchIds: null,
    // Result of the last 0xFE bus probe: {state, reply_hex}.
    mbusProbe: null,
    // Driver catalog (assets/drivers.json, baked at image build time from the
    // pinned wmbusmeters sources). null = not fetched yet; [] = fetch failed.
    drivers: null,
    // "Change driver" modal for an already-configured meter: {id, driver}.
    editModal: null,
    // Discovery Doctor modal: {loading} | {error} | {data}.
    doctorModal: null,
    toast: null,
    liveConnected: false,
    mediaFilter: "all",
    // Panel flow diagram: which meter or board is highlighted (hover, or a
    // tap that pins it on a phone). {kind: "meter", id, boards} | {kind:
    // "board", name} | null.
    flowFocus: null,
    flowPinned: false,
    // Drill-down workspace when a pipeline node is clicked. null = no drill-down.
    workspace: null,  // "esp" | "mqtt" | "wmbus" | "ha" | null
    // IDs ticked for bulk removal in the configured-meters panel. Persisted in
    // state so the selection survives the polling re-render (morphdom).
    selectedRemoval: new Set(),
    // Meter ids with the "published fields" row expanded on the meters view.
    expandedMeterFields: new Set(),
    // Live logs from api/live-log, polled only while their page is open:
    // esp = the boards' ESPHome log, wmbusmeters = the decoder's output.
    liveLog: {esp: {rows: []}, wmbusmeters: {rows: []}},
    liveLogNode: "all",      // ESPHome log: node filter
    liveLogLevel: "all",     // ESPHome log: "all" | "warn" (W and E only)
    logsTab: "events",       // LOGS page: "events" | "wmbusmeters"
    // Meter ids whose per-board reception list is expanded (compact column).
    expandedReception: new Set(),
    // Candidate ids with the secondary actions (Ignore, Report, Cancel
    // preview) unfolded behind "⋯".
    expandedActions: new Set(),
    // wmbusmeters log: keys of the JSON lines shown in full.
    expandedLogLines: new Set(),
    candidateSort: loadCandidateSort(),
  };

  let liveLogTimer = null;

  function liveLogSourceForRoute() {
    if (state.route === "esp-logs") return "esp";
    if (state.route === "logs" && state.logsTab === "wmbusmeters") return "wmbusmeters";
    return "";
  }

  async function loadLiveLog(source) {
    const log = state.liveLog[source];
    if (log.busy) return;
    log.busy = true;
    try {
      const response = await fetch(`api/live-log?source=${source}&limit=400`, {cache: "no-store"});
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json();
      state.liveLog[source] = {rows: asArray(payload.rows), available: payload.available !== false, loaded: true};
    } catch (error) {
      state.liveLog[source] = {rows: log.rows || [], available: true, loaded: true, error: String(error.message || error)};
    }
    scheduleRender();
  }

  // Called from renderRoute: starts a 3 s poll for the log of the open page
  // and stops it once no log page is open.
  function ensureLiveLogPolling() {
    const source = liveLogSourceForRoute();
    if (!source) {
      if (liveLogTimer) window.clearInterval(liveLogTimer);
      liveLogTimer = null;
      return;
    }
    if (!state.liveLog[source].loaded) loadLiveLog(source);
    if (!liveLogTimer) {
      liveLogTimer = window.setInterval(() => {
        const current = liveLogSourceForRoute();
        if (current) loadLiveLog(current);
        else ensureLiveLogPolling();
      }, 3000);
    }
  }

  let liveSource = null;
  let liveLang = "";
  let liveRenderTimer = null;
  let liveRenderDeferred = false;

  // Debounced render for SSE live updates — coalesces rapid events into one
  // DOM patch. 150ms is enough to batch bursts without feeling sluggish.
  //
  // Hover guard: live updates re-sort table rows, so a row could move under
  // the user's cursor between aiming and clicking — confirmed in the wild as
  // 'Preview canceled' events fired by clicks aimed at the report button.
  // While the pointer is over a table (and no modal is open), the live
  // re-render is held; it fires when the pointer leaves the table (the
  // mouseover listener below) or on the next live tick after that. Renders
  // triggered directly by user actions (render() calls) are not gated.
  //
  // Selection guard: a patch of the log rows drops a text selection, so a line
  // could not be copied while frames kept arriving. The hold lasts as long as
  // something in a log stays selected (the selectionchange listener below).
  function logSelectionActive() {
    const selection = window.getSelection ? window.getSelection() : null;
    if (!selection || selection.isCollapsed || !selection.anchorNode) return false;
    const node = selection.anchorNode;
    const element = node.nodeType === 1 ? node : node.parentElement;
    return !!(element && element.closest(".live-log"));
  }

  function liveRenderHold() {
    if (logSelectionActive()) return "selection";
    if (document.querySelector(".table-wrap:hover, .table-scroll-top:hover")
        && !state.modal && !state.reportModal && !state.editModal) return "hover";
    return "";
  }

  function scheduleRender() {
    if (liveRenderTimer) return;
    liveRenderTimer = window.setTimeout(() => {
      liveRenderTimer = null;
      const hold = liveRenderHold();
      if (hold) {
        liveRenderDeferred = true;
        showLivePaused(hold);
        return;
      }
      liveRenderDeferred = false;
      render();
    }, 150);
  }

  // The held render is invisible otherwise: an expanded panel under the
  // pointer (a meter's Fields) simply stops updating, which a user reported
  // as a bug. A small badge outside #app (morphdom never touches it) says so.
  function showLivePaused(reason) {
    let el = document.getElementById("live-paused");
    if (!reason) {
      if (el) el.hidden = true;
      return;
    }
    if (!el) {
      el = document.createElement("div");
      el.id = "live-paused";
      el.className = "live-paused";
      document.body.appendChild(el);
    }
    el.textContent = reason === "selection"
      ? `⏸ ${t("live_paused_selection", "Live updates paused while log text is selected")}`
      : `⏸ ${t("live_paused_hover", "Live updates paused while the pointer is over a table")}`;
    el.hidden = false;
  }

  function resumeHeldRender() {
    if (liveRenderDeferred && !liveRenderHold()) {
      liveRenderDeferred = false;
      showLivePaused(false);
      scheduleRender();
    }
  }
  document.addEventListener("mouseover", resumeHeldRender);
  document.addEventListener("selectionchange", resumeHeldRender);

  function currentRoute() {
    const hash = window.location.hash.replace(/^#\/?/, "");
    const route = hash.split("?")[0].trim();
    return route || "dashboard";
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  function t(key, fallback = key, replacements = {}) {
    const dict = state.data?.i18n?.text || {};
    const text = dict[key] || dict[textAliases[key]] || fallback;
    return Object.entries(replacements).reduce(
      (acc, [name, value]) => acc.replaceAll(`{${name}}`, String(value)),
      text,
    );
  }

  function asArray(value) {
    return Array.isArray(value) ? value : [];
  }

  function meterIdFromRawHex(hexValue) {
    const hex = String(hexValue || "").toUpperCase();
    if (!/^[0-9A-F]+$/.test(hex)) return "";
    if (hex.length < 22 || hex.length % 2 !== 0) return "";
    const lengthField = Number.parseInt(hex.slice(0, 2), 16);
    if (!Number.isFinite(lengthField) || lengthField !== (hex.length / 2) - 1) return "";
    // wMBus A-field stores the 4-byte meter ID little-endian after L/C/M-field.
    const idLe = hex.slice(8, 16);
    return `${idLe.slice(6, 8)}${idLe.slice(4, 6)}${idLe.slice(2, 4)}${idLe.slice(0, 2)}`;
  }

  function normalizeMeterId(value) {
    let mid = String(value || "").replace(/\s+/g, "").toUpperCase();
    if (mid.startsWith("0X")) mid = mid.slice(2);
    if (!/^[0-9A-F]+$/.test(mid)) return "";
    if (mid.length > 8) return meterIdFromRawHex(mid);
    return mid.length < 8 ? mid.padStart(8, "0") : mid;
  }

  // ── Media classification ──────────────────────────────────────────────────
  // Works for both candidates (type = wmbusmeters type string like
  // "Warm Water (30°C-90°C) meter (0x06)") and meters (media = wmbusmeters
  // media field like "warm_water").
  function mediaClass(typeOrMedia, driver) {
    const s = ((typeOrMedia || "") + " " + (driver || "")).toLowerCase();
    if (s.includes("electric"))                           return "electricity";
    if (s.includes("warm_water") || s.includes("warm water") || s.includes("hot water")) return "warm_water";
    if (s.includes("heat") || s.includes("caloric") || s.includes("cooling")) return "heat";
    if (s.includes("water"))                              return "water";
    return "other";
  }

  // Returns {icon, color, bg, mc}.
  // Emoji like 💧 ignore CSS color — warm_water vs water is distinguished
  // by the background circle colour (orange vs blue).
  function mediaIcon(typeOrMedia, driver) {
    const mc = mediaClass(typeOrMedia, driver);
    const icon  = {electricity:"⚡", heat:"🔥", warm_water:"🚱", water:"🚰", other:"·"}[mc] || "·";
    const color = {electricity:"var(--medium-electricity)", heat:"var(--medium-heat)", warm_water:"var(--medium-warm-water)", water:"var(--medium-water)", other:"var(--muted)"}[mc] || "var(--muted)";
    return {icon, color, mc};
  }

  // Render medium icon — just the emoji, no background circle.
  function mediaIconHtml(typeOrMedia, driver) {
    const {icon} = mediaIcon(typeOrMedia, driver);
    return `<span style="font-size:16px;vertical-align:middle;">${icon}</span>`;
  }

  // Filter chip bar — renders pill buttons; active one gets .active class.
  function filterChips() {
    const active = state.mediaFilter || "all";
    const filters = [
      ["all",         t("filter_all",         "Wszystkie")],
      ["water",       t("media_water",         "Woda")],
      ["electricity", t("media_electricity",   "Electricity")],
      ["heat",        t("media_heat",          "Heat")],
      ["warm_water",  t("media_warm_water",    "Warm water")],
      ["other",       t("media_other",         "Inne")],
    ];
    const chips = filters.map(([key, label]) =>
      `<span class="filter${key === active ? " active" : ""}" data-action="media-filter" data-filter="${key}" style="cursor:pointer;">${escapeHtml(label)}</span>`
    ).join("");
    return `<div class="filters"><span style="color:var(--text-soft);font-size:12px;">${escapeHtml(t("show", "Show:"))}</span> ${chips}</div>`;
  }

  // Filter array rows by current mediaFilter; typeField is the row property
  // that holds the wmbusmeters type/media string.
  function applyMediaFilter(rows, typeField = "type") {
    const active = state.mediaFilter || "all";
    if (active === "all") return rows;
    return rows.filter(r => mediaClass(r[typeField] || r.media || "", r.driver || "") === active);
  }

  // ── #2 Unit mapping ──────────────────────────────────────────────────────
  // Maps wmbusmeters value_key suffix → display unit string.
  // Longest suffixes checked first to avoid false matches (_kwh before _kw).
  function unitFromKey(valueKey) {
    const k = (valueKey || "").toLowerCase();
    if (k.endsWith("_kvarh"))   return "kVARh";
    if (k.endsWith("_kvah"))    return "kVAh";
    if (k.endsWith("_m3c"))     return "m³°C";
    if (k.endsWith("_m3ch"))    return "m³°C/h";
    if (k.endsWith("_m3h"))     return "m³/h";
    if (k.endsWith("_mjh"))     return "MJ/h";
    if (k.endsWith("_kvar"))    return "kVAR";
    if (k.endsWith("_kva"))     return "kVA";
    if (k.endsWith("_kwh"))     return "kWh";
    if (k.endsWith("_kw"))      return "kW";
    if (k.endsWith("_wh"))      return "Wh";
    if (k.endsWith("_lh"))      return "l/h";
    if (k.endsWith("_jh"))      return "J/h";
    if (k.endsWith("_gj"))      return "GJ";
    if (k.endsWith("_mj"))      return "MJ";
    if (k.endsWith("_dbm"))     return "dBm";
    if (k.endsWith("_hca"))     return "hca";
    if (k.endsWith("_pct"))     return "%";
    if (k.endsWith("_ppm"))     return "ppm";
    if (k.endsWith("_rh"))      return "RH%";
    if (k.endsWith("_hz"))      return "Hz";
    if (k.endsWith("_bar"))     return "bar";
    if (k.endsWith("_pa"))      return "Pa";
    if (k.endsWith("_m3"))      return "m³";
    if (k.endsWith("_mol"))     return "mol";
    if (k.endsWith("_min"))     return "min";
    if (k.endsWith("_rad"))     return "rad";
    if (k.endsWith("_deg"))     return "°";
    if (k.endsWith("_counter")) return "cnt";
    if (k.endsWith("_factor"))  return "×";
    if (k.endsWith("_nr"))      return "nr";
    if (k.endsWith("_kg"))      return "kg";
    if (k.endsWith("_cd"))      return "cd";
    if (k.endsWith("_w"))       return "W";
    if (k.endsWith("_v"))       return "V";
    if (k.endsWith("_a"))       return "A";
    if (k.endsWith("_k"))       return "K";
    if (k.endsWith("_c"))       return "°C";
    if (k.endsWith("_f"))       return "°F";
    if (k.endsWith("_l"))       return "l";
    if (k.endsWith("_m"))       return "m";
    if (k.endsWith("_s"))       return "s";
    if (k.endsWith("_h"))       return "h";
    if (k.endsWith("_d"))       return "d";
    if (k.endsWith("_y"))       return "y";
    return "";
  }

  function parseValueParts(row) {
    const raw = String(row?.value_parts || "").trim();
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .map((part) => {
          const label = String(part?.label || "").trim();
          const key = String(part?.key || "").trim();
          const value = Number(part?.value);
          if (!label || !Number.isFinite(value)) return null;
          return {label, key, value};
        })
        .filter(Boolean);
    } catch (_) {
      return [];
    }
  }

  function formatFlowValue(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return String(value ?? "");
    return n.toFixed(3).replace(/\.?0+$/, "");
  }

  function tariffFlowHtml(row) {
    const key = String(row?.value_key || "").toLowerCase();
    if (!key.includes("total_energy_consumption")) return "";
    const parts = parseValueParts(row);
    if (!parts.length) return "";
    const totalValue = row?.value && row.value !== "-" ? formatFlowValue(row.value) : "";
    const totalLabel = t("webui_total", "total");
    const chips = parts.map((part) => `
      <span title="${escapeHtml(part.key)}" style="display:inline-flex;align-items:center;gap:3px;padding:2px 5px;border:1px solid var(--chip-rate-border);border-radius:4px;background:var(--chip-rate-bg);color:var(--chip-rate-text);">
        <span style="color:var(--chip-rate-label);">${escapeHtml(part.label)}</span>
        <strong style="color:var(--chip-rate-value);font-weight:700;">${escapeHtml(formatFlowValue(part.value))}</strong>
      </span>
    `).join(`<span style="color:var(--muted);">+</span>`);
    return `
      <div class="mono" style="margin-top:5px;display:flex;align-items:center;gap:4px;flex-wrap:wrap;font-size:10px;line-height:1.35;">
        ${chips}
        <span style="color:var(--muted);">=</span>
        <span style="display:inline-flex;align-items:center;gap:3px;padding:2px 5px;border:1px solid var(--chip-total-border);border-radius:4px;background:var(--chip-total-bg);color:var(--status-ok-strong);font-weight:700;">
          <span>${escapeHtml(totalLabel)}</span>
          ${totalValue ? `<strong style="color:var(--chip-total-value);font-weight:700;">${escapeHtml(totalValue)}</strong>` : ""}
        </span>
      </div>
    `;
  }

  // Small AES lock badge under the meter id: green = key configured and no
  // detected problem (decryption works), red = key configured but the bridge
  // detected a key problem. No badge for unencrypted meters (no key).
  function aesLockBadge(row) {
    const hasKey = row.has_key === true || String(row.has_key || "") === "true";
    if (!hasKey) return "";
    const bad = !!String(row.key_problem || "");
    const color = bad ? "var(--aes-bad)" : "var(--status-ok-strong)";
    const title = bad
      ? t("key_problem_hint", "Fix the AES key via the Driver… button; the pipeline reloads and decoding resumes with the next telegram.")
      : t("aes_lock_ok", "Encrypted meter — AES key configured and working.");
    return `<div style="margin-top:2px;"><span style="font-size:10px;font-weight:700;color:${color};" title="${escapeHtml(title)}">🔒 AES</span></div>`;
  }

  // Red key-problem pill — wmbusmeters detected a wrong/missing AES key and
  // permanently ignores the meter until the next pipeline reload; without
  // this the user only sees a silent "no data" (upstream pattern #1859).
  function keyProblemPill(kp) {
    if (!kp) return "";
    const label = kp === "key_missing"
      ? t("key_problem_missing", "encrypted — AES key missing")
      : t("key_problem_invalid", "AES key invalid");
    return `<div style="margin-top:2px;"><span class="pill bad" title="${escapeHtml(t("key_problem_hint", "Fix the AES key via the Driver… button; the pipeline reloads and decoding resumes with the next telegram."))}">🔑 ${escapeHtml(label)}</span></div>`;
  }

  // The meter is heard, but its telegrams carry no current reading now (webui.py
  // vendor_value_not_sent): a bare "—" looked like a fault.
  const valueNotSentHint = () => t("value_not_sent_hint", "The meter is received, but its telegrams now carry only other data, such as the previous year and the monthly history. The current reading comes back by itself when the meter sends it again.");

  function valueNotSentNote(row) {
    if (!row.value_not_sent) return "";
    return `<div style="font-size:11px;color:var(--text-soft);" title="${escapeHtml(valueNotSentHint())}">ⓘ ${escapeHtml(t("value_not_sent", "the meter is not sending a current reading now"))}</div>`;
  }

  function meterValueCell(row) {
    const unit = unitFromKey(row.value_key || "");
    const hasValue = !!(row.value && row.value !== "-");
    const valueStr = hasValue ? row.value : "—";
    const valueColor = hasValue ? "var(--status-ok-strong)" : "var(--text-soft)";
    return `
      <span style="font-weight:700;color:${valueColor};">${escapeHtml(valueStr)}</span>${unit ? ` <span class="mono" style="color:var(--text-soft);font-size:11px;">${escapeHtml(unit)}</span>` : ""}
      ${tariffFlowHtml(row)}
      ${row.value_key ? `<div class="mono" style="font-size:10px;color:var(--muted);">${escapeHtml(row.value_key)}</div>` : ""}
      ${valueNotSentNote(row)}
      ${keyProblemPill(String(row.key_problem || ""))}
    `;
  }

  // ── #5 Signal bars + meter health ────────────────────────────────────────
  function signalBars(seen15m) {
    const n = seen15m >= 10 ? 4 : seen15m >= 5 ? 3 : seen15m >= 2 ? 2 : seen15m > 0 ? 1 : 0;
    const ok = "var(--status-ok-strong)", off = "var(--signal-off)";
    return `<span style="display:inline-flex;align-items:flex-end;height:16px;gap:1px;">${
      Array.from({length: 4}, (_, i) =>
        `<span style="display:inline-block;width:4px;height:${4 + i * 3}px;background:${i < n ? ok : off};border-radius:1px;"></span>`
      ).join("")
    }</span>`;
  }

  // Adaptive per-meter status from its OWN observed cadence (avg_interval_s,
  // i.e. the real interval between telegrams the bridge actually receives),
  // falling back to the wM-Bus 300 s standard when the cadence is unknown
  // (e.g. a just-added meter). Thresholds scale with that interval, so a fast
  // meter and a slow one are judged fairly:
  //   <= 3 intervals late  -> online (green)
  //   <= 12 intervals late -> overdue (amber)
  //   beyond               -> quiet (neutral grey), NEVER a red alarm.
  // A meter is passive, so prolonged silence is ambiguous (night/away/battery);
  // honest-witness reports it neutrally instead of crying wolf — which also
  // removes the night/weekend false alarm without hardcoding quiet hours.
  function meterRhythmStatus(ageS, avgIntervalS) {
    if (!isFinite(ageS)) return {label: t("rhythm_never", "no telegram yet"), color: "var(--muted)"};
    let iv = Number(avgIntervalS) > 0 ? Number(avgIntervalS) : 300;
    if (iv < 8) iv = 8;  // floor: avoid an absurdly tight threshold
    const ratio = ageS / iv;
    if (ratio <= 3)  return {label: t("online_label", "online"),   color: "var(--status-ok-bright)"};
    if (ratio <= 12) return {label: t("rhythm_overdue", "overdue"), color: "var(--status-warn-strong)"};
    return {label: t("rhythm_quiet", "quiet"), color: "var(--status-quiet)"};
  }

  // Short, human ESP device label (strip the common esphome/wmbus prefixes that
  // every device name shares, so the per-ESP pills stay compact).
  function shortEsp(name) {
    const s = String(name || "").trim()
      .replace(/^esphome[-_]/i, "")
      .replace(/^wmbus[-_]/i, "")
      .replace(/^esp[-_]/i, "")
      .replace(/^tx[-_]/i, "");
    return s.length > 16 ? s.slice(0, 15) + "…" : (s || "ESP");
  }

  function rxPctStyle(p) {
    return p >= 90 ? "background:var(--rate-high-bg);color:var(--status-ok-strong)"
         : p >= 50 ? "background:var(--rate-mid-bg);color:var(--status-warn-strong)"
         :           "background:var(--rate-low-bg);color:var(--status-bad-strong)";
  }

  // ESP reception block shown on the right, next to the reception column. Two
  // signals: the always-on "📡 ESP" flag (meter highlighted on a board) and a
  // per-ESP reception % breakdown from the opt-in diagnostic snapshot — one pill
  // per board (N receivers, iterative), so the user sees which ESP hears the
  // meter and how well, instead of a single aggregate "online". When there is no
  // per-ESP data we fall back to the single best-across-ESP %. Honest-witness:
  // nothing is rendered when there is neither a flag nor any reception data.
  function espReceptionBadges(row) {
    if (row.source === "mbus") {
      const alias = String(row.source_label || "M-Bus");
      return `<div style="margin-top:5px;"><span class="pill ok" title="${escapeHtml(t("source_mbus_hint", "Reading from the wired M-Bus polling instance"))}">🔌 M-Bus · ${escapeHtml(alias)}</span></div>`;
    }
    const flagged = row.esp_flagged === "true";
    const esps    = Array.isArray(row.reception_esps) ? row.reception_esps : [];
    const bestPct = Number(row.reception_pct);
    const pill = "display:inline-block;font-size:10px;font-weight:700;padding:2px 6px;border-radius:9px;white-space:nowrap;vertical-align:middle;";
    const flagBadge = flagged
      ? `<span title="${escapeHtml(t("esp_flagged_meter", "flagged on the ESP"))}" style="${pill}background:var(--pill-esp-bg);color:var(--accent-cyan);cursor:help;">📡 ESP</span>`
      : "";
    let rxHtml = "";
    if (esps.length) {
      // Collapse entries whose short label collides — e.g. a renamed ESP whose
      // old and new topic_name both shorten to the same name — keeping the entry
      // with the most telegrams read.
      const byLabel = new Map();
      esps.forEach((e) => {
        const label = shortEsp(e.esp);
        const c = Number(e.count) || 0;
        const cur = byLabel.get(label);
        if (!cur || c > cur.count) byLabel.set(label, {
          pct: e.pct == null ? null : Number(e.pct),
          count: c,
          firstSeen: Number(e.first_seen) || 0,
          lastSeen: Number(e.last_seen) || 0,
          countSource: String(e.count_source || ""),
          lastSeq: Number(e.last_seq) || 0,
          missing: Number(e.missing) || 0,
          outOfOrder: Number(e.out_of_order) || 0,
          bootId: String(e.boot_id || ""),
          esp: String(e.esp || ""),
          listen: String(e.listen || ""),
          bands: asArray(e.bands),
        });
      });
      // The bands this board received this meter on (T1, C1, T1+C1), from the
      // frames' /rx mode - not the board's listen_mode.
      const boardListen = (v) => v.listen ? ` · ${escapeHtml(v.listen)}` : "";
      const fmtTel = (n) => n >= 1000 ? `${Math.round(n / 100) / 10}k` : String(n);
      // The board's own average signal for this meter, coloured like the
      // badge; each value is in that board's scale (boards differ by dB).
      const rssiByEsp = row.rssi_by_esp || {};
      const dbmSpan = (dbm) => {
        const cls = dbm >= -80 ? "good" : dbm >= -92 ? "mid" : "weak";
        return ` · <span class="board-rssi ${cls}">${Math.round(dbm)} dBm</span>`;
      };
      const boardRssi = (v) => {
        const dbm = Number(rssiByEsp[v.esp]);
        if (!(v.esp in rssiByEsp) || !Number.isFinite(dbm)) return "";
        return dbmSpan(dbm);
      };
      // Per band on this board: "T1 · 1.2k · -87 dBm ┃ C1 · 120 · -90 dBm".
      // A board in both mode hears T1 and C1 at different levels and rates,
      // so one summed count and one averaged dBm would hide which band it is
      // short on. Falls back to listen + count + board dBm without per-band
      // data (a file from before 1.6.7).
      const bandSegs = (v) => {
        const bs = v.bands.filter((b) => b && b.band);
        if (!bs.length) return "";
        return " · " + bs.map((b) => {
          const dbm = b.dbm == null ? NaN : Number(b.dbm);
          return `${escapeHtml(String(b.band))} · ${fmtTel(Number(b.count) || 0)}${Number.isFinite(dbm) ? dbmSpan(dbm) : ""}`;
        }).join(' <span class="band-sep">┃</span> ');
      };
      // Compact by default: the board that heard the meter most, and "+N"
      // that unfolds the others. Five stacked boards made every row ~200 px
      // tall; most users have one board and never see the "+N" at all.
      const rowId = String(row.id || row.meter_id || "");
      const entries = Array.from(byLabel.entries()).sort((a, b) => b[1].count - a[1].count);
      const expanded = entries.length < 2 || state.expandedReception.has(rowId);
      const shown = expanded ? entries : entries.slice(0, 1);
      const moreChip = entries.length < 2 ? ""
        : `<span data-action="reception-toggle" data-id="${escapeHtml(rowId)}" title="${escapeHtml(t("reception_toggle_hint", "Show or hide the other boards"))}" style="${pill}background:var(--pill-more-bg);color:var(--text-soft);cursor:pointer;">${expanded ? "▴" : `+${entries.length - 1} ▾`}</span>`;
      // Each board keeps the colour it has on the Panel, as a dot before its
      // name, so the same board is recognised at a glance on every tab.
      const colors = flowColors();
      const dot = (v) => `<span class="mt-dot board-dot" style="background:${colors.get(v.esp) || FLOW_STATE.unknown}"></span>`;
      rxHtml = shown.map(([label, v]) => {
        if (v.countSource === "bridge_session" || v.countSource === "esp_rx") {
          const first = v.firstSeen ? new Date(v.firstSeen * 1000).toLocaleString() : "-";
          const last = v.lastSeen ? new Date(v.lastSeen * 1000).toLocaleString() : "-";
          const countLabel = v.countSource === "esp_rx"
            ? t("esp_rx_session_count", "validated ESP RF receptions in this session")
            : t("bridge_session_count", "telegrams observed by the bridge in this session");
          const continuity = v.countSource === "esp_rx"
            ? `\nseq: ${v.lastSeq} · ${t("missing_rx_events", "missing RX events")}: ${v.missing} · ${t("out_of_order_rx_events", "out of order")}: ${v.outOfOrder}\nboot_id: ${v.bootId}`
            : "";
          const title = `${countLabel}: ${v.count}\n${t("first_received", "first received")}: ${first}\n${t("last_received", "last received")}: ${last}${continuity}`;
          const body = bandSegs(v) || `${boardListen(v)} · ${fmtTel(v.count)}${boardRssi(v)}`;
          return `<span title="${escapeHtml(title)}" style="${pill}background:var(--pill-rssi-bg);color:var(--pill-rssi-text);cursor:help;">${dot(v)}${escapeHtml(label)}${body}</span>`;
        }
        const pctBody = bandSegs(v) ? ` ${v.pct}%${bandSegs(v)}`
          : `${boardListen(v)} ${v.pct}%${v.count > 0 ? ` · ${fmtTel(v.count)}` : ""}${boardRssi(v)}`;
        return `<span title="${escapeHtml(t("reception_pct_per_esp", "reception % on this ESP"))}: ${escapeHtml(label)}" style="${pill}${rxPctStyle(v.pct)}">${dot(v)}${escapeHtml(label)}${pctBody}</span>`;
      }).join("") + moreChip;
    } else if (bestPct >= 0) {
      rxHtml = `<span title="${escapeHtml(t("reception_pct_title", "reception % over the diagnostic window"))}" style="${pill}${rxPctStyle(bestPct)}">📶 ${bestPct}%</span>`;
    }
    // wM-Bus band (T1/C1/S1) the meter's telegrams arrived on. Two accuracies,
    // rendered differently so the reader is never told more than is known:
    //   band_source "exact"       — the link mode the ESP decoded for THIS meter
    //                               (diag per-meter topic, needs highlight_meters)
    //   band_source "listen_mode" — inferred from the receiving node's
    //                               listen_mode; correct on a single-band node,
    //                               but a property of the receiver, not the frame
    // Nothing is rendered when neither source can answer.
    const band = String(row.band || "").toUpperCase();
    let bandHtml = "";
    // Preferred source: the band of every received frame (/rx metadata), one
    // chip per band the meter was actually heard on, busiest first. A meter can
    // transmit on several bands at once (Techem: T1 and C1), and on a node in
    // listen_mode both this is the only source that can tell them apart.
    const bands = asArray(row.bands).filter((b) => ["T1", "C1", "S1"].includes(String((b && b.band) || "").toUpperCase()));
    if (bands.length) {
      const fmtCount = (n) => n >= 1000 ? `${Math.round(n / 100) / 10}k` : String(n);
      const bandTitle = t("band_from_frames", "link mode of the received telegrams");
      bandHtml = `<div style="display:flex;flex-wrap:wrap;gap:4px;">${bands.map((b) => {
        const name = String(b.band).toUpperCase();
        const count = Number(b.count) || 0;
        return `<span title="${escapeHtml(`${bandTitle}: ${name} · ${count}`)}" style="${pill}background:var(--pill-band-bg);color:var(--pill-band-text);cursor:help;">📻 ${escapeHtml(name)}${bands.length > 1 ? ` · ${fmtCount(count)}` : ""}</span>`;
      }).join("")}</div>`;
    } else if (band === "T1" || band === "C1" || band === "S1") {
      const approx = row.band_source === "listen_mode";
      const bandTitle = approx
        ? t("band_from_listen_mode", "band inferred from the receiving ESP's listen_mode, not read from the telegram")
        : t("band_exact", "link mode the ESP decoded this meter's telegram with");
      bandHtml = `<span title="${escapeHtml(bandTitle)}" style="${pill}background:var(--pill-band-bg);color:var(--pill-band-text);cursor:help;">📻 ${escapeHtml(band)}${approx ? "?" : ""}</span>`;
    }
    // The signal is shown on each board's pill (boardRssi), not as a separate
    // badge: one value from one board said less than the per-board list.
    if (!flagBadge && !rxHtml && !bandHtml) return "";
    return `<div class="rx-badges" style="margin-top:5px;display:flex;flex-wrap:wrap;align-items:center;gap:4px;">${flagBadge}${bandHtml}${rxHtml}</div>`;
  }

  // Legend for the reception column, attached to the column HEADER as an "ⓘ"
  // hover tooltip (uniform across every meters table) so the header documents
  // what MAY appear below — and why a meter with no ESP diag data shows nothing.
  // Plain text (title=) so it works in one place without per-row clutter.
  // The 15m / 60m columns are counts of received telegrams, not a forecast;
  // the hover text says so (users read them as an estimate).
  function seenWindowHint(minutes) {
    return `<span style="cursor:help;color:var(--text-soft);margin-left:8px;" title="${escapeHtml(t("seen_window_hint", "Telegrams received from this meter in the last {n} minutes (counted, not estimated).", {n: minutes}))}">ⓘ</span>`;
  }

  function receptionLegendInfo() {
    const lines = [
      `${t("legend_title", "Legend")}:`,
      `📡 ESP — ${t("esp_flagged_meter", "flagged on the ESP")}`,
      `📻 T1 / C1 / S1 — ${t("legend_band", "wM-Bus band the telegrams arrived on")}`,
      `📻 T1? — ${t("legend_band_approx", "band inferred from the receiving ESP's listen_mode, not read from the telegram")}`,
      `📶 esp N% · 1.2k — ${t("legend_reception_pct", "reception % and telegrams read per ESP (diagnostic window)")}`,
      t("legend_per_esp_note", "Per-ESP counts overlap (each ESP hears the same telegrams) and use the diagnostic window — they do not sum to 15m/60m."),
      `▁▃▅▇ — ${t("legend_signal_bars", "telegrams in the last 15 min")}`,
      t("legend_pct_colors", "% colour: green ≥90 · amber ≥50 · red <50"),
      t("legend_empty_hint", "Empty here = this meter has no ESP diagnostic data (diagnostic_mode off or not highlighted)."),
    ];
    return `<span style="cursor:help;color:var(--text-faint);font-weight:400;margin-left:4px;" title="${escapeHtml(lines.join("\n"))}">ⓘ</span>`;
  }

  // ── #1 Encryption badge (shared by candidateTable + pendingMetersSection) ─
  // bridge.sh sets encryption="unknown" when type_line contains no "encrypted"
  // or "aes" keyword — meaning wmbusmeters did NOT flag it as AES-encrypted.
  // "unknown" therefore means "not detected as encrypted" = no AES in practice.
  function encBadge(enc, note) {
    const e = (enc || "").toLowerCase();
    if (!e) return `<span class="pill muted" title="${escapeHtml(t("enc_unknown", "Not yet analyzed"))}">?</span>`;
    // "partial": the analysed telegram was encrypted, yet another telegram from
    // the same meter decoded without a key. Seen on meters that transmit two
    // telegrams - Techem sends its own plain format on T1 and an OMS AES frame
    // on C1. The value comes from the plain one; the encrypted one is skipped.
    if (e === "partial") {
      // The analysis note describes the encrypted telegram only, so it is not
      // shown here - it would contradict the value read beside it.
      const pNote = t("enc_partial_note", "This meter sends both plain and AES-encrypted telegrams (often on two bands, e.g. Techem: plain T1, encrypted C1). The value is read from the plain ones without a key; the encrypted ones are skipped.");
      return `<span class="pill warn" title="${escapeHtml(pNote)}">${escapeHtml(t("enc_partial", "Partly AES"))}</span>`;
    }
    const bad     = ["encrypted", "aes_required", "aes"].includes(e);
    const unknown = e === "unknown";
    const label   = bad     ? t("enc_aes_req", "AES req.")
                  : unknown ? t("enc_unknown", "Not yet analyzed")
                  :            t("enc_no_aes", "no AES");
    const cls     = bad ? "bad" : unknown ? "muted" : "ok";
    // Encrypted candidates default to an educational tooltip: without the
    // AES key decoding is impossible (not a bug) and where to obtain it.
    const effNote = note || (bad ? t("enc_where_key", "This meter encrypts its telegrams — without the 32-hex AES key it cannot be decoded (this is not a bug). Ask your building manager, the utility company or the meter installer for the key.") : "");
    const title = effNote ? ` title="${escapeHtml(effNote)}"` : "";
    return `<span class="pill ${cls}"${title}>${escapeHtml(label)}</span>`;
  }

  // Protection per band, from the frames matched to their band through the
  // /rx metadata (row.band_security). One pill per band the meter was heard
  // on: "T1 · no AES", "C1 · AES", "T1 · partly AES" when one band carries
  // both. A manufacturer-specific format counts as no AES once the meter
  // decoded without a key, otherwise it says so ("own format"), as some of
  // them (Apator NA-1) need a key anyway. "" when nothing was matched, and
  // the caller falls back to the single verdict.
  function bandSecurityBadges(row, decoded) {
    const bands = asArray(row.band_security);
    const pills = bands.map((b) => {
      const plain = Number(b.plain) || 0, aes = Number(b.aes) || 0;
      const mfr = Number(b.mfr) || 0, other = Number(b.other) || 0;
      if (plain + aes + mfr + other === 0) return "";
      const clear = plain + (decoded ? mfr : 0);
      let cls, label;
      // Short labels: the band and the colour carry most of it, and a pill
      // that wraps over three lines made the row three times as tall.
      if (aes && (plain || mfr)) {
        cls = "warn"; label = t("enc_band_partial", "partly AES");
      } else if (aes) {
        cls = "bad"; label = "AES";
      } else if (clear) {
        cls = "ok"; label = t("enc_band_no_aes", "no AES");
      } else if (mfr) {
        cls = "muted"; label = t("enc_mfr_format", "own format");
      } else {
        cls = "muted"; label = "?";
      }
      const title = `${b.band}: ${t("enc_band_counts", "frames plain / AES / own format / other")} ${plain} / ${aes} / ${mfr} / ${other}`;
      return `<span class="pill ${cls}" style="white-space:nowrap;" title="${escapeHtml(title)}">${escapeHtml(b.band)} · ${escapeHtml(label)}</span>`;
    }).filter(Boolean);
    if (!pills.length) return "";
    return `<div style="display:flex;flex-direction:column;align-items:flex-start;gap:4px;">${pills.join("")}</div>`;
  }

  // ── #6 Manufacturer compact formatter ────────────────────────────────────
  // "(MAD) Maddalena, Italy (0x3424)" → "MAD · Maddalena"
  // Returns empty string for missing/empty input (caller shows "—").
  function compactManufacturer(mfr) {
    if (!mfr) return "";
    const m = mfr.match(/^\(([^)]+)\)\s*(.*)/);
    if (!m) return mfr.split(",")[0].trim();
    const code = m[1];
    const name = m[2].split(",")[0].trim();
    return (code && name) ? `${code} · ${name}` : (name || code || mfr);
  }

  // ── #7 Reception interval formatter ──────────────────────────────────────
  function fmtInterval(seconds) {
    const n = Number(seconds);
    if (!n || n <= 0) return t("not_enough_data", "not enough data");
    if (n < 90)   return `~${Math.round(n)}s`;
    if (n < 5400) return `~${Math.round(n / 60)} min`;
    return `~${(n / 3600).toFixed(1)} h`;
  }

  // ── #7 Pending meter banner ───────────────────────────────────────────────
  // Shows a restart action only when the backend explicitly says the running
  // bridge has not applied current options. Otherwise pending meters are simply
  // waiting for their first decoded telegram after the soft reload.
  // The number a telegram reported when the meter is shown under another id:
  // a meter behind a radio module (Engelmann FAW) is configured and listed by
  // the module's address, while the meter itself has its own number.
  function reportedIdNote(row) {
    const rep = String((row && row.reported_id) || "").trim();
    if (!rep) return "";
    return `<div style="font-size:10px;color:var(--text-subtle);margin-top:2px;">${escapeHtml(t("reported_id_note", "meter no. {id}", {id: rep}))}</div>`;
  }

  function pendingMeters() {
    const data = state.data || {};
    if (Array.isArray(data.pending_meters)) {
      return data.pending_meters;
    }

    const decodedIds = new Set(asArray(data.meters).map(m => normalizeMeterId(m.id)));
    return asArray((data.options || {}).meters).filter(m => {
      const mid = normalizeMeterId(m.meter_id);
      return mid && !decodedIds.has(mid);
    });
  }

  function pendingPreviewDecoded(row) {
    const previewState = String(row.preview_state || "").trim();
    return previewState === "decoded_value" || previewState === "decoded_without_numeric_value";
  }

  function pendingMeterHeader() {
    return `
      <tr>
        <th>${escapeHtml(t("webui_id", "ID"))}</th>
        <th>${escapeHtml(t("driver", "Driver"))}</th>
        <th>${escapeHtml(t("manufacturer_col", "Manufacturer"))}</th>
        <th>${escapeHtml(t("encryption_label", "Encryption"))}</th>
        <th>${escapeHtml(t("preview_value_col", "Value"))}</th>
        <th>${escapeHtml(t("last_telegram", "Last telegram"))}</th>
        <th>15M</th>
        <th>60M</th>
        <th>${escapeHtml(t("reception", "Reception"))}</th>
        <th>${escapeHtml(t("aes_key_label", "AES key"))}</th>
        <th></th>
      </tr>
    `;
  }

  function pendingMeterRow(row, analysis) {
    const mid = normalizeMeterId(row.meter_id);
    const driver = row.driver || (row.type === "other" ? (row.type_other || "other") : (row.type || "auto"));
    const hasKey = row.has_key === true || row.has_key === "true" || !!(row.key && row.key.trim());
    const a = analysis[mid] || analysis[mid.toUpperCase()] || {};
    const previewState = String(row.preview_state || "").trim();
    const previewVal = String(row.preview_value || "").trim();
    const previewKey = String(row.preview_value_key || "").trim();
    const previewUnit = previewKey ? unitFromKey(previewKey) : "";
    const rawEnc = String(row.encryption || a.encryption || "").toLowerCase();
    const note = String(row.analysis_note || a.note || "");
    const effectiveEnc = (rawEnc === "unknown" && pendingPreviewDecoded(row)) ? "no_aes"
                       : (["encrypted", "aes_required", "aes"].includes(rawEnc) && pendingPreviewDecoded(row)) ? "partial"
                       : rawEnc;
    const mfrRaw = String(row.manufacturer || "").trim();
    const mfrCompact = compactManufacturer(mfrRaw);
    const stateText = pendingPreviewDecoded(row) || previewVal
      ? t("pending_preview_confirmed", "Added to configuration — waiting for first official reading")
      : t("pending_waiting_first_official", "Waiting for first telegram");
    const previewCell = previewVal
      ? `<span style="font-weight:700;color:var(--status-ok-strong);">${escapeHtml(previewVal)}</span>${previewUnit ? ` <span class="mono" style="color:var(--text-soft);font-size:11px;">${escapeHtml(previewUnit)}</span>` : ""}<div style="font-size:10px;color:var(--text-subtle);">${escapeHtml(t("cached_preview_value", "Cached preview value"))}</div>${previewKey ? `<div class="mono" style="font-size:10px;color:var(--muted);">${escapeHtml(previewKey)}</div>` : ""}`
      : previewState === "decoded_without_numeric_value"
        ? `<span style="font-size:11px;color:var(--text-soft);">${escapeHtml(t("preview_no_value", "no value in telegram"))}</span><div style="font-size:10px;color:var(--text-subtle);">${escapeHtml(t("cached_preview_value", "Cached preview value"))}</div>`
        : `<span style="color:var(--muted);">—</span>`;

    return `
      <tr>
        <td><strong>${escapeHtml(mid)}</strong>${reportedIdNote(row)}<div style="font-size:10px;color:var(--text-subtle);margin-top:2px;">${escapeHtml(stateText)}</div></td>
        <td style="color:var(--text-soft);font-size:12px;">${escapeHtml(driver)}</td>
        <td>${mfrCompact ? `<span style="font-size:12px;color:var(--text-soft);" title="${escapeHtml(mfrRaw)}">${escapeHtml(mfrCompact)}</span>` : `<span style="color:var(--muted);">—</span>`}</td>
        <td>${encBadge(effectiveEnc, note)}</td>
        <td>${previewCell}</td>
        <td>${fmtTime(row.last_seen)}</td>
        <td>${escapeHtml(String(row.seen_15m || 0))}</td>
        <td>${escapeHtml(String(row.seen_60m || 0))}</td>
        <td style="color:var(--muted);font-size:12px;">${escapeHtml(fmtInterval(row.avg_interval_s))}</td>
        <td>${hasKey
          ? `<span class="pill ok">${escapeHtml(t("aes_key_set", "AES key set"))}</span>`
          : `<span class="pill muted">${escapeHtml(t("no_key", "No key"))}</span>`}
          ${keyProblemPill(String(row.key_problem || ""))}
        </td>
        <td><div class="actions">
          ${row.preview_active === "true" ? `<button class="btn" data-action="cancel-preview" data-id="${escapeHtml(mid)}">${escapeHtml(t("cancel_preview", "Cancel preview"))}</button>` : ""}
          <button class="btn" data-action="open-edit-driver" data-id="${escapeHtml(mid)}" data-driver="${escapeHtml(driver)}">${escapeHtml(t("change_driver_btn", "Driver…"))}</button>
          <button class="btn danger" data-action="remove-meter" data-id="${escapeHtml(mid)}">${escapeHtml(t("webui_remove", "Remove"))}</button>
        </div></td>
      </tr>
    `;
  }

  function pendingRestartBanner() {
    const data  = state.data || {};
    const model = data.model || {};

    const pending = pendingMeters();
    const pendingCount = pending.length;
    const hasPreview = pending.some(row => pendingPreviewDecoded(row) || String(row.preview_value || "").trim());

    const needsRestart = !!model.pending_restart;
    if (!needsRestart && pendingCount === 0) return "";

    const title = needsRestart
      ? t("pending_title", "Pending changes — waiting for restart")
      : t("waiting_for_telegrams_title", "Waiting for first telegram");
    const detail = needsRestart
      ? t("pending_text", "These meters are saved in options.json but the add-on hasn't picked them up yet. Restart the add-on to apply.")
      : hasPreview
        ? t("pending_preview_confirmed", "Added to configuration — waiting for first official reading")
        : t("pending_waiting_first_official", "Waiting for first telegram");

    return `
      <div class="notice warn" style="margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
        <div>
          <strong>${escapeHtml(title)}</strong>
          <div style="font-size:11px;color:var(--text-hint-warm);margin-top:3px;">${escapeHtml(detail)}</div>
        </div>
        ${needsRestart ? `<button class="btn danger-outline" data-action="restart" style="white-space:nowrap;flex-shrink:0;">${escapeHtml(t("restart_addon", "Restart add-on"))}</button>` : ""}
      </div>
    `;
  }

  function number(value) {
    const parsed = Number.parseInt(value ?? 0, 10);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  function fmtTime(value) {
    if (!value) return "-";
    const text = String(value);
    const date = new Date(text);
    if (Number.isNaN(date.getTime())) return escapeHtml(text);
    return date.toLocaleString(undefined, {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  }

  function fmtClock(value) {
    if (!value) return "";
    const date = new Date(String(value));
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleTimeString(undefined, {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  }

  function pill(ok, label) {
    const cls = ok ? "ok" : "bad";
    return `<span class="pill ${cls}"><span class="dot"></span>${escapeHtml(label)}</span>`;
  }

  function levelPill(level) {
    const raw = String(level || "info").toLowerCase();
    const cls = raw.includes("error") ? "bad" : raw.includes("warn") ? "warn" : "ok";
    return `<span class="pill ${cls}"><span class="dot"></span>${escapeHtml(raw)}</span>`;
  }

  function toast(message, isError = false) {
    state.toast = {message, isError};
    render();
    window.clearTimeout(toast.timer);
    toast.timer = window.setTimeout(() => {
      state.toast = null;
      render();
    }, 4800);
  }

  function clearToast() {
    state.toast = null;
    window.clearTimeout(toast.timer);
  }

  function currentLang() {
    return state.data?.i18n?.lang || liveLang || "";
  }

  function applyData(payload) {
    const previousI18n = state.data?.i18n;
    state.data = {...(state.data || {}), ...(payload || {})};
    if (!payload?.i18n && previousI18n) {
      state.data.i18n = previousI18n;
    }
    state.error = "";
    // An M-Bus scan result lives only in this page; once the add-on has
    // started again it describes a bus as it was before, so it goes.
    const started = Number(state.data?.model?.bridge_start_epoch || 0);
    if (state.mbusScan && !state.mbusScan.running && started && state.mbusScan.bridgeStart
        && started !== state.mbusScan.bridgeStart) {
      state.mbusScan = null;
    }
  }

  // A failed refresh used to replace the page with its error until a manual
  // reload, even after later fetches worked. The usual cause is the HA ingress
  // session lapsing while the tab sat in the background (the browser throttles
  // or freezes it, so HA does not renew the session): the first fetch after
  // the tab comes back gets 401/404, a few seconds later HA has renewed it.
  // So: keep the data already shown, retry, clear the error on success, and
  // reload the panel only if the session stays refused.
  let fetchFailures = 0;
  const LS_RELOAD_KEY = "wmbus.sessionReloadAt";
  async function fetchData(lang = "") {
    let status = 0;
    try {
      const url = lang ? `api/app?lang=${encodeURIComponent(lang)}` : "api/app";
      const response = await fetch(url, {cache: "no-store"});
      status = response.status;
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      applyData(await response.json());
      fetchFailures = 0;
      state.error = "";
      startLiveUpdates(state.data?.i18n?.lang || lang || currentLang());
    } catch (error) {
      fetchFailures += 1;
      if (!state.data || fetchFailures >= 3) state.error = `Cannot load dashboard data: ${error.message}`;
      if (fetchFailures < 3) {
        window.setTimeout(() => { if (!document.hidden) fetchData(currentLang()); }, 3000);
      } else if ([401, 403, 404].includes(status)) {
        // Still refused: reload the panel document, which picks up the session
        // HA has renewed by now. At most once a minute, so it cannot loop.
        let last = 0;
        try { last = Number(window.sessionStorage.getItem(LS_RELOAD_KEY)) || 0; } catch (_) {}
        if (Date.now() - last > 60000) {
          try { window.sessionStorage.setItem(LS_RELOAD_KEY, String(Date.now())); } catch (_) {}
          window.location.reload();
        }
      }
    } finally {
      state.loading = false;
      render();
    }
  }

  async function postApi(endpoint, payload) {
    const response = await fetch(`api/${endpoint}`, {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify(payload || {}),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result.ok === false) {
      throw new Error(result.message || `HTTP ${response.status}`);
    }
    return result;
  }

  // Soft pipeline reload — backend touches /data/.reload_pipeline; bridge.sh's
  // watcher detects the flag (~2 s poll) and restarts the decode pipeline so
  // newly added/removed meters take effect WITHOUT a full container restart.
  // The webui process and MQTT broker connection stay alive — only the
  // decode wmbusmeters is recycled.
  function triggerSoftReload(message = "") {
    state.softReloading = true;
    state.softReloadingText = message || t("reloading_pipeline", "Applying meter changes…");
    clearToast();
    render();
    (async () => {
      try {
        await postApi("reload-pipeline", {});
      } catch (_) {
        // Endpoint failed — fall back to a normal refresh after a short wait.
      }
      await fetchData(currentLang());
      // Give bridge.sh ~5 s: 2 s flag poll + 2-3 s decode pipeline respawn.
      await new Promise(r => setTimeout(r, 5000));
      state.softReloading = false;
      state.softReloadingText = "";
      await fetchData(currentLang());
    })();
  }

  function startLiveUpdates(lang = "") {
    if (!window.EventSource) {
      state.liveConnected = false;
      return;
    }
    const nextLang = lang || currentLang();
    // A stream the browser gave up on (CLOSED) is replaced, not kept: it used
    // to block every later start and leave the page on POLL for good.
    if (liveSource && liveLang === nextLang && liveSource.readyState !== EventSource.CLOSED) return;
    if (liveSource) {
      liveSource.close();
      liveSource = null;
    }
    liveLang = nextLang;
    const url = nextLang ? `api/events?lang=${encodeURIComponent(nextLang)}` : "api/events";
    liveSource = new EventSource(url);
    liveSource.onopen = () => {
      state.liveConnected = true;
      liveRetryDelay = 5000;
      fetchFailures = 0;
      state.error = "";
      scheduleRender();
    };
    // Server sends named SSE events: "event: state\ndata: ...\n\n"
    // onmessage only fires for unnamed events — must use addEventListener("state").
    liveSource.addEventListener("state", (event) => {
      try {
        applyData(JSON.parse(event.data));
        state.loading = false;
        state.error = "";
        state.liveConnected = true;
        scheduleRender();
      } catch (error) {
        state.liveConnected = false;
      }
    });
    liveSource.onerror = () => {
      state.liveConnected = false;
      // A dropped connection is retried by the browser itself; an HTTP error
      // (502 while the add-on restarts, 401/404 for an expired ingress
      // session) closes the stream for good. Start it again ourselves.
      if (liveSource && liveSource.readyState === EventSource.CLOSED) {
        liveSource = null;
        scheduleLiveRetry();
      }
      scheduleRender();
    };
  }

  // 5 s, then doubling up to a minute, until a stream opens; nothing while the
  // tab is hidden (the visibility handler restarts it on return).
  let liveRetryDelay = 5000;
  let liveRetryTimer = null;
  function scheduleLiveRetry() {
    if (liveRetryTimer) return;
    const delay = liveRetryDelay;
    liveRetryDelay = Math.min(liveRetryDelay * 2, 60000);
    liveRetryTimer = window.setTimeout(() => {
      liveRetryTimer = null;
      if (!document.hidden) fetchData(currentLang());
    }, delay);
  }

  // A hidden tab keeps no stream open: the server would build the whole
  // payload twice a second for nobody, and HA lets the ingress session lapse
  // in a throttled background tab anyway. On return, give HA a moment to
  // renew the session, then load fresh data and reopen the stream.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (liveSource) {
        liveSource.close();
        liveSource = null;
      }
      state.liveConnected = false;
      return;
    }
    window.setTimeout(() => fetchData(currentLang()), 1500);
  });

  function routeTitle(route) {
    const item = visibleNavItems().find(([id]) => id === route);
    return item ? t(item[1], item[0]) : t("dashboard_title", "Dashboard");
  }

  function navHtml(mobile = false) {
    const cls = mobile ? "mobile-nav" : "nav";
    return `<nav class="${cls}">${visibleNavItems()
      .map(([id, key, iconKey]) => {
        const active = id === state.route ? " active" : "";
        const icon = mobile ? "" : `<span class="nav-ico">${navIcon(iconKey)}</span>`;
        return `<a class="${active}" href="#/${id}">${icon}<span>${escapeHtml(t(key, id))}</span></a>`;
      })
      .join("")}</nav>`;
  }

  function languageSelect(placement = "top") {
    const i18n = state.data?.i18n || {};
    const current = i18n.lang || "en";
    const labels = i18n.labels || {};
    const supported = asArray(i18n.supported).length ? i18n.supported : ["en", "pl", "de", "cs", "sk"];
    const label = t("language_label", "Language");
    return `
      <div class="lang-panel lang-panel-${escapeHtml(placement)}" aria-label="${escapeHtml(label)}">
        <div class="lang-label">${escapeHtml(label)}</div>
        <div class="lang-buttons">
          ${supported
            .map(
              (lang) => `
                <button class="lang-choice ${lang === current ? "active" : ""}" type="button" data-action="language" data-lang="${escapeHtml(lang)}" title="${escapeHtml(labels[lang] || lang.toUpperCase())}" aria-label="${escapeHtml(labels[lang] || lang.toUpperCase())}" aria-current="${lang === current ? "true" : "false"}">
                  <span class="flag flag-${escapeHtml(lang)}"></span>
                </button>
              `,
            )
            .join("")}
        </div>
      </div>
    `;
  }

  function shell(content) {
    const data = state.data || {};
    const meta = data.meta || {};
    const model = data.model || {};
    const title = routeTitle(state.route);
    const updatedAt = model.status?.updated_at || data.status?.updated_at || "";
    // Bridge liveness: model.bridge_alive is false when bridge.sh stopped stamping
    // its heartbeat (down, or run.sh still waiting for the broker). The whole
    // snapshot is then stale — surface it instead of showing the last good state
    // as live truth (honest witness, never a green lie).
    const bridgeStale = model.bridge_alive === false;
    // Startup failure from run.sh (broker resolution FATAL): bridge.sh never
    // started, so the generic "stale" banner alone leaves the user guessing.
    // model.run_error carries a code (+ optional host detail) — render the
    // specific, actionable message instead of the generic stale text.
    const runError = model.run_error && model.run_error.code ? model.run_error : null;
    const runErrorMsg = runError
      ? (runError.code === "auth_required"
          ? t("run_err_auth_required", "MQTT broker detected at {host}, but it rejects the login — fill in external_mqtt_username / external_mqtt_password in the add-on configuration (auto mode will use them).").replace("{host}", runError.detail || "?")
          : runError.code === "no_broker"
            ? t("run_err_no_broker", "No MQTT broker found: no HA MQTT service (Mosquitto), the probe of known broker add-ons found nothing, and external_mqtt_host is empty. Install the Mosquitto add-on or configure an external broker.")
            : runError.code === "no_ha_service"
              ? t("run_err_no_ha_service", "mqtt_mode=ha, but Home Assistant has no MQTT service — install/start the Mosquitto Broker add-on or change mqtt_mode.")
              : runError.code === "external_host_missing"
                ? t("run_err_external_host_missing", "mqtt_mode=external requires external_mqtt_host — fill in the broker address in the add-on configuration.")
                : `${t("run_err_generic", "The bridge could not start (broker resolution failed) — check the add-on log.")} [${runError.code}]`)
      : "";
    // Runtime broker failure: the bridge is ALIVE but the broker refuses the
    // connection (wrong password / unreachable). Suppressed while runError is
    // shown — a dead bridge is the more fundamental message.
    const brokerError = !runError && model.broker_error && model.broker_error.code ? model.broker_error : null;
    const brokerErrorMsg = brokerError
      ? (brokerError.code === "auth_rejected"
          ? t("broker_err_auth", "The MQTT broker at {host} rejects the login — check external_mqtt_username / external_mqtt_password in the configuration. The bridge keeps retrying.").replace("{host}", brokerError.detail || "?")
          : t("broker_err_unreachable", "The MQTT broker at {host} is not responding — check the address, port and network. The bridge keeps retrying.").replace("{host}", brokerError.detail || "?"))
      : "";
    const runtime =
      meta.runtime === "home_assistant"
        ? t("webui_runtime_home_assistant", "Home Assistant")
        : t("webui_runtime_docker", "Docker");
    const dev = meta.is_dev ? '<span class="pill warn">DEV</span>' : "";

    return `
      <div class="app-shell">
        <aside class="sidebar">
          <div class="brand">
            <img class="brand-mark" src="assets/icon.png" alt="" aria-hidden="true"
                 onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'brand-mark brand-mark-text',textContent:'WB'}))">
            <div>
              <div class="brand-title">wMBus MQTT Bridge</div>
              <div class="brand-sub">v${escapeHtml(meta.version || "dev")} ${dev}</div>
            </div>
          </div>
          ${navHtml(false)}
          <div class="sidebar-foot">
            ${languageSelect("sidebar")}
            <span>${escapeHtml(runtime)}</span>
          </div>
        </aside>
        <main class="main">
          ${navHtml(true)}
          <header class="topbar">
            <div class="top-title">
              <h1>${escapeHtml(title)}</h1>
              <p>${escapeHtml(t("webui_updated", "Updated"))} ${fmtTime(updatedAt)}</p>
            </div>
            <div class="top-actions">
              ${languageSelect("top")}
              ${bridgeStale
                ? `<span class="pill bad"><span class="dot"></span>${escapeHtml(t("webui_stale", "STALE"))}</span>`
                : `<span class="pill ${state.liveConnected ? "ok" : "muted"}"><span class="dot"></span>${state.liveConnected ? "LIVE" : "POLL"}</span>`}
              ${topRestartButton()}
            </div>
          </header>
          <div class="content">
            ${runError ? `<div style="margin:0 0 12px;padding:10px 14px;border:1px solid var(--banner-error-border);background:var(--banner-error-bg);color:var(--banner-error-text);border-radius:6px;font-size:13px;">⛔ <strong>${escapeHtml(t("run_err_title", "The bridge cannot start"))}:</strong> ${escapeHtml(runErrorMsg)}</div>` : ""}
            ${brokerError ? (brokerError.code === "auth_rejected"
              ? `<div style="margin:0 0 12px;padding:10px 14px;border:1px solid var(--banner-error-border);background:var(--banner-error-bg);color:var(--banner-error-text);border-radius:6px;font-size:13px;">⛔ <strong>${escapeHtml(t("broker_err_title", "Broker connection problem"))}:</strong> ${escapeHtml(brokerErrorMsg)}</div>`
              : `<div style="margin:0 0 12px;padding:10px 14px;border:1px solid var(--status-warn-dark-edge);background:var(--banner-warn-bg);color:var(--status-warn-strong);border-radius:6px;font-size:13px;">⚠ <strong>${escapeHtml(t("broker_err_title", "Broker connection problem"))}:</strong> ${escapeHtml(brokerErrorMsg)}</div>`) : ""}
            ${bridgeStale && !runError ? `<div style="margin:0 0 12px;padding:10px 14px;border:1px solid var(--status-warn-dark-edge);background:var(--banner-warn-bg);color:var(--status-warn-strong);border-radius:6px;font-size:13px;">⚠ ${escapeHtml(t("bridge_stale_banner", "Stale data — the bridge is not updating (waiting for the broker or restarting)."))}</div>` : ""}
            ${state.restarting
              ? `<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;padding:80px 20px;gap:16px;">
                   <div style="font-size:36px;">🔄</div>
                   <div style="font-size:18px;font-weight:700;color:var(--status-warn-strong);">${escapeHtml(t("restarting_title", "Restarting add-on…"))}</div>
                   <div style="font-size:13px;color:var(--text-soft);">${escapeHtml(t("restarting_text", "Waiting for the add-on to come back online. This may take 10–30 seconds."))}</div>
                 </div>`
              : state.error ? `<div class="empty">${escapeHtml(state.error)}</div>` : content}
          </div>
        </main>
      </div>
      ${state.modal ? renderModal() : ""}
      ${state.reportModal ? renderReportModal() : ""}
      ${state.editModal ? renderEditDriverModal() : ""}
      ${state.doctorModal ? renderDoctorModal() : ""}
      ${state.softReloading ? `
        <div style="position:fixed;right:18px;bottom:18px;background:var(--toast-ok-bg);color:var(--toast-ok-text);border:1px solid var(--toast-ok-border);padding:10px 16px;border-radius:8px;z-index:35;display:flex;align-items:center;gap:10px;font-size:13px;">
          <span style="font-size:18px;">⏳</span>
          <span>${escapeHtml(state.softReloadingText || t("reloading_pipeline", "Applying meter changes…"))}</span>
        </div>` : ""}
      ${state.toast ? `<div class="toast ${state.toast.isError ? "error" : ""}">${escapeHtml(state.toast.message)}</div>` : ""}
    `;
  }

  function metric(label, value, sub) {
    return `
      <div class="card metric">
        <span class="label">${escapeHtml(label)}</span>
        <span class="value">${escapeHtml(value)}</span>
        <span class="sub">${escapeHtml(sub || "")}</span>
      </div>
    `;
  }

  function statusCard(title, ok, detail) {
    return `
      <div class="card status-card">
        ${pill(ok, ok ? t("online_label", "Online") : t("attention_label", "Attention"))}
        <strong>${escapeHtml(title)}</strong>
        <span>${escapeHtml(detail || "")}</span>
      </div>
    `;
  }

  function statsPanel(model) {
    const current = Number(model.rate_current_min || 0);
    const previous = Number(model.rate_prev_min || 0);
    const trend = current - previous;
    const trendClass = trend > 0 ? "up" : trend < 0 ? "down" : "flat";
    const trendMark = trend > 0 ? "↑" : trend < 0 ? "↓" : "→";
    // Separate scales: candidates/meters share one scale, rate has its own.
    // Mixing raw_per_min (84.2) with candidate_count (5) as a single maxValue
    // makes candidate/meter bars nearly invisible while rate bar shows 100%.
    const countMax = Math.max(Number(model.candidate_count || 0), Number(model.meter_count || 0), 1);
    const rateMax  = Math.max(Number(model.raw_per_min || 0), 1);
    // Rate source badge
    const rateSource = model.rate_source || "bridge";
    const srcIcon  = rateSource === "esp" ? "📡" : "⚙";
    const srcColor = rateSource === "esp" ? "var(--rate-source-esp)" : "var(--muted)";
    // In decode mode raw_per_min is computed from meters TSV (decoded telegrams),
    // not from candidates TSV (which is stale). Label reflects this.
    const inDecodeMode = Number(model.meter_count || 0) > 0;
    const rateLabel = inDecodeMode
      ? t("decoded_per_min_metric", "Decoded / min")
      : t("telegrams_per_min_metric", "Telegrams / min");
    const rateSuffix = rateSource === "esp"
      ? `${srcIcon} ESP 60s`
      : inDecodeMode
        ? t("rate_decoded_avg_label", "session avg (decoded)")
        : t("rate_session_avg_label", "60 min avg");

    return `
      <section class="section">
        <div class="card stats-panel">
          <div class="section-head">
            <h2>${escapeHtml(t("statistics", "Statistics"))}</h2>
          </div>
          <div class="stats-live">
            <div>
              <span>${escapeHtml(t("rate_current_min_label", "Current minute"))}</span>
              <strong>${escapeHtml(current)}</strong>
              <small>${escapeHtml(t("rate_tel_min", "tel / min"))}</small>
            </div>
            <div>
              <span>${escapeHtml(t("rate_prev_min_label", "Previous minute"))}</span>
              <strong>${escapeHtml(previous)}</strong>
              <small>${escapeHtml(t("rate_tel_min", "tel / min"))}</small>
            </div>
            <div class="trend ${trendClass}">
              <span>${escapeHtml(t("rate_trend_label", "Trend"))}</span>
              <strong>${trendMark}</strong>
              <small>${trend > 0 ? "+" : ""}${escapeHtml(trend)} ${escapeHtml(t("rate_vs_prev", "vs previous"))}</small>
            </div>
          </div>
          <div style="text-align:right;font-size:10px;color:var(--text-foot);padding-top:4px;border-top:1px solid var(--border-foot);margin-top:4px;">
            ${escapeHtml(t("rate_source_label", "Rate source"))}: <span style="color:${srcColor};font-weight:700;">${srcIcon} ${escapeHtml(rateSource)}</span>
          </div>
          <div class="stats-bars">
            ${statsRow("candidate", t("detected_candidates", "Detected candidates"), model.candidate_count || 0, model.candidate_count || 0, countMax)}
            ${statsRow("meter", t("configured_meters", "Configured meters"), model.meter_count || 0, model.meter_count || 0, countMax)}
            ${statsRow("rate", rateLabel, model.raw_per_min || 0, model.raw_per_min || 0, rateMax, rateSuffix)}
          </div>
        </div>
      </section>
    `;
  }

  function statsRow(type, label, value, barValue, maxValue, suffix = "") {
    const numeric = Number(barValue || 0);
    const pct = numeric > 0 ? Math.max(3, Math.min(100, Math.round((numeric / maxValue) * 100))) : 1;
    return `
      <div class="stats-row ${type}">
        <span class="stats-icon"></span>
        <div class="stats-label">
          <span>${escapeHtml(label)}</span>
          <strong>${escapeHtml(value)}</strong>
        </div>
        <div class="stats-track"><span style="width:${pct}%"></span></div>
        ${suffix ? `<small>${escapeHtml(suffix)}</small>` : ""}
      </div>
    `;
  }

  // Unified pending panel for the dashboard — merges "needs restart" and
  // "waiting for first telegram" into one box (like old webui render_pending_panel
  // + render_waiting_panel, but combined). Restart button is shown only when
  // model.pending_restart is true (options.json newer than status.json = addon
  // not restarted yet). After restart the button disappears but meters remain
  // listed until the first telegram is decoded.
  function dashboardPendingPanel(pending, model, analysis) {
    if (pending.length === 0) return "";

    const needsRestart = !!model.pending_restart;
    const hasPreview = pending.some(row => pendingPreviewDecoded(row) || String(row.preview_value || "").trim());

    const title = needsRestart
      ? t("pending_title", "Pending changes — waiting for restart")
      : t("waiting_for_telegrams_title", "Waiting for first telegram");

    const text = needsRestart
      ? t("pending_text", "These meters are saved in options.json but the add-on hasn't picked them up yet. Restart the add-on to apply.")
      : hasPreview
        ? t("pending_preview_confirmed", "Added to configuration — waiting for first official reading")
        : t("pending_waiting_first_official", "Waiting for first telegram");

    const rows = pending.map(m => pendingMeterRow(m, analysis)).join("");

    return `
      <div class="notice warn" style="margin-bottom:14px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:10px;">
          <div>
            <strong>${needsRestart ? "⚠ " : "⏳ "}${escapeHtml(title)}</strong>
            <div style="font-size:11px;color:var(--text-hint-warm);margin-top:3px;">${escapeHtml(text)}</div>
          </div>
          ${needsRestart ? `<button class="btn danger-outline" data-action="restart" style="white-space:nowrap;flex-shrink:0;">${escapeHtml(t("restart_addon", "Restart add-on"))}</button>` : ""}
        </div>
        <div class="table-wrap" style="margin-top:4px;">
          <table>
            <thead>
              ${pendingMeterHeader()}
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </div>
    `;
  }

  // ──────────────────────────────────────────────────────────────────────
  // Pipeline header — ESP → MQTT → wmbusmeters → HA
  // Each node shows a status dot and a one-line metric. Click drills down
  // into a workspace panel below. The horizontal arrows carry the current
  // telegrams/min rate so the user sees data flowing through every stage.
  // ──────────────────────────────────────────────────────────────────────
  function pipelineHeader(model) {
    const data = state.data || {};
    const pipe = model.pipe || {};
    const mqtt = model.mqtt || {};
    const esp  = (data.esp || {}).diag || {};
    const espRateFromDiag = model.rate_source === "esp";
    const cur  = Number(model.rate_current_min || 0);
    const rateLabel = `${cur}/min`;

    const cls = (active) => state.workspace === active ? "pipeline-node active" : "pipeline-node";
    // When the bridge is not updating (stale), the snapshot is last-known, not
    // live — grey every pipeline dot so the tiles don't show stale green next to
    // the "stale data" banner (honest witness, never a green lie).
    const bridgeStale = model.bridge_alive === false;
    // .dot.ok = green, .dot.warn = yellow, .dot.bad = red (CSS standalone rules)
    // "live" adds a soft glow to signal real-time activity (rate > 0).
    const dot = (ok, warn, live) => {
      if (bridgeStale) return `<span class="dot"></span>`;
      const cls = ok ? (live ? "ok live" : "ok") : (warn ? "warn" : "bad");
      return `<span class="dot ${cls}"></span>`;
    };
    // Expand affordance: every pipeline tile is a button that opens its workspace
    // below. Show ▾ (collapsed) / ▲ (this tile's workspace is open) so it reads as
    // expandable rather than static.
    const chevron = (ws) => `<div class="pipeline-chevron" aria-hidden="true" style="text-align:center;font-size:15px;letter-spacing:3px;line-height:1;color:var(--status-quiet);margin-top:6px;">${state.workspace === ws ? "▲▲▲" : "▾▾▾"}</div>`;

    const meterCount     = Number(model.meter_count || 0);
    const candidateCount = Number(model.candidate_count || 0);
    const rawCount       = Number(model.raw_count || 0);
    const decodedCount   = Number(model.decoded_count || 0);
    const hasLiveRate    = cur > 0;

    // Multi-ESP support: webui.py exposes esp.devices[] with status based on
    // the primary wmbus/+/telegram topic: online <=2 min, warn <=5 min,
    // offline after that. diag/summary is displayed as context only.
    const espPayload       = data.esp || {};
    const espDevicesAll    = asArray(espPayload.devices);
    const espActiveDevices = espDevicesAll.filter(d => d && d.active);
    const espOnlineDevices = espDevicesAll.filter(d => d && d.health === "online");
    const espWarnDevices   = espDevicesAll.filter(d => d && d.health === "warn");
    // Freshest RAW telegram source exposed by webui.py. This is the source of
    // truth for the main tile; retained or stale diag/summary data must not
    // make another ESP look like the currently used receiver.
    const currentRawDevice = String(model.current_raw_esp_device || espPayload.current_raw_device || "").trim();
    const currentRawTopic  = String(model.current_raw_esp_topic  || espPayload.current_raw_topic  || "").trim();
    const sourceDeviceObj  = currentRawDevice
      ? espDevicesAll.find(d => d && d.name === currentRawDevice)
      : null;
    const espCount         = Number(espPayload.devices_count || espActiveDevices.length || 0);
    const isMultiEsp       = espCount > 1;
    const espTitle         = isMultiEsp ? `${espCount} × ESP` : "ESP";
    // Always-on health aggregate (#24): when an ESP that publishes /health stops
    // pulsing, surface it on the TILE too — not only in the workspace detail —
    // so a healthy rate from another ESP can't keep the tile fully green while a
    // receiver is silent. Only triggers for health-reporting ESPs (old firmware
    // without /health stays "unknown" and never trips this).
    const espHealthAgg     = espPayload.health_aggregate || {state: "unknown"};
    const espSomeStale     = espHealthAgg.state === "some_stale";
    const espStoppedNames  = asArray(espHealthAgg.stopped).join(", ");
    const raw15m           = Number(model.raw_15m || 0);
    // Telegrams are the primary sign of life. A live telegram rate
    // (rate_current_min > 0, which webui.py zeroes once it is older than 90 s)
    // means the ESP feeding them is alive by definition — even if the separate
    // per-device telegram tracker (status_esp_telegram_devices.tsv, written by a
    // second mosquitto_sub in 13-esp.sh) has lagged its last_telegram_epoch into
    // the "offline" window. The per-device health only refines the state when no
    // live rate is available (brief gap between telegrams, or multiple ESPs).
    const espOnline        = hasLiveRate || (sourceDeviceObj ? sourceDeviceObj.health === "online" : espOnlineDevices.length > 0);
    const espWarn          = !espOnline && (sourceDeviceObj ? sourceDeviceObj.health === "warn" : espWarnDevices.length > 0);
    const espSeen          = hasLiveRate || !!sourceDeviceObj || espDevicesAll.length > 0 || (esp && Object.keys(esp).length > 0) || raw15m > 0;
    const espRssi          = esp.avg_ok_rssi ? `${esp.avg_ok_rssi} dBm` : "—";

    // Status text + rate. The rate comes from model.rate_current_min which
    // status_model() already populates either from ESP's diag.total (when
    // rate_source=="esp") or from bridge.sh's own per-minute counter.
    const rateSuffix = cur > 0 ? ` · ${cur}/min` : "";
    let espStatus = t("pipeline_esp_none", "n/a");
    if (espOnline) {
      espStatus = t("pipeline_esp_active", "active") + rateSuffix;
    } else if (espWarn) {
      espStatus = t("silent_label", "silent") + rateSuffix;
    } else if (espSeen) {
      espStatus = t("offline_label", "offline") + rateSuffix;
    }

    // Source topic — always prefer the backend's freshest RAW telegram source.
    // Keep the old device-list fallback only for backward compatibility with
    // older backends that do not expose current_raw_esp_* yet.
    const primaryDeviceObj = sourceDeviceObj || espActiveDevices[0] || espDevicesAll[0];
    const primaryTopic = currentRawTopic
      || (primaryDeviceObj && primaryDeviceObj.topic)
      || (esp && esp._topic)
      || "";
    const topicParts = primaryTopic ? primaryTopic.split("/") : [];
    const primaryDevice = currentRawDevice
      || (topicParts.length >= 2 ? topicParts[1] : (primaryTopic || "—"));

    const espVisibleLine = `${candidateCount} ${t("pipeline_visible_count", "widocznych")} · ${escapeHtml(espRssi)}`;
    // Device line strategy:
    // - multi-ESP -> list ALL active devices (up to 3, "+N" overflow), so every
    //   active ESP stays visible. Without this, currentRawDevice (the freshest
    //   single source) would hide the others — observed in the field.
    // - single ESP -> prefer the freshest RAW source from current_raw_esp_device,
    //   falling back to the lone active device. Keeps stale retained diag/summary
    //   from another ESP from sneaking into the label (see 12d93fd).
    const espDeviceSource = espActiveDevices.length > 0 ? espActiveDevices : espDevicesAll.slice(0, 1);
    const espDeviceLine = isMultiEsp
      ? espDeviceSource.slice(0, 3).map(d => d.name).join(", ") + (espDeviceSource.length > 3 ? ` +${espDeviceSource.length - 3}` : "")
      : (currentRawDevice || primaryDevice);

    // ─── MQTT broker identity ($SYS) ───
    // brand + version read from $SYS, plus native/other (HA's own broker vs an
    // external one like EMQX). Lets the user see at a glance which broker the
    // add-on actually talks to — e.g. after repointing it at the wrong broker.
    const brokerBrand = String(model.broker_brand || "").trim();
    const brokerVer = String(model.broker_version || "").trim();
    const brokerLabel = brokerBrand
      ? `${brokerBrand}${brokerVer ? " " + brokerVer : ""} (${model.broker_native === true ? t("broker_native", "native") : t("broker_other", "other")})`
      : "";

    // ─── wmbusmeters node ───
    // "received / decoded" — raw telegram count vs successfully decoded JSON.
    // The ratio tells the user how much of the air is actually their meters.
    const wmbusLine = `${rawCount} / ${decodedCount}`;
    const wmbusLabel = meterCount > 0
      ? t("pipeline_wmbus_dec_list", "DEC + LIST")  // both instances run
      : t("pipeline_wmbus_listen_only", "LISTEN");   // single instance, no decode targets yet
    const wmbusOk = !!model.wmbus_ok;
    const wmbusWarn = candidateCount > 0 && meterCount === 0;  // hearing but nothing configured
    const haPublishedTime = fmtClock(pipe.discovery_published_at || "");
    const haStatus = model.discovery_ok
      ? (haPublishedTime
          ? t("pipeline_ha_published_at", "published at {time}", {time: haPublishedTime})
          : t("pipeline_ha_published", "published"))
      : t("pipeline_ha_pending", "pending");
    // MQTT->HA healthcheck (model.ha_link). "ok" = HA confirmed (native broker or
    // a seen "online" birth) → green. "unknown" = non-native broker with no HA
    // confirmation → NOT green: publishing Discovery to a broker HA does not
    // consume is not success, so show neutral grey + "HA unconfirmed" (honest
    // witness, never a green lie). It stays a soft/neutral signal — not a hard
    // alarm — so an intentional external broker that HA also uses is not accused.
    const haLink = String(model.ha_link || "unknown");
    const haVerification = String(model.ha_verification || "unavailable");
    let haDot, haText;
    if (haLink === "ok") {
      // HA presence confirmed; green regardless of Discovery timing. When the
      // opt-in verification round-trip succeeded, label it as "verified".
      haDot = dot(true, false, hasLiveRate);
      if (haVerification === "verified") {
        haText = t("pipeline_ha_verified", "HA verified");
      } else {
        haText = model.discovery_ok ? haStatus : t("pipeline_ha_detected", "HA detected");
      }
    } else if (haLink === "not_created") {
      // Strongest negative: HA reachable but did NOT create our canary entity.
      // Definitive "wrong broker / Discovery not consumed" verdict.
      haDot = dot(false, false, false);
      haText = t("pipeline_ha_not_created", "HA NOT creating entities");
    } else if (haLink === "unknown") {
      haDot = `<span class="dot"></span>`;
      haText = t("pipeline_ha_unconfirmed", "HA unconfirmed");
    } else {
      haDot = `<span class="dot"></span>`;
      haText = haStatus;
    }

    const mbus = (state.data && state.data.mbus) || {};
    // Shown while the engine runs, whatever its last event was: the state
    // used to be taken from the decoder's last line, so with one silent meter
    // beside answering ones it flipped every poll and the row came and went.
    // Counted per meter instead - its last answer against its last silence.
    const wiredRows = Object.values(mbus.meters || {}).filter((m) => m);
    const wiredAnswering = wiredRows.filter((m) =>
      Number(m.last_ok_epoch || 0) > 0 && Number(m.last_ok_epoch || 0) >= Number(m.last_silent_epoch || 0)).length;
    const wiredTotal = Math.max(Number(mbus.meters_configured || 0), wiredRows.length);
    const wiredAll = wiredTotal > 0 && wiredAnswering >= wiredTotal;
    const wiredDot = dot(wiredAll, wiredAnswering > 0, wiredAll);
    const wiredRunning = ["ok", "partial", "no_reply", "damaged_frames", "not_mbus_traffic", "starting"]
      .includes(String(mbus.state || ""));
    const wiredPipeline = wiredRunning ? `
      <div style="margin-top:14px;padding-top:14px;border-top:1px solid var(--border);">
        <div style="font-size:11px;color:var(--muted);font-weight:700;margin-bottom:8px;">${escapeHtml(t("pipeline_wired_active", "WIRED M-BUS · ACTIVE"))}</div>
        <div class="pipeline">
          <div class="pipeline-node"><div class="pipeline-icon">🔢</div><div class="pipeline-title">M-Bus</div><div class="pipeline-meta">${wiredDot} ${escapeHtml(
            t("pipeline_wired_answering", "{x} of {y} answer").replace("{x}", String(wiredAnswering)).replace("{y}", String(wiredTotal)))}</div></div>
          <div class="pipeline-arrow"><span>${escapeHtml(mbus.bus_alias || "M-Bus")}</span></div>
          <div class="pipeline-node"><div class="pipeline-icon">🔌</div><div class="pipeline-title">${escapeHtml(t("pipeline_serial_master", "serial master"))}</div><div class="pipeline-meta">${dot(wiredAnswering > 0, false, wiredAnswering > 0)} ${escapeHtml(
            wiredAnswering > 0 ? t("pipeline_wired_receiving", "receiving") : t((MBUS_HEALTH[mbus.state] || MBUS_HEALTH.unknown).key, String(mbus.state || "")))}</div></div>
          <div class="pipeline-arrow"></div>
          <div class="pipeline-node"><div class="pipeline-icon">⚙</div><div class="pipeline-title">wmbusmeters</div><div class="pipeline-meta">${dot(true, false, true)} ${escapeHtml(t("pipeline_wmbus_polling", "polling"))}</div></div>
          <div class="pipeline-arrow"></div>
          <div class="pipeline-node"><div class="pipeline-icon">📨🏠</div><div class="pipeline-title">MQTT + HA</div><div class="pipeline-meta">${dot(!!model.mqtt_ok, !model.mqtt_ok, !!model.mqtt_ok)} ${escapeHtml(model.mqtt_ok ? t("pipeline_mqtt_online", "online") : t("pipeline_mqtt_offline", "offline"))}</div></div>
        </div>
      </div>` : "";

    const nodeState = (ok, warn) => bridgeStale ? "unknown" : ok ? "ok" : warn ? "warn" : "bad";
    const flow = {
      devices: espDevicesAll,
      stale: bridgeStale,
      rate: cur,
      mqtt: {state: nodeState(!!model.mqtt_ok, false),
             text: model.mqtt_ok ? t("pipeline_mqtt_online", "online") : t("pipeline_mqtt_offline", "offline"),
             sub: brokerLabel || ((mqtt.host || "—") + (mqtt.port ? ":" + mqtt.port : ""))},
      wmbus: {state: nodeState(wmbusOk, wmbusWarn), text: wmbusLabel, sub: wmbusLine,
              title: t("pipeline_wmbus_tooltip", "received / decoded")},
      instances: flowInstances(model, {nodeState, wmbusOk, meterCount, candidateCount, decodedCount,
                                       wiredRunning, wiredAnswering, wiredTotal, wiredAll}),
      ha: {state: haLink === "ok" ? nodeState(true, false) : haLink === "not_created" ? nodeState(false, false) : "unknown",
           text: haText, sub: `${meterCount} ${t("pipeline_ha_entities_short", "entit.")}`},
    };
    return `
      <section class="section">
        ${flowChips(flow, model)}
        ${flowDiagram(flow)}
        ${pipelineWorkspace(model)}
      </section>
    `;
  }

  // Drill-down panel under the pipeline diagram. Shown only when a node is
  // selected (state.workspace != null). Closes via [← Powrót] button.
  function pipelineWorkspace(model) {
    if (!state.workspace) return "";
    const data = state.data || {};
    const back = `
      <div class="workspace-back">
        <button class="btn" data-action="close-workspace" type="button">← ${escapeHtml(t("workspace_back", "Back"))}</button>
      </div>`;
    let body = "";
    if (state.workspace === "esp") {
      const esp = data.esp || {};
      const sug  = esp.suggestion || {};
      const devices = asArray(esp.devices);
      // Multi-device table — one row per ESP receiver heard by the bridge.
      // Green = telegram heard within 2 minutes, orange = telegram silence
      // between 2 and 5 minutes, red = no telegram for more than 5 minutes.
      const activeDevs = devices.filter(d => d && d.active);
      const totalDevs  = devices.length;
      const counter    = (totalDevs > activeDevs.length)
        ? `${activeDevs.length} / ${totalDevs}`
        : `${totalDevs}`;
      const devicesTable = devices.length ? `
        <h4 style="margin-top:14px;">📡 ${escapeHtml(t("workspace_esp_devices_title", "Connected ESP devices"))}
          <span style="font-size:11px;color:var(--text-subtle);font-weight:400;margin-left:6px;">${counter}</span>
        </h4>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>${escapeHtml(t("workspace_esp_device_status", "Status"))}</th>
                <th>${escapeHtml(t("workspace_esp_device_name", "Device"))}</th>
                <th>${escapeHtml(t("workspace_esp_device_topic", "Topic"))}</th>
                <th style="text-align:right;">${escapeHtml(t("workspace_esp_device_telegrams", "Telegrams"))}</th>
                <th style="text-align:center;">${escapeHtml(t("esp_health_ear", "Reception"))}</th>
                <th style="text-align:center;">${escapeHtml(t("workspace_esp_device_diag", "Diag"))}</th>
                <th>${escapeHtml(t("workspace_esp_device_last_event", "Last event"))}</th>
              </tr>
            </thead>
            <tbody>
              ${devices.map(d => {
                const epoch = Number(d.last_seen_epoch || 0);
                const when = epoch > 0 ? new Date(epoch * 1000).toLocaleString() : "—";
                const health = String(d.health || (d.active ? "online" : "offline"));
                const isOffline = health === "offline";
                const rowStyle = isOffline ? "opacity:0.65;" : "";
                const statusMeta = health === "online"
                  ? {cls: "ok live", label: t("pipeline_esp_active", "active")}
                  : (health === "warn"
                      ? {cls: "warn", label: t("silent_label", "silent")}
                      : {cls: "bad", label: t("offline_label", "offline")});
                const statusCell = `<span class="dot ${statusMeta.cls}" style="margin-right:5px;"></span>${escapeHtml(statusMeta.label)}`;
                const tgCount = Number(d.telegram_count || 0);
                const tgCell  = tgCount > 0 ? String(tgCount) : "—";
                const diagCell = d.has_diag
                  ? `<span class="pill ok" style="font-size:10px;">✓</span>`
                  : `<span class="pill muted" style="font-size:10px;">—</span>`;
                // Per-device radio reception from the always-on health pulse.
                // NOTE: d.radio_health (the pulse), NOT d.health (which is the
                // telegram-age status string used by the STATUS column above).
                const dh = d.radio_health || {state: "unknown"};
                let rxCell;
                if (dh.state === "alive") {
                  const sec = Number(dh.sec_since_last_rx);
                  const rxDot = dh.hears === true ? "ok live" : "warn";
                  const rxVal = sec < 0 ? "—" : `${sec}s`;
                  // Reception only (chip + seconds since last frame). No RSSI band:
                  // RSSI proved untrustworthy across boards (see webui.py note).
                  rxCell = `<span class="dot ${rxDot}" style="margin-right:4px;"></span>${dh.chip ? escapeHtml(String(dh.chip)) + " · " : ""}${escapeHtml(rxVal)}`;
                } else if (dh.state === "stale") {
                  rxCell = `<span class="pill muted" style="font-size:10px;">${escapeHtml(t("esp_health_stopped_short", "stopped"))}</span>`;
                } else {
                  rxCell = `<span class="pill muted" style="font-size:10px;">—</span>`;
                }
                return `
                  <tr style="${rowStyle}">
                    <td style="white-space:nowrap;font-size:11px;">${statusCell}</td>
                    <td><strong>${escapeHtml(d.name || "—")}</strong></td>
                    <td class="mono" style="font-size:11px;color:var(--text-soft);">${escapeHtml(d.topic || "—")}</td>
                    <td style="text-align:right;font-family:monospace;font-size:12px;">${escapeHtml(tgCell)}</td>
                    <td style="text-align:center;white-space:nowrap;font-size:11px;">${rxCell}</td>
                    <td style="text-align:center;">${diagCell}</td>
                    <td style="white-space:nowrap;font-size:11px;">${escapeHtml(when)}</td>
                  </tr>`;
              }).join("")}
            </tbody>
          </table>
        </div>
        ${totalDevs > activeDevs.length ? `<p style="font-size:11px;color:var(--text-subtle);margin:8px 0 0;">⚠ ${escapeHtml(t("workspace_esp_stale_hint", "Stale entries are from MQTT retained messages or past sessions. They don't count toward the active ESP badge."))}</p>` : ""}` : "";
      // Always-on radio health AGGREGATE (#24: never hide a dead ESP). Computed
      // across all ESPs that publish wmbus/<device>/health, independent of the
      // ESP's diagnostic_mode. Per-device detail (chip + ear) lives in the table
      // "Reception" column below; this headline is the one-glance verdict.
      const agg = esp.health_aggregate || {state: "unknown"};
      let espHealthBlock;
      if (agg.state === "alive") {
        const txt = Number(agg.total) > 1
          ? `${t("esp_health_all_alive", "all ESP alive")} (${agg.total})`
          : `${t("esp_health_alive", "ESP alive")}${agg.chip ? " · " + agg.chip : ""}`;
        espHealthBlock = `
          <div class="kv">
            <div>${escapeHtml(t("esp_health_label", "Radio (always-on)"))}</div>
            <div><span class="dot ok live" style="margin-right:5px;"></span>${escapeHtml(txt)}</div>
          </div>`;
      } else if (agg.state === "some_stale") {
        // At least one ESP stopped publishing. Name the stopped ones — firmware
        // is proven to support /health, so this never suggests a firmware update.
        const names = asArray(agg.stopped).join(", ");
        const txt = Number(agg.total) > 1
          ? `${agg.stale}/${agg.total} ${t("esp_health_some_stopped", "ESP stopped publishing")}: ${names}`
          : t("esp_health_stale", "Health pulse stopped — the ESP stopped publishing (powered off or lost connection)");
        espHealthBlock = `<p style="font-size:11px;color:var(--text-subtle);margin:8px 0 0;">⚪ ${escapeHtml(txt)}</p>`;
      } else {
        espHealthBlock = `<p style="font-size:11px;color:var(--text-subtle);margin:8px 0 0;">⚪ ${escapeHtml(t("esp_health_unknown", "No health pulse from ESP — needs ESP firmware with the health pulse (or the ESP hasn't published yet)"))}</p>`;
      }
      body = `
        <h3>📡 ESP — ${escapeHtml(t("workspace_esp_title", "ESP diagnostics"))}</h3>
        ${espHealthBlock}
        ${devicesTable}
        ${Object.keys(sug).length ? `<h4 style="margin-top:14px;">💡 ${escapeHtml(t("webui_suggestion", "Suggestion"))}</h4>${objectKv(sug)}` : ""}
      `;
    } else if (state.workspace === "mqtt") {
      const mqtt = model.mqtt || {};
      const cfg  = model.cfg  || {};
      // Auto-detected connection facts ($SYS): broker software, client count,
      // HA presence on this broker, TLS capability — "what am I connected to".
      const brokerBrand = String(model.broker_brand || "").trim();
      const brokerVer   = String(model.broker_version || "").trim();
      const brokerSw = brokerBrand
        ? `${brokerBrand}${brokerVer ? " " + brokerVer : ""} (${model.broker_native === true ? t("broker_native", "native") : t("broker_other", "other")})`
        : (String(model.broker_sys || "") === "denied"
            ? t("broker_sys_denied", "unknown — the broker does not share $SYS with the add-on (its ACL)")
            : "—");
      const brokerClients = String(model.broker_clients || "").trim();
      const haLink = String(model.ha_link || "unknown");
      const haOnBroker = haLink === "ok"
        ? (String(model.ha_verification || "") === "verified" ? "✓ " + t("ha_verified_short", "verified") : "✓")
        : (haLink === "not_created" ? "✗ " + t("ha_not_created_short", "not creating entities")
        : (haLink === "mqtt_down" ? "—" : "?"));
      const tlsVal = model.mqtt_tls_supported === true
        ? "✓"
        : (t("tls_not_supported", "not supported") + (model.mqtt_tls_intent === true ? " (port 8883 → 1883)" : ""));
      body = `
        <h3>📨 MQTT</h3>
        <div class="kv">
          <div>${escapeHtml(t("workspace_mqtt_host", "Broker"))}</div><div>${escapeHtml((mqtt.host || "—") + (mqtt.port ? ":" + mqtt.port : ""))}</div>
          <div>${escapeHtml(t("workspace_mqtt_software", "Broker software"))}</div><div>${escapeHtml(brokerSw)}</div>
          <div>${escapeHtml(t("workspace_mqtt_state", "Connected"))}</div><div>${model.mqtt_ok ? "✓ yes" : "✗ no"}</div>
          ${brokerClients ? `<div>${escapeHtml(t("workspace_mqtt_clients", "Clients"))}</div><div>${escapeHtml(brokerClients)}</div>` : ""}
          <div>${escapeHtml(t("workspace_mqtt_ha", "HA on this broker"))}</div><div>${haOnBroker}</div>
          <div>TLS</div><div>${escapeHtml(tlsVal)}</div>
          <div>${escapeHtml(t("workspace_mqtt_raw_topic", "RAW topic"))}</div><div class="mono">${escapeHtml(cfg.raw_topic || "—")}</div>
          <div>${escapeHtml(t("workspace_mqtt_state_prefix", "State prefix"))}</div><div class="mono">${escapeHtml(cfg.state_prefix || "—")}</div>
          <div>${escapeHtml(t("workspace_mqtt_discovery_prefix", "Discovery prefix"))}</div><div class="mono">${escapeHtml(cfg.discovery_prefix || "—")}</div>
        </div>
      `;
    } else if (state.workspace === "wmbus") {
      const pipe = model.pipe || {};
      const meterCount = Number(model.meter_count || 0);
      const candidateCount = Number(model.candidate_count || 0);
      // wmbusmeters version: strip the "wmbusmeters: " prefix from the runtime
      // line so the cell shows the version only. Build commit (short) goes in
      // parentheses when known. Empty string falls back to "—".
      const wmRuntime = String(model.wmbusmeters_runtime || "").replace(/^wmbusmeters:\s*/, "").trim();
      const wmCommit  = String(model.wmbusmeters_build_commit || "").trim();
      const wmVerCell = wmRuntime
        ? (wmCommit ? `${wmRuntime} (commit ${wmCommit})` : wmRuntime)
        : "—";
      // Storage medium of the data directory (detected once at bridge start):
      // the kind, then disk and model; a virtual machine is named because its
      // virtual disk reports whatever the hypervisor says.
      const st = model.storage || {};
      const stKind = String(st.kind || "");
      const stDetail = [st.disk, st.model].map(x => String(x || "").trim()).filter(Boolean).join(" · ");
      const stCell = stKind
        ? `${escapeHtml(t("storage_kind_" + stKind, stKind))}`
          + (stDetail ? ` <span class="mono" style="color:var(--muted);font-size:11px;">${escapeHtml(stDetail)}</span>` : "")
          + (st.vm ? `<div style="color:var(--muted);font-size:11px;">${escapeHtml(t("storage_vm", "virtual machine"))}: ${escapeHtml(st.vm)}</div>` : "")
        : "—";
      body = `
        <h3>⚙ wmbusmeters</h3>
        <div class="kv">
          <div>${escapeHtml(t("workspace_wmbus_decode", "DECODE instance"))}</div><div>${pipe.wmbusmeters_running ? "🟢 running" : "🔴 down"} — ${meterCount} ${escapeHtml(t("workspace_wmbus_meters_configured", "meters configured"))}</div>
          <div>${escapeHtml(t("workspace_wmbus_listen", "LISTEN instance"))}</div><div>🟢 ${escapeHtml(t("workspace_wmbus_listen_desc", "parallel — always-on candidate visibility"))}</div>
          <div>${escapeHtml(t("workspace_wmbus_candidates", "Candidates in air"))}</div><div>${candidateCount}</div>
          <div>${escapeHtml(t("workspace_wmbus_decoded_total", "Decoded telegrams (session)"))}</div><div>${Number(model.decoded_count || 0)}</div>
          <div>${escapeHtml(t("workspace_wmbus_last_decoded", "Last decoded"))}</div><div>${fmtTime(pipe.last_decoded_seen)}</div>
          <div>${escapeHtml(t("workspace_wmbus_version", "wmbusmeters version"))}</div><div class="mono">${escapeHtml(wmVerCell)}</div>
          <div>${escapeHtml(t("workspace_wmbus_storage", "Data storage"))}</div><div>${stCell}</div>
        </div>
        <div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn danger-outline" data-action="restart" type="button">${escapeHtml(t("restart_addon", "Restart add-on"))}</button>
        </div>
      `;
    } else if (state.workspace === "ha") {
      const cfg  = model.cfg || {};
      const meterCount = Number(model.meter_count || 0);
      // HA entity verification row (PRD #2 round-trip via HA Core API). Surface
      // both the verdict and, when unavailable, a precise actionable reason so
      // the user knows what to flip — instead of staring at a silent "unconfirmed".
      const haV = String(model.ha_verification || "unavailable");
      const haVReason = String(model.ha_verification_reason || "").trim();
      let verifyLine;
      if (haV === "verified") {
        verifyLine = `✓ ${escapeHtml(t("ha_verify_verified", "HA is creating entities (verified)"))}`;
      } else if (haV === "not_created") {
        verifyLine = `<span style="color:var(--status-bad-strong);">✗ ${escapeHtml(t("ha_verify_not_created", "HA is NOT creating entities"))}</span>`;
      } else if (haV === "pending") {
        verifyLine = `⌛ ${escapeHtml(t("ha_verify_pending", "Verification in progress (~90 s)…"))}`;
      } else if (haVReason === "disabled" && model.broker_native === true) {
        // Native HA broker: HA presence is authoritative (entities exist by
        // definition — see webui.py ha_link), so the panel already shows a green
        // HA tile. Nagging the user to enable verify_ha_entities to "verify"
        // what is already known would contradict that tile. Honest-witness: show
        // a soft positive instead of the actionable hint. Only when the feature
        // is merely off — real opt-in failures (network/auth/…) still surface.
        verifyLine = `✓ ${escapeHtml(t("ha_verify_native_implied", "confirmed via HA's native broker"))}`;
      } else {
        // unavailable + a localised reason if known. "disabled" gets the
        // strongest hint because it is the only reason the user can fix from
        // inside the add-on. Empty reason (status file not written yet) just
        // shows the headline — no awkward "Not available — unavailable".
        const reasonFallback = {
          disabled:      "off — enable verify_ha_entities in the add-on options",
          no_token:      "no SUPERVISOR_TOKEN (Docker standalone)",
          no_curl:       "curl not available in the image (please report)",
          no_payload:    "failed to build the verification request",
          auth_error:    "HA Core API auth error — check homeassistant_api",
          network_error: "network error reaching HA Core API",
          api_error:     "unexpected response from HA Core API",
        };
        const headline = escapeHtml(t("ha_verify_unavailable", "Not available"));
        if (haVReason && reasonFallback[haVReason]) {
          const reasonKey = "ha_verify_reason_" + haVReason;
          verifyLine = `⚪ ${headline} — ${escapeHtml(t(reasonKey, reasonFallback[haVReason]))}`;
        } else {
          verifyLine = `⚪ ${headline}`;
        }
      }
      body = `
        <h3>🏠 ${escapeHtml(t("workspace_ha_title", "Home Assistant"))}</h3>
        <div class="kv">
          <div>${escapeHtml(t("discovery_label", "Discovery"))}</div><div>${model.discovery_ok ? "✓ published" : "✗ pending"}</div>
          <div>${escapeHtml(t("workspace_ha_prefix", "Discovery prefix"))}</div><div class="mono">${escapeHtml(cfg.discovery_prefix || "—")}</div>
          <div>${escapeHtml(t("workspace_ha_state_prefix", "State prefix"))}</div><div class="mono">${escapeHtml(cfg.state_prefix || "—")}</div>
          <div>${escapeHtml(t("workspace_ha_entities", "Entities published"))}</div><div>${meterCount}</div>
          <div>${escapeHtml(t("ha_verify_title", "HA entity verification"))}</div><div>${verifyLine}</div>
        </div>
      `;
    }
    return `<div class="pipeline-workspace">${back}${body}</div>`;
  }

  // ──────────────────────────────────────────────────────────────────────
  // Sparkline — inline SVG polyline of the last 15 minutes of telegrams/min.
  // Bars (not line) chosen because rate fluctuates discretely per minute.
  // Hovering a bar shows the exact value as a native tooltip.
  // ──────────────────────────────────────────────────────────────────────
  function sparkline15min(history) {
    const rows = asArray(history);
    if (!rows.length) {
      return `<div style="font-size:11px;color:var(--muted);">${escapeHtml(t("sparkline_no_data", "No data yet — wait for the first minute boundary"))}</div>`;
    }
    const max = Math.max(1, ...rows.map(r => Number(r.count || 0)));
    const W = 280, H = 56, gap = 2;
    const barW = Math.max(2, Math.floor((W - (rows.length - 1) * gap) / rows.length));
    const bars = rows.map((r, i) => {
      const v = Number(r.count || 0);
      const h = Math.max(1, Math.round((v / max) * (H - 4)));
      const x = i * (barW + gap);
      const y = H - h;
      return `<rect x="${x}" y="${y}" width="${barW}" height="${h}" rx="1" style="fill:var(--chart-bar)"><title>${escapeHtml(String(v))} tel/min</title></rect>`;
    }).join("");
    return `
      <svg class="sparkline" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="width:100%;max-width:${W}px;height:${H}px;display:block;">
        ${bars}
      </svg>
      <div style="display:flex;justify-content:space-between;font-size:10px;color:var(--muted);margin-top:2px;">
        <span>−${rows.length} min</span>
        <span>${escapeHtml(t("sparkline_axis_now", "now"))}</span>
      </div>
    `;
  }

  function dashboard() {
    const data = state.data || {};
    const model = data.model || {};
    const allMeters = asArray(data.meters);
    const meterCount = Number(model.meter_count || 0);
    const candidateCount = Number(model.candidate_count || 0);

    const pending = pendingMeters();

    const topSection = pipelineHeader(model);

    // When the user has no configured meters yet, the meters table would
    // be empty and we'd be showing the candidates table separately — which
    // duplicates the Discover (Odbierane) page. Instead show a single CTA
    // pointing the user to Odbierane so adding the first meter is one click
    // away. After meters are configured, this section shows them.
    const metersSection = meterCount === 0
      ? `
        <section class="section">
          <div class="empty" style="display:flex;flex-direction:column;align-items:center;gap:12px;padding:30px 20px;text-align:center;">
            <span style="font-size:32px;">📡</span>
            <div>
              <strong style="color:var(--text-label);display:block;margin-bottom:4px;">${escapeHtml(t("dashboard_no_meters_title", "No configured meters yet"))}</strong>
              <div style="font-size:12px;color:var(--text-subtle);">
                ${candidateCount > 0
                  ? escapeHtml(t("dashboard_no_meters_with_candidates", "We're hearing {n} IDs in the air. Go to Received / Search to identify and add yours.").replace("{n}", String(candidateCount)))
                  : escapeHtml(t("dashboard_no_meters_idle", "Waiting for telegrams. Make sure your ESP receiver is publishing to the configured MQTT topic."))}
              </div>
            </div>
            <a href="#discover" class="btn primary">
              ${escapeHtml(t("dashboard_go_to_discover", "Go to Received / Search"))} →
            </a>
          </div>
        </section>`
      : `
        <section class="section">
          <div class="section-head"><h2>${escapeHtml(t("webui_recent_meters", "Recent meters"))}</h2><span>${allMeters.length} ${escapeHtml(t("webui_shown", "shown"))}</span></div>
          ${meterTiles(allMeters)}
        </section>`;

    return `
      ${topSection}

      ${dashboardPendingPanel(pending, model, data.analysis || {})}

      ${metersSection}
    `;
  }

  // ──────────────────────────────────────────────────────────────────────
  // Panel flow: boards → MQTT → wmbusmeters → HA, drawn live.
  // Every board the add-on hears gets a node, an antenna and a line in its
  // own colour; the line's width follows its frames per minute and dots run
  // along it while frames come in. A silent board turns dashed grey. On a
  // phone the same story is told top-down in HTML (the SVG would shrink to
  // unreadable text).
  // ──────────────────────────────────────────────────────────────────────
  const FLOW_PALETTE = ["var(--board-1)", "var(--board-2)", "var(--board-3)", "var(--board-4)", "var(--board-5)", "var(--board-6)",
                        "var(--board-7)", "var(--board-8)", "var(--board-9)", "var(--board-10)", "var(--board-11)", "var(--board-12)"];
  const FLOW_NODE = {mqtt: "var(--flow-node-mqtt)", wmbus: "var(--flow-node-wmbus)", ha: "var(--flow-node-ha)"};
  const FLOW_STATE = {warn: "var(--flow-state-warn)", bad: "var(--flow-state-bad)", unknown: "var(--flow-state-unknown)"};

  // One colour per board, from its name: the same board keeps its colour on
  // every reload and device. A clash moves the later name (alphabetically)
  // to the next free colour.
  function flowBoardColors(names) {
    const out = new Map();
    const taken = new Set();
    [...new Set(names.filter(Boolean))].sort().forEach((n) => {
      let h = 0;
      for (const ch of n) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
      let i = h % FLOW_PALETTE.length;
      for (let k = 0; k < FLOW_PALETTE.length && taken.has(i); k++) i = (i + 1) % FLOW_PALETTE.length;
      taken.add(i);
      out.set(n, FLOW_PALETTE[i]);
    });
    return out;
  }

  function flowColors() {
    const data = state.data || {};
    const names = asArray((data.esp || {}).devices).map((d) => d && d.name);
    asArray(data.meters).forEach((m) => asArray(m.reception_esps).forEach((e) => names.push(e.esp)));
    return flowBoardColors(names);
  }

  function flowClip(s, n) {
    s = String(s || "");
    return s.length > n ? s.slice(0, n - 1) + "…" : s;
  }

  function flowBoardInfo(d, stale) {
    const live = !stale && d.health === "online";
    const warn = !stale && d.health === "warn";
    const fh = Number(d.frames_h);
    const perMin = Number.isFinite(fh) && d.frames_h !== null ? fh / 60 : null;
    const rateTxt = perMin === null ? "" : (perMin < 10 ? perMin.toFixed(1) : String(Math.round(perMin)));
    const sub = live
      ? (perMin === null ? t("flow_board_counting", "counting…")
        : t("flow_board_sub", "{rate}/min · {m} meters", {rate: rateTxt, m: d.meters_heard ?? "—"}))
      : t("flow_silent", "silent {age}", {age: fmtInterval(Number(d.telegram_age_s) || 0)});
    // Hover text: how the rate is counted (median of the last minutes, or the
    // hourly figure while those minutes are not counted yet).
    const how = d.rate_median_min !== null && d.rate_median_min !== undefined
      ? t("flow_board_rate_median", "frames/min: median of the last {n} min; meters: last hour", {n: d.rate_window_min || 15})
      : t("flow_board_rate_hourly", "frames/min and meters: last hour");
    const tip = live && perMin !== null ? `${sub} (${how})` : sub;
    return {live, warn, rate: Number.isFinite(fh) ? fh : 0, rateTxt, sub, tip};
  }

  function flowFocused(kind, key) {
    const f = state.flowFocus;
    if (!f) return false;
    if (kind === "board") return f.kind === "meter" ? f.boards.includes(key) : f.name === key;
    return f.kind === "meter" ? f.id === key : asArray(key).includes(f.name);
  }

  function flowChips(o, model) {
    const devs = asArray(o.devices);
    const online = devs.filter((d) => d && d.health === "online").length;
    const meters = asArray((state.data || {}).meters);
    const late = meters.filter((m) => {
      const ts = m.last_seen ? Date.parse(m.last_seen) : NaN;
      if (!Number.isFinite(ts)) return false;
      return meterRhythmStatus((Date.now() - ts) / 1000, m.avg_interval_s).label !== t("online_label", "online");
    }).length;
    const chip = (color, text) => `<span class="flow-chip" style="--c:${color}"><span class="flow-chip-dot"></span>${escapeHtml(text)}</span>`;
    const boardsColor = o.stale ? FLOW_STATE.unknown : online === devs.length && online > 0 ? "var(--flow-state-ok)" : online > 0 ? FLOW_STATE.warn : FLOW_STATE.bad;
    const stCol = (st, own) => st === "ok" ? own : FLOW_STATE[st] || FLOW_STATE.unknown;
    return `<div class="flow-chips">
      ${chip(boardsColor, t("flow_boards_live", "{n} of {m} boards sending", {n: online, m: devs.length}))}
      ${chip("var(--flow-candidates)", t("flow_frames_min", "{n} frames/min", {n: o.rate}))}
      ${chip(stCol(o.mqtt.state, FLOW_NODE.mqtt), `MQTT ${o.mqtt.text}`)}
      ${chip(stCol(o.ha.state, "var(--flow-ha-ok)"), o.ha.text)}
      ${meters.length ? chip(late ? FLOW_STATE.warn : "var(--flow-state-ok)", late
        ? t("flow_meters_late", "{n} meter(s) late", {n: late})
        : t("flow_meters_on_time", "all meters on time")) : ""}
    </div>`;
  }

  // The wmbusmeters instances the add-on runs, as the code wires them
  // (bridge-lib/12-pipeline.sh, 11-listen.sh, 15-external.sh, 14-mbus.sh):
  //   dec   the main instance, your configured meters -> decode stage -> HA
  //         (with no meters configured it only listens, for Received)
  //   ext   meters on external_* drivers; its JSON goes through a FIFO into
  //         the same decode stage
  //   list  pure listen, no meters: the candidates on Received / Search
  //   mbus  wired M-Bus, its own serial input, publishes its meters itself
  // Each one: {key, color, title, purpose, state, status, to: "decode" |
  // "candidates" | "ha", input: "raw" | "mbus"}.
  function flowInstances(model, c) {
    const data = state.data || {};
    const out = [];
    const running = (ok) => ok ? t("flow_st_running", "running") : t("flow_st_stopped", "stopped");
    const extMeters = asArray(data.meters).filter((m) => String(m.driver || "").startsWith("external_")).length;
    const reads = asArray(data.meters).filter((m) => m.source !== "mbus" && !String(m.driver || "").startsWith("external_"))
      .map((m) => Date.parse(m.last_seen || "")).filter(Number.isFinite);
    const lastRead = reads.length ? Math.max(...reads) : null;
    // Radio meters on built-in drivers: decoded ones plus those still
    // waiting for their first telegram (wired and external ones have their
    // own instance).
    const radioIds = new Set(asArray(data.meters)
      .filter((m) => m.source !== "mbus" && !String(m.driver || "").startsWith("external_"))
      .map((m) => String(m.id || m.meter_id || "")));
    asArray(data.pending_meters).forEach((m) => {
      if (!String((m && m.driver) || "").startsWith("external_")) radioIds.add(String((m && (m.id || m.meter_id)) || ""));
    });
    radioIds.delete("");
    const decMeters = radioIds.size;
    out.push({
      key: "dec", color: "var(--flow-inst-dec)", title: "wmbusmeters · DEC",
      purpose: c.meterCount > 0
        ? t("flow_inst_dec", "your meters ({n})", {n: decMeters})
        : t("flow_inst_dec_zero", "listening, no meters yet"),
      state: c.nodeState(c.wmbusOk, false),
      // The age of its newest reading, not pipeline.decoded_count: that
      // counter is overwritten with 0 by the RAW counter's status writes.
      status: `${running(c.wmbusOk)} · ${lastRead === null ? t("flow_no_reading", "no reading yet")
        : t("flow_last_read", "last reading {age} ago", {age: fmtInterval(Math.max(0, Math.round((Date.now() - lastRead) / 1000)))})}`,
      to: c.meterCount > 0 ? "decode" : "candidates", input: "raw",
    });
    const ext = model.external_instance || {};
    if (["running", "exited", "crash_loop"].includes(ext.state)) {
      out.push({
        key: "ext", color: "var(--flow-inst-ext)", title: "wmbusmeters · EXT",
        purpose: t("flow_inst_ext", "custom drivers ({n})", {n: Number(ext.meters) || extMeters}),
        state: ext.state === "running" ? "ok" : "bad",
        status: ext.state === "running" ? t("flow_st_running", "running")
          : ext.state === "crash_loop" ? t("flow_st_crash", "stopped after repeated crashes") : t("flow_st_exited", "exited"),
        to: "decode", input: "raw",
      });
    }
    if (c.meterCount > 0) {
      const fresh = asArray(data.candidates).some((r) => {
        const ts = r && r.last_seen ? Date.parse(r.last_seen) : NaN;
        return Number.isFinite(ts) && Date.now() - ts < 5 * 60 * 1000;
      });
      out.push({
        key: "list", color: "var(--flow-inst-list)", title: "wmbusmeters · LIST",
        purpose: t("flow_inst_list", "listening for other meters"),
        state: fresh ? "ok" : "warn",
        status: `${fresh ? t("flow_st_running", "running") : t("flow_st_idle", "nothing heard for 5 min")} · ${t("flow_candidates_sub", "{n} visible", {n: c.candidateCount})}`,
        to: "candidates", input: "raw",
      });
    }
    if (c.wiredRunning) {
      out.push({
        key: "mbus", color: "var(--flow-inst-mbus)", title: "wmbusmeters · M-Bus",
        purpose: t("flow_inst_mbus", "wired meters ({n})", {n: c.wiredTotal}),
        state: c.nodeState(c.wiredAll, c.wiredAnswering > 0),
        status: t("pipeline_wired_answering", "{x} of {y} answer").replace("{x}", String(c.wiredAnswering)).replace("{y}", String(c.wiredTotal)),
        to: "ha", input: "mbus",
      });
    }
    return out;
  }

  function flowDiagram(o) {
    const devs = asArray(o.devices).slice().sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));  // fixed order: by name, not by who spoke last
    const colors = flowColors();
    const focus = !!state.flowFocus;
    const inst = asArray(o.instances);
    const n = Math.max(1, devs.length);
    const compact = devs.length > 8;
    const bh = compact ? 30 : 46, gap = compact ? 6 : 10;
    const colH = devs.length ? n * bh + (n - 1) * gap : 0;
    const IH = 64, IG = 16;
    const instH = inst.length * IH + Math.max(0, inst.length - 1) * IG;
    const H = Math.max(colH, instH, 170) + 40;
    const cy = H / 2, top = (H - colH) / 2, itop = (H - instH) / 2;
    // Columns: boards | MQTT | instances | decode / Received | HA
    const BX = 44, BW = 190, MX = 290, MW = 150, IX = 500, IW = 250, DX = 810, DW = 175, HX = 1040, HW = 150, NH = 70;
    const W = HX + HW + 10;
    const maxRate = Math.max(1, ...devs.map((d) => Number(d.frames_h) || 0));
    const nodeColor = (st, own) => st === "ok" ? own : FLOW_STATE[st] || FLOW_STATE.unknown;
    const iy = (i) => itop + i * (IH + IG) + IH / 2;
    let boards = "", lines = "";
    devs.forEach((d, i) => {
      const lights = boardLightsOf(d.name);
      const info = flowBoardInfo(d, o.stale);
      const quiet = flowS1Quiet(d, info, lights, o.stale);
      if (quiet) info.sub = t("flow_s1_quiet", "S1 · last frame {age} ago", {age: fmtInterval(Number(d.telegram_age_s) || 0)});
      const hasLights = Object.keys(lights).length > 0;
      const y = top + i * (bh + gap), my = y + bh / 2;
      const own = colors.get(d.name) || FLOW_STATE.unknown;
      const c = flowBoardNodeColor(info, quiet, lights, own, o.stale);
      const hl = flowFocused("board", d.name) ? " hl" : "";
      const ey = cy + (n > 1 ? (i / (n - 1) - 0.5) * 40 : 0);
      const path = `M${BX + BW} ${my} C${BX + BW + 40} ${my} ${MX - 40} ${ey} ${MX} ${ey}`;
      const name = escapeHtml(d.name);
      lines += info.live
        ? `<path class="flow-line flow-dots${hl}" data-board="${name}" d="${path}" stroke-width="${(1.5 + 4.5 * info.rate / maxRate).toFixed(1)}" style="stroke:${c};--d:${(2.6 - 1.8 * info.rate / maxRate).toFixed(2)}s"/>`
        : `<path class="flow-line${hl}" data-board="${name}" d="${path}" stroke-width="1.2" stroke-dasharray="5 5" style="stroke:${c}"/>`;
      const dead = !info.live && !info.warn && !quiet;
      boards += `<g class="flow-ant${info.live ? " on" : ""}" transform="translate(22 ${my})" fill="none" stroke-width="1.6" stroke-linecap="round" style="stroke:${c}">
          <line x1="0" y1="-2" x2="0" y2="${compact ? 8 : 12}"/><path class="w1" d="M-5 -5 A7 7 0 0 1 5 -5"/>${compact ? "" : `<path class="w2" d="M-9 -9 A12.7 12.7 0 0 1 9 -9"/>`}
          ${dead ? `<line x1="-9" y1="-11" x2="9" y2="10" style="stroke:${FLOW_STATE.bad}"/>` : ""}</g>
        <g class="flow-board${hl}" data-board="${name}" data-action="open-workspace" data-ws="esp">
          <title>${name}${listenModeBands(d.listen_mode) ? ` · ${escapeHtml(listenModeBands(d.listen_mode))}` : ""} · ${escapeHtml(quiet ? info.sub : info.tip)}</title>
          <rect x="${BX}" y="${y}" width="${BW}" height="${bh}" rx="8" fill-opacity="0.14" style="fill:${c};stroke:${c}"${info.live || quiet ? "" : ` stroke-dasharray="4 3"`}/>
          ${compact
            ? `<text class="flow-t" x="${BX + 12}" y="${my}" dominant-baseline="central">${escapeHtml(flowClip(d.name, hasLights ? 10 : 14))}<tspan class="flow-s" style="fill:${c}"> ${info.live ? escapeHtml(info.rateTxt ? info.rateTxt + "/min" : "") : "—"}</tspan></text>`
            : `<text class="flow-t" x="${BX + 12}" y="${y + 17}" dominant-baseline="central">${escapeHtml(flowClip(d.name, listenModeBands(d.listen_mode) ? (hasLights ? 11 : 13) : (hasLights ? 15 : 20)))}${listenModeBands(d.listen_mode)
                 ? `<tspan class="flow-s2" dx="6">${escapeHtml(listenModeBands(d.listen_mode))}</tspan>` : ""}</text>
               <text class="flow-s" x="${BX + 12}" y="${y + 34}" dominant-baseline="central" style="fill:${c}">${escapeHtml(flowClip(info.sub, 25))}</text>`}
          ${lightDotsSvg(lights, BX + BW - 10, compact ? my : y + 17)}
        </g>`;
    });
    const icon = {
      mqtt: (x, y, c) => `<g stroke-width="1.2" style="fill:${c};stroke:${c}"><circle cx="${x}" cy="${y}" r="3.5"/><circle cx="${x + 9}" cy="${y - 7}" r="2.3"/><circle cx="${x + 9}" cy="${y + 7}" r="2.3"/><line x1="${x}" y1="${y}" x2="${x + 9}" y2="${y - 7}"/><line x1="${x}" y1="${y}" x2="${x + 9}" y2="${y + 7}"/></g>`,
      gear: (x, y, c) => `<g fill="none" stroke-width="1.8" stroke-linecap="round" style="stroke:${c}"><circle cx="${x + 4}" cy="${y}" r="4.5"/><line x1="${x + 4}" y1="${y - 9}" x2="${x + 4}" y2="${y - 7}"/><line x1="${x + 4}" y1="${y + 7}" x2="${x + 4}" y2="${y + 9}"/><line x1="${x - 5}" y1="${y}" x2="${x - 3}" y2="${y}"/><line x1="${x + 11}" y1="${y}" x2="${x + 13}" y2="${y}"/></g>`,
      ha: (x, y, c) => `<g fill="none" stroke-width="1.8" stroke-linejoin="round" style="stroke:${c}"><path d="M${x - 4} ${y + 1} L${x + 4} ${y - 7} L${x + 12} ${y + 1}"/><path d="M${x - 2} ${y} L${x - 2} ${y + 8} L${x + 10} ${y + 8} L${x + 10} ${y}"/></g>`,
      list: (x, y, c) => `<g fill="none" stroke-width="1.8" stroke-linecap="round" style="stroke:${c}"><circle cx="${x + 3}" cy="${y - 1}" r="5"/><line x1="${x + 7}" y1="${y + 3}" x2="${x + 11}" y2="${y + 7}"/></g>`,
      plug: (x, y, c) => `<g fill="none" stroke-width="1.8" stroke-linecap="round" style="stroke:${c}"><rect x="${x - 3}" y="${y - 4}" width="12" height="8" rx="2"/><line x1="${x}" y1="${y - 8}" x2="${x}" y2="${y - 4}"/><line x1="${x + 6}" y1="${y - 8}" x2="${x + 6}" y2="${y - 4}"/><line x1="${x + 3}" y1="${y + 4}" x2="${x + 3}" y2="${y + 9}"/></g>`,
    };
    // A box with an icon, a title and two lines; ws opens the drill-down,
    // href goes to a tab instead.
    const box = (x, y, w, h, color, ic, title, l1, l2, link, tip) => `<g class="flow-node" ${link}>
        <title>${escapeHtml(tip || [title, l1, l2].filter(Boolean).join(" · "))}</title>
        <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill-opacity="0.14" style="fill:${color};stroke:${color}"/>
        ${ic(x + 16, y + 18, color)}
        <text class="flow-t" x="${x + 36}" y="${y + 18}" dominant-baseline="central">${escapeHtml(flowClip(title, Math.floor((w - 40) / 8)))}</text>
        <text class="flow-s" x="${x + 12}" y="${y + 39}" dominant-baseline="central" style="fill:${color}">${escapeHtml(flowClip(l1, Math.floor((w - 24) / 7.6)))}</text>
        ${l2 ? `<text class="flow-s2" x="${x + 12}" y="${y + 55}" dominant-baseline="central">${escapeHtml(flowClip(l2, Math.floor((w - 24) / 6.4)))}</text>` : ""}
      </g>`;
    const ws = (k) => `data-action="open-workspace" data-ws="${k}"`;
    const curve = (x1, y1, x2, y2, color, moving, dash, width = 3) =>
      `<path class="flow-line${moving ? " flow-dots" : ""}" d="M${x1} ${y1} C${(x1 + x2) / 2} ${y1} ${(x1 + x2) / 2} ${y2} ${x2} ${y2}" stroke-width="${width}"${moving ? "" : dash ? ` stroke-dasharray="5 5"` : ""} style="stroke:${color};--d:0.9s"/>`;
    const moving = o.rate > 0 && !o.stale;
    const mqC = nodeColor(o.mqtt.state, FLOW_NODE.mqtt);
    let mid = "";
    // MQTT -> each radio instance (the same RAW stream reaches all of them)
    const decIdx = [], candIdx = [];
    inst.forEach((it, i) => {
      const y = iy(i);
      const c = nodeColor(it.state, it.color);
      if (it.input === "raw") mid += curve(MX + MW, cy, IX, y, mqC, moving && it.state === "ok", true, 2.5);
      if (it.to === "decode") decIdx.push(i);
      if (it.to === "candidates") candIdx.push(i);
      mid += box(IX, y - IH / 2, IW, IH, c, it.key === "list" ? icon.list : it.key === "mbus" ? icon.plug : icon.gear,
        it.title, it.purpose, it.status, it.key === "mbus" ? `data-action="flow-go" data-href="#mbus"` : it.key === "ext" ? `data-action="flow-go" data-href="#drivers"` : ws("wmbus"));
    });
    // Wired M-Bus has its own input, drawn under MQTT: level with its
    // instance, but never over the MQTT box (two instances only).
    const mbusI = inst.findIndex((it) => it.input === "mbus");
    if (mbusI >= 0) {
      const y = iy(mbusI), c = nodeColor(inst[mbusI].state, inst[mbusI].color);
      const by = Math.max(y, cy + NH / 2 + 12 + 26);
      mid += box(MX, by - 26, MW, 52, c, icon.plug, "M-Bus", t("flow_mbus_in", "serial bus"), "", `data-action="flow-go" data-href="#mbus"`)
        + curve(MX + MW, by, IX, y, c, inst[mbusI].state === "ok", true, 2.5);
    }
    // Decode stage (one process for DEC and EXT) and Received / Search.
    const decY = decIdx.length ? decIdx.reduce((a2, i) => a2 + iy(i), 0) / decIdx.length : null;
    const candY = candIdx.length ? candIdx.reduce((a2, i) => a2 + iy(i), 0) / candIdx.length : null;
    const DC = "var(--flow-decode)", CC = "var(--flow-candidates)";
    let haY = decY !== null ? decY : cy;
    if (decY !== null) {
      decIdx.forEach((i) => {
        const it = inst[i];
        mid += curve(IX + IW, iy(i), DX, decY, nodeColor(it.state, it.color), moving && it.state === "ok", true);
        if (it.key === "ext") mid += `<text class="flow-s2" x="${(IX + IW + DX) / 2}" y="${(iy(i) + decY) / 2 + 14}" text-anchor="middle">FIFO</text>`;
      });
      mid += box(DX, decY - NH / 2, DW, NH, DC, icon.gear, t("flow_decode", "decoding"), t("flow_decode_sub", "status + discovery"), "", ws("wmbus"));
      const haC = nodeColor(o.ha.state, FLOW_NODE.ha);
      mid += curve(DX + DW, decY, HX, haY, haC, moving && o.ha.state === "ok", true)
        + `<text class="flow-s2" x="${(DX + DW + HX) / 2}" y="${haY - 10}" text-anchor="middle">${o.rate}/min</text>`;
    }
    if (candY !== null) {
      candIdx.forEach((i) => {
        const it = inst[i];
        mid += curve(IX + IW, iy(i), DX, candY, nodeColor(it.state, it.color), moving && it.state === "ok", true);
      });
      mid += box(DX, candY - NH / 2, DW, NH, CC, icon.list, t("flow_candidates", "Received"),
        t("flow_candidates_sub", "{n} visible", {n: Number((state.data || {}).model?.candidate_count || 0)}), "", `data-action="flow-go" data-href="#discover"`);
    }
    if (mbusI >= 0) {
      // Under the decode and Received boxes, then up into HA from below.
      const it = inst[mbusI], y = iy(mbusI), c = nodeColor(it.state, it.color), on = it.state === "ok";
      mid += `<path class="flow-line${on ? " flow-dots" : ""}" d="M${IX + IW} ${y} L${HX + HW / 2 - 8} ${y} Q${HX + HW / 2} ${y} ${HX + HW / 2} ${y - 8} L${HX + HW / 2} ${haY + NH / 2}" stroke-width="3"${on ? "" : ` stroke-dasharray="5 5"`} style="stroke:${c};--d:0.9s"/>`;
    }
    const haC = nodeColor(o.ha.state, FLOW_NODE.ha);
    mid += box(HX, haY - NH / 2, HW, NH, haC, icon.ha, "HA", o.ha.text, o.ha.sub, ws("ha"));
    const mqttBox = box(MX, cy - NH / 2, MW, NH, mqC, icon.mqtt, "MQTT", o.mqtt.text, o.mqtt.sub, ws("mqtt"));
    const wide = `<svg class="flow-svg flow-root${focus ? " focus" : ""}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeHtml(t("flow_aria", "Frames from the boards through MQTT and wmbusmeters to Home Assistant"))}">
        ${lines}${mid}${boards}${mqttBox}
      </svg>`;
    const narrowBoards = devs.map((d) => {
      const lights = boardLightsOf(d.name);
      const info = flowBoardInfo(d, o.stale);
      const quiet = flowS1Quiet(d, info, lights, o.stale);
      if (quiet) info.sub = t("flow_s1_quiet", "S1 · last frame {age} ago", {age: fmtInterval(Number(d.telegram_age_s) || 0)});
      const own = colors.get(d.name) || FLOW_STATE.unknown;
      const c = flowBoardNodeColor(info, quiet, lights, own, o.stale);
      return `<button type="button" class="flow-nb${info.live || quiet ? "" : " off"}${flowFocused("board", d.name) ? " hl" : ""}" data-board="${escapeHtml(d.name)}" data-action="open-workspace" data-ws="esp" title="${escapeHtml(quiet ? info.sub : info.tip)}" style="--c:${c}">
          <span class="flow-nb-ant${info.live ? " on" : ""}">📡</span><span class="flow-nb-name">${escapeHtml(d.name)}${lightDotsHtml(lights)}</span><span class="flow-nb-sub">${escapeHtml(info.sub)}</span></button>`;
    }).join("");
    const nn = (c, title, l1, l2, attrs) => `<button type="button" class="flow-nn" ${attrs} style="--c:${c}"><strong>${escapeHtml(title)}</strong><span>${escapeHtml(l1)}</span>${l2 ? `<span class="flow-nn-sub">${escapeHtml(l2)}</span>` : ""}</button>`;
    const arrow = (txt) => `<div class="flow-na">↓${txt ? " " + escapeHtml(txt) : ""}</div>`;
    const narrowInst = inst.map((it) => nn(nodeColor(it.state, it.color), it.title, it.purpose, it.status,
      it.key === "mbus" ? `data-action="flow-go" data-href="#mbus"` : it.key === "ext" ? `data-action="flow-go" data-href="#drivers"` : ws("wmbus"))).join("");
    const narrow = `<div class="flow-narrow">
        ${devs.length ? `<div class="flow-nboards flow-root${focus ? " focus" : ""}">${narrowBoards}</div>${arrow(`${o.rate}/min`)}` : ""}
        ${nn(mqC, "MQTT", o.mqtt.text, o.mqtt.sub, ws("mqtt"))}${arrow("")}
        <div class="flow-ninst">${narrowInst}</div>${arrow("")}
        ${nn(nodeColor(o.ha.state, FLOW_NODE.ha), "HA", o.ha.text, o.ha.sub, ws("ha"))}
      </div>`;
    return `<div class="flow-wrap">${devs.length ? "" : `<div class="hint" style="margin-bottom:6px;">${escapeHtml(t("flow_no_boards", "No ESP board heard yet."))}</div>`}${wide}${narrow}
      <p class="hint" style="margin:6px 0 0;">${escapeHtml(t("flow_legend", "Line colour = board, width = frames per minute, dots = traffic. Dashed grey = silent. Hover over a meter to see which boards hear it. Click a node for details."))}</p></div>`;
  }

  // Meter tiles under the flow: the value in the colour of its medium, how
  // long ago it was heard, and a dot per board that hears it (board colours).
  const FLOW_MEDIA = {water: "var(--flow-medium-water)", warm_water: "var(--flow-medium-warm-water)", heat: "var(--flow-medium-heat)", electricity: "var(--flow-medium-electricity)", other: "var(--flow-medium-other)"};

  function meterTiles(rows) {
    if (!rows.length) return `<div class="empty">${escapeHtml(t("webui_no_meters", "No meters yet."))}</div>`;
    const colors = flowColors();
    const focus = !!state.flowFocus;
    return `<div class="meter-tiles flow-root${focus ? " focus" : ""}">${rows.map((row) => {
      const id = row.id || row.meter_id || "";
      const {icon, mc} = mediaIcon(row.media || "", row.driver || "");
      const c = FLOW_MEDIA[mc] || FLOW_MEDIA.other;
      const ts = row.last_seen ? Date.parse(row.last_seen) : NaN;
      const ageS = Number.isFinite(ts) ? (Date.now() - ts) / 1000 : Infinity;
      const st = meterRhythmStatus(ageS, row.avg_interval_s);
      const late = st.label !== t("online_label", "online");
      const boards = [...new Set(asArray(row.reception_esps).map((e) => e && e.esp).filter(Boolean))];
      const hasValue = !!(row.value && row.value !== "-");
      const unit = unitFromKey(row.value_key || "");
      const heard = row.source === "mbus"
        ? `<span class="mt-heard">🔌 ${escapeHtml(row.source_label || "M-Bus")}</span>`
        : boards.map((b) => `<span class="mt-dot" title="${escapeHtml(b)}" style="background:${colors.get(b) || FLOW_STATE.unknown}"></span>`).join("")
          + (boards.length ? `<span class="mt-heard">${escapeHtml(t("flow_heard_by", "{n} boards", {n: boards.length}))}</span>` : "");
      return `<div class="meter-tile${late ? " late" : ""}${flowFocused("meter", id) ? " hl" : ""}" data-action="flow-pin" data-meter="${escapeHtml(id)}" data-boards="${escapeHtml(boards.join(","))}" style="--c:${c}">
          <div class="mt-head"><span class="mt-icon">${icon}</span><span class="mt-name">${escapeHtml(row.name || id)}</span><a class="mt-link" href="#meters" title="${escapeHtml(t("flow_open_meters", "Open in Meters"))}">↗</a></div>
          <div class="mt-id">${escapeHtml(id)}${aesLockBadge(row)}</div>
          <div class="mt-value">${escapeHtml(hasValue ? row.value : "—")}${unit ? ` <span class="mt-unit">${escapeHtml(unit)}</span>` : ""}</div>
          ${valueNotSentNote(row)}
          <div class="mt-foot"><span style="color:${st.color}">${escapeHtml(st.label)}</span>${Number.isFinite(ageS) ? ` · ${escapeHtml(t("flow_ago", "{age} ago", {age: fmtInterval(Math.max(0, Math.round(ageS)))}))}` : ""}</div>
          <div class="mt-dots">${heard}</div>
          ${keyProblemPill(String(row.key_problem || ""))}
        </div>`;
    }).join("")}</div>`;
  }

  // Highlight without a re-render (hover): the same classes the render puts
  // in from state.flowFocus, so a live update keeps them.
  function applyFlowFocus() {
    const f = state.flowFocus;
    document.querySelectorAll(".flow-root").forEach((el) => el.classList.toggle("focus", !!f));
    document.querySelectorAll("[data-board]").forEach((el) => el.classList.toggle("hl", flowFocused("board", el.dataset.board)));
    document.querySelectorAll(".meter-tile").forEach((el) => el.classList.toggle("hl",
      !!f && (f.kind === "meter" ? el.dataset.meter === f.id : (el.dataset.boards || "").split(",").includes(f.name))));
  }

  document.addEventListener("mouseover", (event) => {
    if (state.route !== "dashboard" || state.flowPinned) return;
    const tile = event.target.closest && event.target.closest(".meter-tile");
    const board = !tile && event.target.closest && event.target.closest("[data-board]");
    let f = null;
    if (tile) f = {kind: "meter", id: tile.dataset.meter || "", boards: (tile.dataset.boards || "").split(",").filter(Boolean)};
    else if (board) f = {kind: "board", name: board.dataset.board};
    const same = JSON.stringify(f) === JSON.stringify(state.flowFocus);
    if (!same) {
      state.flowFocus = f;
      applyFlowFocus();
    }
  });

  // Keys the bridge never turns into an entity — they identify the meter or the
  // reception rather than measuring anything. Mirrors the exclusion list in
  // rootfs/usr/bin/bridge-lib/09-discovery.sh; a checkbox next to them would
  // promise control that does not exist.
  const METADATA_FIELDS = new Set(["_", "id", "name", "meter", "driver", "driver_deprecated_by", "media", "timestamp", "device_date_time", "rssi", "lqi"]);

  function driverDeprecationPill(row) {
    let fields = null;
    try { fields = JSON.parse(row.last_json || ""); } catch (_) { fields = null; }
    const replacement = fields && typeof fields === "object"
      ? String(fields.driver_deprecated_by || "").trim()
      : "";
    if (!replacement) return "";
    return `<div style="margin-top:3px;"><span class="pill warn" title="${escapeHtml(t("driver_deprecated_hint", "Change the configured driver before the upstream deadline. This notice is shown here instead of becoming a Home Assistant entity."))}">⚠ ${escapeHtml(t("driver_deprecated_warning", "Driver deprecated: {replacement}").replace("{replacement}", replacement))}</span></div>`;
  }

  // A wired meter is configured in mbus_meters under a NAME, but the table row
  // carries the id from its telegram - and those are different things: the id
  // is learned from the first reply, the name is what the user typed. The
  // runtime map in status_mbus.json is the only link between them.
  function wiredMeterEntry(meterId) {
    const runtime = ((state.data || {}).mbus || {}).meters || {};
    const name = Object.keys(runtime).find(
      (k) => normalizeMeterId((runtime[k] || {}).id) === normalizeMeterId(meterId));
    if (!name) return null;
    return asArray(((state.data || {}).options || {}).mbus_meters)
      .find((m) => m && String(m.id || "").trim() === name) || null;
  }

  function meterFieldsRow(row, colspan) {
    let fields = null;
    try { fields = JSON.parse(row.last_json || ""); } catch (e) { fields = null; }
    const meterId = normalizeMeterId(row.id || row.meter_id || "");
    const savedMeter = row.source === "mbus"
      ? wiredMeterEntry(meterId)
      : ((state.data && state.data.options && state.data.options.meters) || [])
          .find(m => m && normalizeMeterId(m.meter_id) === meterId);
    const excludeText = (savedMeter && savedMeter.exclude_fields) || "";
    // value_field lives in options.meters, so wired meters have no choice.
    const canPickValue = row.source !== "mbus" && !!savedMeter;
    const valueField = String((savedMeter && savedMeter.value_field) || "");
    // no_expire lives in options.meters too (qcaloric HCA issue).
    const noExpire = !!(savedMeter && savedMeter.no_expire);
    const keepRow = canPickValue ? `
        <label style="display:flex;align-items:center;gap:6px;margin-top:8px;font-size:11px;"
          title="${escapeHtml(t("fields_keep_values_hint", "On: the entities keep their last value however long the meter is silent, for meters that pause at night or at weekends. Only the status entity still becomes unavailable. Off: they become unavailable after the automatic time without telegrams."))}">
          <input type="checkbox" ${noExpire ? "checked" : ""} data-action="set-meter-no-expire"
            data-id="${escapeHtml(meterId)}" data-driver="${escapeHtml(row.driver || "auto")}">
          ${escapeHtml(t("fields_keep_values", "Keep last values when the meter is silent"))}
        </label>` : "";
    let inner;
    if (!fields || typeof fields !== "object") {
      inner = `<span style="color:var(--muted);">${escapeHtml(t("published_fields_none", "No decoded telegram this session yet."))}</span>`;
    } else {
      const entries = Object.entries(fields)
        .filter(([k]) => k !== "_")
        .sort(([a], [b]) => a.localeCompare(b));
      inner = `
        <table style="width:auto;min-width:50%;">
          <thead><tr>
            <th>${escapeHtml(t("published_fields_publish", "Publish"))}</th>
            ${canPickValue ? `<th title="${escapeHtml(t("fields_shown_hint", "The field shown as the meter's value on the Meters tab. Display only: entities and MQTT do not change."))}">${escapeHtml(t("fields_shown_col", "Shown"))}</th>` : ""}
            <th>${escapeHtml(t("published_fields_field", "Field"))}</th>
            <th>${escapeHtml(t("webui_value", "Value"))}</th>
          </tr></thead>
          <tbody>
            ${entries.map(([k, v]) => {
              const unit = typeof v === "number" ? unitFromKey(k) : "";
              const meta = METADATA_FIELDS.has(k);
              const kind = meta ? "" : fieldExclusionKind(k, excludeText);
              const byGlob = kind === "glob";
              let cell;
              if (meta) {
                const metaHint = k === "driver_deprecated_by"
                  ? t("driver_deprecated_hint", "Change the configured driver before the upstream deadline. This notice is shown here instead of becoming a Home Assistant entity.")
                  : t("published_fields_meta_hint", "Meter identity — always in the attributes, never its own entity.");
                cell = `<span style="color:var(--muted);" title="${escapeHtml(metaHint)}">—</span>`;
              } else {
                cell = `<input type="checkbox" ${kind === "" ? "checked" : ""} ${byGlob ? "disabled" : ""}
                  data-action="toggle-meter-field" data-id="${escapeHtml(meterId)}"
                  data-name="${escapeHtml(k)}" data-driver="${escapeHtml(row.driver || "auto")}"
                  ${byGlob ? `title="${escapeHtml(t("driver_fields_by_pattern", "(excluded by a pattern)"))}"` : ""}>`;
              }
              // Shown as the value: a number that is published (an unticked
              // field is never the value). The automatic pick is marked too.
              let shownCell = "";
              if (canPickValue) {
                const pickable = !meta && kind === "" && typeof v === "number";
                const isAuto = !valueField && k === String(row.value_key || "");
                shownCell = `<td style="text-align:center;">${pickable
                  ? `<input type="radio" name="vf-${escapeHtml(meterId)}" ${valueField === k ? "checked" : ""}
                      data-action="set-meter-value-field" data-id="${escapeHtml(meterId)}"
                      data-name="${escapeHtml(k)}" data-driver="${escapeHtml(row.driver || "auto")}">${isAuto
                      ? ` <span style="font-size:10px;color:var(--muted);">${escapeHtml(t("fields_shown_auto", "automatic"))}</span>` : ""}`
                  : ""}</td>`;
              }
              return `<tr${byGlob ? ' style="opacity:0.55;"' : ""}>
                <td style="text-align:center;">${cell}</td>
                ${shownCell}
                <td class="mono" style="font-size:11px;">${escapeHtml(k)}</td>
                <td class="mono" style="font-size:11px;">${escapeHtml(String(v))}${unit ? ` <span style="color:var(--muted);">${escapeHtml(unit)}</span>` : ""}</td>
              </tr>`;
            }).join("")}
          </tbody>
        </table>
        <div style="font-size:10px;color:var(--muted);margin-top:4px;">${escapeHtml(t("published_fields_toggle_hint", "Unchecking removes the entity and its recorded history. Rows dimmed by a pattern are changed in the meter's Driver… dialog."))}</div>
        ${canPickValue && valueField ? `<div style="margin-top:6px;"><button class="btn" data-action="set-meter-value-field"
            data-id="${escapeHtml(meterId)}" data-name="" data-driver="${escapeHtml(row.driver || "auto")}">${escapeHtml(t("fields_shown_reset", "Back to automatic"))}</button></div>` : ""}
        ${keepRow}`;
    }
    return `
      <tr><td colspan="${colspan}" style="background:var(--surface-deep);border-top:1px solid var(--border-deep);padding:10px 14px;">
        <div style="font-size:11px;color:var(--text-soft);margin-bottom:6px;">${escapeHtml(t("published_fields_title", "Published fields (last telegram)"))}${row.last_json_ts ? ` · ${fmtTime(row.last_json_ts)}` : ""}</div>
        ${row.value_not_sent ? `<div style="font-size:11px;margin-bottom:6px;">ⓘ ${escapeHtml(valueNotSentHint())}</div>` : ""}
        ${inner}
      </td></tr>`;
  }

  function meterTable(rows, withActions = true) {
    if (!rows.length) return `<div class="empty">${escapeHtml(t("webui_no_meters", "No meters yet."))}</div>`;
    return `
      <div class="table-wrap cards-sm">
        <table>
          <thead>
            <tr>
              <th>${escapeHtml(t("webui_id", "ID"))}</th>
              <th>${escapeHtml(t("webui_name", "Name"))}</th>
              <th>${escapeHtml(t("driver", "Driver"))}</th>
              <th>${escapeHtml(t("manufacturer_col", "Manufacturer"))}</th>
              <th>${escapeHtml(t("webui_value", "Value"))}</th>
              <th>${escapeHtml(t("webui_last_seen", "Last seen"))}</th>
              <th>${escapeHtml(t("source_reception", "Source / reception"))}${receptionLegendInfo()}</th>
              ${withActions ? "<th></th>" : ""}
            </tr>
          </thead>
          <tbody>
            ${rows
              .map((row) => {
                const id      = row.id || row.meter_id || "";
                // Age-adjust seen_15m / seen_60m like old webui does:
                // if last_seen is older than the window, the counter is stale — zero it.
                const lastSeenDate = row.last_seen ? new Date(row.last_seen) : null;
                const ageS = (lastSeenDate && !isNaN(lastSeenDate))
                  ? (Date.now() - lastSeenDate.getTime()) / 1000
                  : Infinity;
                const seen15m = ageS > 15 * 60 ? 0 : Number(row.seen_15m || 0);
                const {label: statusLabel, color: statusColor} = meterRhythmStatus(ageS, row.avg_interval_s);
                const {icon: mIcon} = mediaIcon(row.media || "", row.driver || "");
                const mfrRaw     = String(row.manufacturer || "").trim();
                const mfrCompact = compactManufacturer(mfrRaw);
                const mfrCell    = mfrCompact
                  ? `<span style="font-size:12px;color:var(--text-soft);" title="${escapeHtml(mfrRaw)}">${escapeHtml(mfrCompact)}</span>`
                  : `<span style="color:var(--muted);">—</span>`;
                return `
                  <tr>
                    <td><strong>${escapeHtml(id)}</strong>${aesLockBadge(row)}${reportedIdNote(row)}</td>
                    <td><span style="margin-right:5px;font-size:15px;vertical-align:middle;">${mIcon}</span>${escapeHtml(row.name || row.id || "-")}</td>
                    <td>${escapeHtml(row.driver || "-")}${driverDeprecationPill(row)}</td>
                    <td>${mfrCell}</td>
                    <td>
                      ${meterValueCell(row)}
                    </td>
                    <td>${fmtTime(row.last_seen)}</td>
                    <td style="white-space:nowrap;">
                      <span style="color:${statusColor};font-size:11px;font-weight:600;">${escapeHtml(statusLabel)}</span>
                      <span style="margin-left:5px;">${signalBars(seen15m)}</span>
                      <div style="font-size:10px;color:var(--muted);">${escapeHtml(fmtInterval(row.avg_interval_s))}</div>
                      ${espReceptionBadges(row)}
                    </td>
                    ${
                      withActions
                        ? (row.source === "mbus"
                          ? `<td><div class="actions"><button class="btn" data-action="toggle-meter-fields" data-id="${escapeHtml(id)}">${escapeHtml(t("published_fields_btn", "Fields"))} ${state.expandedMeterFields.has(id) ? "▴" : "▾"}</button><a class="btn" href="#mbus">${escapeHtml(t("source_mbus_manage", "Manage in M-Bus"))}</a></div></td>`
                          : `<td><div class="actions"><button class="btn" data-action="toggle-meter-fields" data-id="${escapeHtml(id)}">${escapeHtml(t("published_fields_btn", "Fields"))} ${state.expandedMeterFields.has(id) ? "▴" : "▾"}</button><button class="btn" data-action="open-edit-driver" data-id="${escapeHtml(id)}" data-driver="${escapeHtml(row.driver || "auto")}">${escapeHtml(t("change_driver_btn", "Driver…"))}</button><button class="btn" data-action="export-report" data-id="${escapeHtml(id)}" title="${escapeHtml(t("export_report_title", "wmbusmeters issue report"))}">${escapeHtml(t("export_report_btn", "Report…"))}</button><button class="btn danger" data-action="remove-meter" data-id="${escapeHtml(id)}">${escapeHtml(t("webui_remove", "Remove"))}</button></div></td>`)
                        : ""
                    }
                  </tr>
                ${(withActions && state.expandedMeterFields.has(id)) ? meterFieldsRow(row, 8) : ""}`;
              })
              .join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  function candidateTable(rows, withActions = true) {
    if (!rows.length) return `<div class="empty">${escapeHtml(t("webui_no_candidates", "No visible candidates."))}</div>`;
    // analysis is keyed by meter ID
    const analysis = (state.data || {}).analysis || {};
    // Parallel LISTEN instance keeps candidate stats LIVE in decode mode too —
    // bridge.sh now runs a secondary wmbusmeters that always feeds candidate
    // TSV updates regardless of how many meters the user has configured.
    // No more "stale" warning needed.
    // Group separators: the backend sorts candidates by media group, with the
    // "no reception" (recent_silent) ones pushed to the very bottom as their own
    // block. Draw a thicker bar whenever the media group changes, and one bar
    // before the silent block. Rows are pre-sorted, so this is purely visual.
    const colspan = withActions ? 12 : 11;
    const _mc = (r) => mediaIcon(r.type || "", r.driver || "auto").mc;
    const _silent = (r) => r.recent_silent === "true";
    // Meters the user marked on a board (highlight_meters / target_meter_id)
    // are theirs: one block above everything else heard, whatever the medium.
    // A marked meter that went quiet stays there, below the ones being heard.
    const _mine = (r) => r.esp_flagged === "true";
    const _group = (r) => _mine(r) ? (_silent(r) ? "~mine-silent" : "~mine") : _silent(r) ? "~silent" : _mc(r);
    // Re-order inside the groups the backend made (media, silent block last),
    // by the column the user picked; ties fall back to the ID.
    const sort = state.candidateSort;
    const groupRank = new Map([["~mine", 0], ["~mine-silent", 1]]);
    rows.forEach((r) => {
      const g = _group(r);
      if (!groupRank.has(g)) groupRank.set(g, groupRank.size);
    });
    const sortValue = (r) => {
      if (sort.key === "last_seen") return Date.parse(r.last_seen || "") || 0;
      if (sort.key === "seen_15m" || sort.key === "seen_60m") return Number(r[sort.key]) || 0;
      if (sort.key === "rssi") return r.rssi_best ? Number(r.rssi_best.dbm) : -999;
      return 0;
    };
    rows = rows.slice().sort((a, b) => {
      const ga = groupRank.get(_group(a));
      const gb = groupRank.get(_group(b));
      if (ga !== gb) return ga - gb;
      const d = sort.key === "id" ? 0 : (sortValue(a) - sortValue(b)) * sort.dir;
      if (d) return d;
      return String(a.id || "").localeCompare(String(b.id || "")) * (sort.key === "id" ? sort.dir : 1);
    });
    const sortTh = (key, label, extra = "") => {
      // Every sortable header carries a mark, so it is visible that the
      // column can be clicked: a dim "⇅", or ▲/▼ on the active one.
      const mark = sort.key === key ? (sort.dir === 1 ? "▲" : "▼") : "⇅";
      return `<th class="sortable${sort.key === key ? " sorted" : ""}" data-action="candidate-sort" data-key="${key}" title="${escapeHtml(t("sort_by_column", "Sort by this column"))}">${escapeHtml(label)} <span class="sort-mark">${mark}</span>${extra}</th>`;
    };
    const groupDivider = (prev, cur) => {
      if (_mine(cur)) {
        if (prev) return "";
        return `<tr><td colspan="${colspan}" style="background:var(--pill-esp-bg);border-top:3px solid var(--accent-cyan);color:var(--accent-cyan);font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;padding:7px 12px;">★ ${escapeHtml(t("candidates_mine_group", "Your meters — marked on the ESP"))}</td></tr>`;
      }
      // The first row after the user's own block always opens a group.
      if (prev && _mine(prev)) prev = undefined;
      if (_silent(cur)) {
        if (!prev || !_silent(prev)) {
          return `<tr><td colspan="${colspan}" style="background:var(--surface-ghost);border-top:3px solid var(--ghost-border);color:var(--ghost-text);font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;padding:7px 12px;font-style:italic;">${escapeHtml(t("candidates_silent_group", "No reception — heard earlier"))}</td></tr>`;
        }
        return "";
      }
      if (!prev || _mc(prev) !== _mc(cur)) {
        return `<tr><td colspan="${colspan}" style="background:var(--surface-inset);border-top:3px solid var(--border-field);color:var(--text-soft);font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;padding:7px 12px;">${mediaIconHtml(cur.type || "", cur.driver || "auto")} ${escapeHtml(t(`media_${_mc(cur)}`, _mc(cur)))}</td></tr>`;
      }
      return "";
    };
    return `
      <div class="table-wrap cards-sm heard-list">
        <table>
          <thead>
            <tr>
              ${sortTh("id", t("webui_id", "ID"))}
              <th>${escapeHtml(t("driver", "Driver"))}</th>
              <th>${escapeHtml(t("webui_type", "Type"))}</th>
              <th>${escapeHtml(t("media", "Medium"))}</th>
              <th>${escapeHtml(t("manufacturer_col", "Manufacturer"))}</th>
              <th>${escapeHtml(t("encryption_label", "Encryption"))}</th>
              <th>${escapeHtml(t("preview_value_col", "Preview value"))}</th>
              ${sortTh("last_seen", t("webui_last_seen", "Last seen"))}
              ${sortTh("seen_15m", "15m", seenWindowHint(15))}
              ${sortTh("seen_60m", "60m", seenWindowHint(60))}
              ${sortTh("rssi", t("reception", "Interval"), receptionLegendInfo())}
              ${withActions ? "<th></th>" : ""}
            </tr>
          </thead>
          <tbody id="discover-candidates-tbody">
            ${rows
              .map((row, _i, _arr) => {
                const id     = row.id || "";
                const driver = row.driver || "auto";
                const {mc}   = mediaIcon(row.type || "", driver);
                const mediaLabel = t(`media_${mc}`, mc);
                // look up analysis by id (may be stored lowercase or uppercase)
                const a    = analysis[id] || analysis[id.toUpperCase()] || row.analysis || {};
                const enc  = String(a.encryption || "").toLowerCase();
                const note = String(a.note || "");
                // Age-adjust seen_15m / seen_60m like old webui: stale counter from a
                // previous session must not be shown for a meter not seen recently.
                // Now safe to always apply — parallel LISTEN instance keeps the
                // candidates TSV fresh in both LISTEN and DECODE modes.
                const lastSeenDate = row.last_seen ? new Date(row.last_seen) : null;
                const ageS = (lastSeenDate && !isNaN(lastSeenDate))
                  ? (Date.now() - lastSeenDate.getTime()) / 1000
                  : Infinity;
                const seen15mAdj = ageS > 15 * 60 ? 0 : Number(row.seen_15m || 0);
                const seen60mAdj = ageS > 60 * 60 ? 0 : Number(row.seen_60m || 0);
                // Values are decoded automatically by the parallel LISTEN instance
                // for candidates that are not explicitly marked as AES/encrypted.
                const previewVal    = String(row.preview_value || "").trim();
                const previewKey    = String(row.preview_value_key || "").trim();
                const previewUnit   = previewKey ? unitFromKey(previewKey) : "";
                const previewState  = String(row.preview_state || "").trim();
                // Parallel LISTEN decoded a valid JSON telegram without an AES key →
                // encryption is resolved as no_aes. Override "unknown" for display only;
                // status_candidate_analysis.tsv is updated asynchronously by bridge.sh.
                // A shown preview value is a decode as well: the state row can be
                // missing (e.g. lost over a restart) while the value is still there.
                const previewDecoded = previewState === "decoded_value" ||
                                       previewState === "decoded_without_numeric_value" ||
                                       previewVal !== "";
                // A telegram decoded without a key settles "unknown" as no AES; if
                // the analysed telegram was encrypted, the meter sends both kinds.
                const effectiveEnc  = (enc === "unknown" && previewDecoded) ? "no_aes"
                                    : (["encrypted", "aes_required", "aes"].includes(enc) && previewDecoded) ? "partial"
                                    : enc;
                const aesRequired   = effectiveEnc === "encrypted" || effectiveEnc === "aes_required" || effectiveEnc === "aes";
                const previewCell   = previewVal
                  ? `<span style="font-weight:700;color:var(--status-ok-strong);">${escapeHtml(previewVal)}</span>${previewUnit ? ` <span class="mono" style="color:var(--text-soft);font-size:11px;">${escapeHtml(previewUnit)}</span>` : ""}${previewKey ? `<div class="mono" style="font-size:10px;color:var(--muted);">${escapeHtml(previewKey)}</div>` : ""}`
                  : previewState === "decoded_without_numeric_value"
                      ? `<span style="font-size:11px;color:var(--text-soft);">${escapeHtml(t("preview_no_value", "no value in telegram"))}</span>`
                  : previewState === "no_decode_result"
                      ? `<span style="font-size:11px;color:var(--muted);">${escapeHtml(t("preview_no_decode_result", "no decode result"))}</span>`
                  : (!aesRequired
                      ? `<span style="font-size:11px;color:var(--status-warn-strong);">${escapeHtml(t("preview_pending", "decoding…"))}</span>`
                      : `<span style="color:var(--muted);">—</span>`);
                const mfrRaw     = String(row.manufacturer || "").trim();
                const mfrCompact = compactManufacturer(mfrRaw);
                const mfrCell    = mfrCompact
                  ? `<span style="font-size:12px;color:var(--text-soft);" title="${escapeHtml(mfrRaw)}">${escapeHtml(mfrCompact)}</span>`
                  : `<span style="color:var(--muted);">—</span>`;
                return groupDivider(_arr[_i - 1], row) + `
                  <tr data-value="${escapeHtml(previewVal)}" data-id="${escapeHtml(id)}" data-driver="${escapeHtml(driver)}" data-media="${escapeHtml(mc)}" data-manufacturer="${escapeHtml(mfrRaw)}">
                    <td><strong>${escapeHtml(id)}</strong>${reportedIdNote(row)}</td>
                    <td>${escapeHtml(driver)}${xdrvMatchPill(id)}</td>
                    <td style="color:var(--text-soft);font-size:12px;">${escapeHtml(row.type || "-")}</td>
                    <td><span class="candidate-medium">${mediaIconHtml(row.type || "", driver)}<span>${escapeHtml(mediaLabel)}</span></span></td>
                    <td>${mfrCell}</td>
                    <td>${bandSecurityBadges(row, previewDecoded) || encBadge(effectiveEnc, note)}</td>
                    <td>${previewCell}</td>
                    <td data-label="${escapeHtml(t("card_last_seen", "last:"))}">${fmtTime(row.last_seen)}</td>
                    <td data-label="15 min:">${escapeHtml(String(seen15mAdj))}</td>
                    <td data-label="60 min:">${escapeHtml(String(seen60mAdj))}</td>
                    <td style="color:var(--muted);font-size:12px;">${escapeHtml(fmtInterval(row.avg_interval_s))}${espReceptionBadges(row)}</td>
                    ${
                      withActions
                        ? `<td><div class="actions actions-compact"><span class="actions-main">
                            <button class="btn primary" data-action="open-add" data-id="${escapeHtml(id)}" data-driver="${escapeHtml(driver)}" data-enc="${escapeHtml(effectiveEnc)}">${escapeHtml(t("webui_add", "Add"))}</button>
                            <button class="btn btn-more" data-action="candidate-more" data-id="${escapeHtml(id)}" title="${escapeHtml(t("more_actions", "More actions"))}" aria-expanded="${state.expandedActions.has(id) ? "true" : "false"}">⋯</button></span>
                            ${state.expandedActions.has(id) ? `
                            <button class="btn" data-action="ignore" data-id="${escapeHtml(id)}">${escapeHtml(t("ignore", "Ignore"))}</button>
                            <button class="btn" data-action="export-report" data-id="${escapeHtml(id)}" title="${escapeHtml(driver === "unknown" ? t("export_report_ask_row", "Ask the add-on author about this meter") : t("export_report_title", "wmbusmeters issue report"))}">${escapeHtml(t("export_report_btn", "Report…"))}</button>
                            ${row.preview_active === "true" ? `<button class="btn" data-action="cancel-preview" data-id="${escapeHtml(id)}">${escapeHtml(t("cancel_preview", "Cancel preview"))}</button>` : ""}` : ""}
                          </div></td>`
                        : ""
                    }
                  </tr>
                `;
              })
              .join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  function pendingMetersSection(rows, analysis) {
    const hasPreview = rows.some(row => pendingPreviewDecoded(row) || String(row.preview_value || "").trim());
    const sectionText = hasPreview
      ? t("pending_preview_confirmed", "Added to configuration — waiting for first official reading")
      : t("pending_waiting_first_official", "Waiting for first telegram");
    return `
      <div style="margin-top:20px;">
        <div class="section-head" style="margin-bottom:4px;">
          <h3 style="font-size:13px;color:var(--text-soft);margin:0;">
            ⏳ ${escapeHtml(t("waiting_for_telegrams_title", "Waiting for first telegram"))}
          </h3>
          <span>${rows.length}</span>
        </div>
        <p style="font-size:11px;color:var(--muted);margin:0 0 10px;">${escapeHtml(sectionText)}</p>
        <div class="table-wrap">
          <table>
            <thead>
              ${pendingMeterHeader()}
            </thead>
            <tbody>
              ${rows.map(m => pendingMeterRow(m, analysis)).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function metersPage() {
    const data = state.data || {};
    // state() sorts data.meters by last_seen descending. That is what the
    // dashboard's "Recent meters" wants, but it makes this page restless: every
    // reception moves its meter to the top, so a wired meter and a radio meter
    // swap places on each poll while the reader is managing the configuration.
    // This table is a configuration list, so order it by something a reception
    // cannot change. slice() first - sorting in place would reorder the array
    // the dashboard reads for recency.
    const all = asArray(data.meters).slice().sort((a, b) =>
      String(a.name || a.id || "").localeCompare(String(b.name || b.id || "")) ||
      String(a.id || "").localeCompare(String(b.id || "")));
    const filtered = applyMediaFilter(all, "media");

    const pending = pendingMeters();

    return `
      ${pendingRestartBanner()}
      <section class="section">
        <div class="section-head">
          <h2>${escapeHtml(t("configured_meters", "Configured meters"))}</h2>
          <span>${filtered.length}${filtered.length !== all.length ? `/${all.length}` : ""} ${escapeHtml(t("webui_shown", "shown"))}</span>
        </div>
        ${filterChips()}
        ${meterTable(filtered, true)}
        ${pending.length ? pendingMetersSection(pending, data.analysis || {}) : ""}
      </section>
    `;
  }

  // Configured-meters panel on the Discover page — separate from the candidates
  // table. Shows the user's own meters with reception stats (15m/60m/interval)
  // sourced from status_meters.tsv (the DECODE-instance counters, kept live
  // by the primary wmbusmeters) AND the latest decoded value (e.g. 23.91 m³).
  // The value column lets the user identify which configured ID is which
  // physical meter by just reading the live counter.
  //
  // The "filter by value" bar on the Discover page replaces the legacy
  // SEARCH-mode workflow: instead of typing an expected value blind, the user
  // sees all live values and types a target — matching rows stay visible,
  // others hide. Filtering is pure client-side DOM (rows have data-value);
  // no re-render, no focus loss on every keystroke.
  function discoverValueFilterBar(rowCount) {
    if (!rowCount) return "";
    return `
      <section class="section filter-sticky" style="position:sticky;z-index:4;background:var(--bg);margin-top:0;padding-top:16px;padding-bottom:8px;box-shadow:0 8px 12px -6px var(--shadow-sticky);">
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:8px 12px;background:var(--surface-inset);border:1px solid var(--border-bar);border-radius:6px;">
          <label for="discover-search-value" style="font-size:12px;color:var(--text-soft);">${escapeHtml(t("filter_by_value", "Filter by value"))}:</label>
          <input id="discover-search-value" type="text" inputmode="decimal" placeholder="e.g. 23.91"
            style="background:var(--surface-field);border:1px solid var(--border-field);color:var(--text-field);border-radius:4px;padding:5px 8px;font-size:12px;width:120px;font-family:monospace;"
            oninput="window.__discoverFilterByValue && window.__discoverFilterByValue()">
          <span style="font-size:12px;color:var(--muted);">±</span>
          <input id="discover-search-tolerance" type="text" inputmode="decimal" value="0.05"
            style="background:var(--surface-field);border:1px solid var(--border-field);color:var(--text-field);border-radius:4px;padding:5px 8px;font-size:12px;width:70px;font-family:monospace;"
            oninput="window.__discoverFilterByValue && window.__discoverFilterByValue()">
          <label for="discover-filter-driver" style="font-size:12px;color:var(--text-soft);">${escapeHtml(t("filter_by_driver", "Driver contains"))}:</label>
          <input id="discover-filter-driver" type="text" placeholder="e.g. izar"
            style="background:var(--surface-field);border:1px solid var(--border-field);color:var(--text-field);border-radius:4px;padding:5px 8px;font-size:12px;width:110px;font-family:monospace;"
            oninput="window.__discoverFilterByValue && window.__discoverFilterByValue()">
          <label for="discover-filter-id" style="font-size:12px;color:var(--text-soft);">${escapeHtml(t("filter_by_id_prefix", "ID starts with"))}:</label>
          <input id="discover-filter-id" type="text" placeholder="e.g. 2373"
            style="background:var(--surface-field);border:1px solid var(--border-field);color:var(--text-field);border-radius:4px;padding:5px 8px;font-size:12px;width:110px;font-family:monospace;"
            oninput="window.__discoverFilterByValue && window.__discoverFilterByValue()">
          <label style="font-size:12px;color:var(--text-soft);display:inline-flex;align-items:center;gap:5px;cursor:pointer;">
            <input id="discover-include-configured" type="checkbox" style="cursor:pointer;"
              onchange="window.__discoverFilterByValue && window.__discoverFilterByValue()">
            ${escapeHtml(t("filter_include_configured", "Include saved meters"))}
          </label>
          <button type="button" class="btn sm"
            onclick="window.__discoverClearValueFilter && window.__discoverClearValueFilter();">${escapeHtml(t("filter_clear", "Clear"))}</button>
        </div>
      </section>
    `;
  }

  function discoverConfiguredPanel(rows) {
    if (!rows.length) return "";
    // Wired meters are configured in mbus_meters, which the removal endpoint
    // never touches: remove_meter_from_options() finds no such entry, reports
    // success, drops the row from status_meters.tsv and the next poll puts it
    // straight back. They get no checkbox below, so they must not count towards
    // the select-all state either.
    const rowIds   = rows.filter(r => r.source !== "mbus")
      .map(r => r.id || r.meter_id || "").filter(Boolean);
    const selCount = rowIds.filter(i => state.selectedRemoval.has(i)).length;
    const allSel   = rowIds.length > 0 && selCount === rowIds.length;
    return `
      <section class="section">
        <div class="section-head">
          <h2>${escapeHtml(t("configured_meters_panel_title", "Configured meters on air"))}</h2>
          <span id="discover-configured-count" data-default="${rows.length}">${rows.length}</span>
        </div>
        <p style="font-size:11px;color:var(--muted);margin:0 0 10px;">${escapeHtml(t("configured_meters_panel_sub", "These IDs are already in your options.json — the decode instance (primary wmbusmeters) keeps their reception stats. The 15m/60m counters start fresh when a meter is added."))}</p>
        <div style="display:flex;align-items:center;gap:10px;margin:0 0 10px;flex-wrap:wrap;">
          <button class="btn danger" type="button" data-action="remove-selected-meters" ${selCount ? "" : "disabled"}>🗑 ${escapeHtml(t("remove_selected", "Remove selected"))}${selCount ? ` (${selCount})` : ""}</button>
          <span style="font-size:11px;color:var(--muted);">${escapeHtml(t("remove_selected_hint", "Tick the meters you want to remove from the configuration."))}</span>
        </div>
        <div class="table-wrap cards-sm">
          <table>
            <thead>
              <tr>
                <th style="width:28px;text-align:center;"><input type="checkbox" data-action="select-all-meters" ${allSel ? "checked" : ""} title="${escapeHtml(t("select_all", "Select all"))}" style="cursor:pointer;"></th>
                <th>${escapeHtml(t("webui_id", "ID"))}</th>
                <th>${escapeHtml(t("webui_name", "Name"))}</th>
                <th>${escapeHtml(t("driver", "Driver"))}</th>
                <th>${escapeHtml(t("manufacturer_col", "Manufacturer"))}</th>
                <th>${escapeHtml(t("media", "Medium"))}</th>
                <th>${escapeHtml(t("value_label", "Value"))}</th>
                <th>${escapeHtml(t("webui_last_seen", "Last seen"))}</th>
                <th>15m${seenWindowHint(15)}</th>
                <th>60m${seenWindowHint(60)}</th>
                <th>${escapeHtml(t("reception", "Interval"))}${receptionLegendInfo()}</th>
                <th></th>
              </tr>
            </thead>
            <tbody id="discover-configured-tbody">
              ${rows.map(row => {
                const id           = row.id || "";
                const lastSeenDate = row.last_seen ? new Date(row.last_seen) : null;
                const ageS         = (lastSeenDate && !isNaN(lastSeenDate))
                  ? (Date.now() - lastSeenDate.getTime()) / 1000
                  : Infinity;
                const seen15mAdj = ageS > 15 * 60 ? 0 : Number(row.seen_15m || 0);
                const seen60mAdj = ageS > 60 * 60 ? 0 : Number(row.seen_60m || 0);
                const {icon: mIcon, mc} = mediaIcon(row.media || "", row.driver || "");
                const mediaLabel = t(`media_${mc}`, mc);
                const valueStr   = (row.value && row.value !== "-") ? row.value : "—";
                // data-value carries the parsed numeric value for the filter.
                // Non-numeric ("—") becomes empty so the row is hidden when
                // any filter is active (no value to compare against).
                const numericVal = parseFloat(valueStr);
                const dataVal    = Number.isFinite(numericVal) ? String(numericVal) : "";
                const mfrRaw     = String(row.manufacturer || "").trim();
                const mfrCompact = compactManufacturer(mfrRaw);
                const mfrCell    = mfrCompact
                  ? `<span style="font-size:12px;color:var(--text-soft);" title="${escapeHtml(mfrRaw)}">${escapeHtml(mfrCompact)}</span>`
                  : `<span style="color:var(--muted);">—</span>`;
                // A wired meter's driver lives in mbus_meters, which
                // update_meter_in_options() does not search - opening the driver
                // modal for one answered "Meter <id> not found in options." and
                // left the name field empty. Route it to the tab that owns it,
                // exactly as the Meters tab already does.
                const isWired    = row.source === "mbus";
                const selectCell = isWired
                  ? `<span style="color:var(--muted);" title="${escapeHtml(t("source_mbus_hint", "Reading from the wired M-Bus polling instance"))}">—</span>`
                  : `<input type="checkbox" data-action="toggle-select-meter" data-id="${escapeHtml(id)}" ${state.selectedRemoval.has(id) ? "checked" : ""} style="cursor:pointer;">`;
                const actionCell = isWired
                  ? `<a class="btn" href="#mbus">${escapeHtml(t("source_mbus_manage", "Manage in M-Bus"))}</a>`
                  : `<div class="actions">
                      ${row.preview_active === "true" ? `<button class="btn" data-action="cancel-preview" data-id="${escapeHtml(id)}">${escapeHtml(t("cancel_preview", "Cancel preview"))}</button>` : ""}
                      <button class="btn" data-action="open-edit-driver" data-id="${escapeHtml(id)}" data-driver="${escapeHtml(row.driver || "auto")}">${escapeHtml(t("change_driver_btn", "Driver…"))}</button>
                    </div>`;
                return `
                  <tr data-value="${escapeHtml(dataVal)}" data-id="${escapeHtml(id)}" data-driver="${escapeHtml(row.driver || "")}">
                    <td style="text-align:center;">${selectCell}</td>
                    <td><strong>${escapeHtml(id)}</strong>${aesLockBadge(row)}${reportedIdNote(row)}</td>
                    <td><span style="margin-right:5px;font-size:15px;vertical-align:middle;">${mIcon}</span>${escapeHtml(row.name || id || "-")}</td>
                    <td>${escapeHtml(row.driver || "-")}</td>
                    <td>${mfrCell}</td>
                    <td>${escapeHtml(mediaLabel)}</td>
                    <td>
                      ${meterValueCell(row)}
                    </td>
                    <td data-label="${escapeHtml(t("card_last_seen", "last:"))}">${fmtTime(row.last_seen)}</td>
                    <td data-label="15 min:">${escapeHtml(String(seen15mAdj))}</td>
                    <td data-label="60 min:">${escapeHtml(String(seen60mAdj))}</td>
                    <td style="color:var(--muted);font-size:12px;">${escapeHtml(fmtInterval(row.avg_interval_s))}${espReceptionBadges(row)}</td>
                    <td>${actionCell}</td>
                  </tr>`;
              }).join("")}
            </tbody>
          </table>
        </div>
      </section>
    `;
  }

  // Live value filter for the Discover page tables.
  // Exposed on window so inline `oninput=` handlers in the rendered HTML
  // can call it without going through the IIFE closure. Operates on DOM
  // directly (display:none on non-matching rows) — no re-render, no focus
  // loss on every keystroke.
  window.__discoverFilterByValue = function () {
    const valInp = document.getElementById("discover-search-value");
    const tolInp = document.getElementById("discover-search-tolerance");
    const drvInp = document.getElementById("discover-filter-driver");
    const idInp  = document.getElementById("discover-filter-id");
    const tables = [
      {tbody: document.getElementById("discover-configured-tbody"), count: document.getElementById("discover-configured-count"), suffix: ""},
      {tbody: document.getElementById("discover-candidates-tbody"), count: document.getElementById("discover-candidate-count"), suffix: ` ${t("webui_visible", "visible")}`},
    ].filter(x => x.tbody);

    const searchStr = ((valInp && valInp.value) || "").trim();
    const searchVal = parseFloat(searchStr.replace(",", "."));
    const tolerance = parseFloat(((tolInp && tolInp.value) || "0.05").replace(",", ".")) || 0.05;
    const valActive = searchStr !== "" && Number.isFinite(searchVal);
    const drvTerm = ((drvInp && drvInp.value) || "").trim().toLowerCase();
    const idTerm  = ((idInp && idInp.value) || "").trim().toLowerCase();
    const incInp = document.getElementById("discover-include-configured");
    const incConfigured = !!(incInp && incInp.checked);

    // A group-divider row carries no data-id / data-value, just a colspan cell.
    const isHeader = (r) => !r.hasAttribute("data-id") && !r.hasAttribute("data-value") && !!r.querySelector("td[colspan]");

    // Each active filter ANDs with the others. The value filter applies to both
    // tables; driver/id apply to the candidates table always, and to the
    // configured ("saved meters") table only when the checkbox is on. A row that
    // does not carry an attribute passes that filter.
    const rowMatches = (r, applyDrvId) => {
      if (valActive) {
        const rowVal = parseFloat(r.dataset.value);
        if (!(Number.isFinite(rowVal) && Math.abs(rowVal - searchVal) <= tolerance)) return false;
      }
      if (applyDrvId) {
        if (drvTerm !== "" && r.dataset.driver !== undefined &&
            !String(r.dataset.driver).toLowerCase().includes(drvTerm)) return false;
        if (idTerm !== "" && r.dataset.id !== undefined &&
            !String(r.dataset.id).toLowerCase().startsWith(idTerm)) return false;
      }
      return true;
    };

    tables.forEach(({tbody, count, suffix}) => {
      const applyDrvId  = tbody.id !== "discover-configured-tbody" || incConfigured;
      const tableActive = valActive || (applyDrvId && (drvTerm !== "" || idTerm !== ""));
      const trs = Array.from(tbody.querySelectorAll("tr"));
      const dataRows = trs.filter(r => !isHeader(r));
      const total = dataRows.length;
      if (!tableActive) {
        trs.forEach(r => { r.style.display = ""; });
        if (count) count.textContent = count.dataset.default || `${total}${suffix}`;
        return;
      }

      let matched = 0;
      dataRows.forEach(r => {
        const ok = rowMatches(r, applyDrvId);
        r.style.display = ok ? "" : "none";
        if (ok) matched++;
      });
      // Hide a group header when every data row until the next header is hidden.
      trs.forEach((r, i) => {
        if (!isHeader(r)) return;
        let anyVisible = false;
        for (let j = i + 1; j < trs.length && !isHeader(trs[j]); j++) {
          if (trs[j].style.display !== "none") { anyVisible = true; break; }
        }
        r.style.display = anyVisible ? "" : "none";
      });
      if (count) count.textContent = `${matched} / ${total}${suffix}`;
    });
  };

  window.__discoverClearValueFilter = function () {
    ["discover-search-value", "discover-filter-driver", "discover-filter-id"].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = "";
    });
    window.__discoverFilterByValue && window.__discoverFilterByValue();
  };

  // The RX history download: the last hours, shorter than what the history
  // covers, and all of it. The size is known only after the download.
  function rxExportActions(info) {
    const span = Number(info?.span_h);
    const hasSpan = info?.span_h != null && Number.isFinite(span);
    const hours = hasSpan ? [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 48].filter((h) => h < span) : [];
    const mb = Number(info?.size_mb || 0);
    const allLabel = hasSpan
      ? `${t("rx_export_all", "All")} (${span.toFixed(1)} h, ${mb} MB)`
      : t("rx_export_all", "All");
    return `<div class="page-actions">
      <span>${escapeHtml(t("download_rx_history", "Download RX history"))}:</span>
      ${hours.map((h) => `<a class="btn" href="api/esp-rx?download=1&amp;hours=${h}" download>${h} h</a>`).join("")}
      <a class="btn" href="api/esp-rx?download=1" download>${escapeHtml(allLabel)}</a>
    </div>`;
  }

  function discoverPage() {
    const data = state.data || {};
    const allCandidates = asArray(data.candidates);
    const filteredCandidates = applyMediaFilter(allCandidates, "type");
    // The media chips sit in the candidates section and filter only that list.
    // Applied to the configured meters too, a chip that matched none of them
    // made the whole "configured meters on air" section vanish.
    const allMeters = asArray(data.meters);
    const pending = pendingMeters();
    const rxDownloadEnabled = Boolean(data.options?.esp_rx_api_enabled);
    const candidateCountLabel = `${filteredCandidates.length}${filteredCandidates.length !== allCandidates.length ? `/${allCandidates.length}` : ""} ${t("webui_visible", "visible")}`;
    // The RX history download sits above everything: it is what one comes to
    // this page for when exporting, and the candidate list below runs long.
    return `
      ${rxDownloadEnabled ? rxExportActions(data.rx_history) : ""}
      ${discoverValueFilterBar(allMeters.length + filteredCandidates.length)}
      ${discoverConfiguredPanel(allMeters)}
      ${pending.length ? pendingMetersSection(pending, data.analysis || {}) : ""}
      <section class="section">
        <div class="section-head">
          <h2>${escapeHtml(t("detected_candidates", "Detected candidates"))}</h2>
          <div class="actions">
            <span id="discover-candidate-count" data-default="${escapeHtml(candidateCountLabel)}">${escapeHtml(candidateCountLabel)}</span>
          </div>
        </div>
        ${filterChips()}
        ${allCandidates.length && !filteredCandidates.length
          ? `<div class="empty">${escapeHtml(t("webui_no_candidates_filter", "No candidates for this filter."))}</div>`
          : candidateTable(filteredCandidates, true)}
      </section>
      <section class="section">
        <div class="section-head">
          <h2>${escapeHtml(t("ignored", "Ignored"))}</h2>
          <span>${asArray(data.ignored).length} ${escapeHtml(t("webui_id", "ID"))}</span>
        </div>
        ${ignoredList(asArray(data.ignored))}
      </section>
    `;
  }

  function ignoredList(rows) {
    if (!rows.length) return `<div class="empty">${escapeHtml(t("webui_no_ignored", "No ignored candidates."))}</div>`;
    return `
      <div class="table-wrap">
        <table>
          <thead><tr><th>${escapeHtml(t("webui_id", "ID"))}</th><th></th></tr></thead>
          <tbody>
            ${rows
              .map(
                (id) => `
                  <tr>
                    <td><strong>${escapeHtml(id)}</strong></td>
                    <td><button class="btn" data-action="unignore" data-id="${escapeHtml(id)}">${escapeHtml(t("restore", "Restore"))}</button></td>
                  </tr>
                `,
              )
              .join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  function searchPage() {
    const data = state.data || {};
    const cfg = data.search_config || {};
    const status = data.search_status || {};
    const active = !!cfg.search_mode || ["collecting", "search", "matched"].includes(String(status.phase || ""));
    return `
      <section class="section search-card card">
        <div class="section-head">
          <h2>${escapeHtml(t("search_config", "Search mode"))}</h2>
          ${active ? `<span class="pill warn"><span class="dot"></span>${escapeHtml(t("active", "Active"))}</span>` : `<span class="pill muted">${escapeHtml(t("webui_idle", "Idle"))}</span>`}
        </div>
        <form id="search-form" class="form-grid">
          <div class="field">
            <label for="expected">${escapeHtml(t("expected_label", "Expected m3"))}</label>
            <input id="expected" name="expected" inputmode="decimal" value="${escapeHtml(cfg.search_expected_value_m3 || "0")}">
          </div>
          <div class="field">
            <label for="tolerance">${escapeHtml(t("tolerance_m3_label", "Tolerance m3"))}</label>
            <input id="tolerance" name="tolerance" inputmode="decimal" value="${escapeHtml(cfg.search_tolerance_m3 || "0.05")}">
          </div>
          <div class="field">
            <label>&nbsp;</label>
            <div class="actions">
              <button class="btn primary" type="submit" name="action" value="start">${escapeHtml(t("webui_start", "Start"))}</button>
              <button class="btn" type="submit" name="action" value="stop">${escapeHtml(t("webui_stop", "Stop"))}</button>
            </div>
          </div>
        </form>
      </section>
      <section class="section grid two">
        <div>
          <div class="section-head"><h2>${escapeHtml(t("webui_search_cache", "Search cache"))}</h2><span>${asArray(data.search_candidates).length} ${escapeHtml(t("webui_rows", "rows"))}</span></div>
          ${simpleRows(asArray(data.search_candidates), ["id", "driver", "type"])}
        </div>
        <div>
          <div class="section-head"><h2>${escapeHtml(t("webui_matches", "Matches"))}</h2><span>${asArray(data.search_matches).length} ${escapeHtml(t("webui_rows", "rows"))}</span></div>
          ${simpleRows(asArray(data.search_matches), ["id", "driver", "value_m3", "diff_m3"])}
        </div>
      </section>
    `;
  }

  // ── ESP event table ───────────────────────────────────────────────────────
  const ESP_COLORS = {
    summary:            "var(--event-summary)",
    summary_15min:      "var(--event-summary-15min)",
    summary_60min:      "var(--event-summary-60min)",
    dropped:            "var(--event-dropped)",
    truncated:          "var(--event-truncated)",
    rx_path:            "var(--event-rx-path)",
    suggestion:         "var(--event-suggestion)",
    boot:               "var(--event-boot)",
    busy_ether_changed: "var(--event-busy-ether)",
    meter_snapshot:     "var(--event-meter-snapshot)",
    meter_window:       "var(--event-meter-window)",
  };
  const ESP_ICONS = {
    summary:            "📊",
    summary_15min:      "📊",
    summary_60min:      "📊",
    dropped:            "✗",
    truncated:          "⚠",
    rx_path:            "📡",
    suggestion:         "💡",
    boot:               "🔄",
    busy_ether_changed: "📶",
    meter_snapshot:     "📸",
    meter_window:       "🪟",
  };
  const ESP_KEY_MAP = {
    summary:            ["listen_mode","total","ok","dropped","drop_pct","avg_ok_rssi","hint_en"],
    summary_15min:      ["listen_mode","total","ok","dropped","drop_pct","avg_ok_rssi","hint_en"],
    summary_60min:      ["listen_mode","total","ok","dropped","drop_pct","avg_ok_rssi","hint_en"],
    dropped:            ["stage","reason","detail","mode"],
    truncated:          ["stage","reason","detail","mode"],
    rx_path:            ["stage","mode","rssi"],
    suggestion:         ["chip","code","yaml_key","suggested_value"],
    boot:               ["radio","listen_mode","version"],
    busy_ether_changed: ["chip","state","drop_pct"],
    meter_snapshot:     ["trigger","elapsed_s"],
    meter_window:       ["trigger","id","mode","count_window","count_total","win_avg_rssi"],
  };

  function espEventSummary(payloadStr, evtype) {
    let d = {};
    try { d = JSON.parse(payloadStr || "{}"); } catch(_) { return (payloadStr || "").slice(0, 80); }
    const keys = ESP_KEY_MAP[evtype] || Object.keys(d).slice(0, 5);
    const parts = [];
    for (const k of keys) {
      const v = d[k];
      if (v !== undefined && v !== null && String(v) !== "" && String(v) !== "null") {
        parts.push(`${k}=${v}`);
      }
    }
    if (evtype === "meter_snapshot") {
      const meters = Array.isArray(d.meters) ? d.meters : [];
      if (meters.length) {
        const ids = meters.filter(m => m && m.id).map(m => m.id).join("  ");
        parts.push(`meters=${meters.length} [${ids}]`);
      }
    }
    const text = parts.join("  ");
    return text.slice(0, 140) || (payloadStr || "").slice(0, 80);
  }

  function espDeviceFromTopic(topic) {
    const parts = String(topic || "").split("/");
    return parts.length >= 3 && parts[0] === "wmbus" ? parts[1] : "";
  }

  function filterEspEventsByActiveDevices(rows, activeDevices) {
    if (!(activeDevices instanceof Set) || activeDevices.size === 0) return rows;
    return rows.filter(row => activeDevices.has(espDeviceFromTopic(row.topic)));
  }

  function espEventsTable(rows, activeDevices) {
    if (!rows.length) return `<div class="empty">${escapeHtml(t("webui_no_events", "No events yet."))}</div>`;
    // activeDevices may be a Set (new caller in espLogsPage) or a single
    // string (older callers, kept for back-compat). Normalise to a Set.
    const activeSet = activeDevices instanceof Set
      ? activeDevices
      : (typeof activeDevices === "string" && activeDevices ? new Set([activeDevices]) : new Set());
    const visibleRows = filterEspEventsByActiveDevices(rows, activeSet);
    if (!visibleRows.length) {
      return `<div class="empty">${escapeHtml(t("esp_no_active_events", "No events for the active ESP yet."))}</div>`;
    }
    return `
      <div class="table-wrap">
        <table class="esp-events-tbl">
          <thead>
            <tr>
              <th style="white-space:nowrap;">${escapeHtml(t("webui_time","Time"))}</th>
              <th>${escapeHtml(t("webui_type","Type"))}</th>
              <th>${escapeHtml(t("webui_topic","Topic"))}</th>
              <th>${escapeHtml(t("webui_summary","Summary"))}</th>
            </tr>
          </thead>
          <tbody>
            ${visibleRows.map(row => {
              const evtype     = row.evtype || "unknown";
              const color      = ESP_COLORS[evtype] || "var(--muted)";
              const icon       = ESP_ICONS[evtype]  || "·";
              const epoch      = Number(row.epoch || 0);
              const timeStr    = epoch ? new Date(epoch * 1000).toLocaleString() : "-";
              const topic      = (row.topic || "").split("/").slice(-3).join("/");
              const rowDevice  = espDeviceFromTopic(row.topic);
              const isActive   = rowDevice && activeSet.has(rowDevice);
              const activeDot  = isActive ? `<span style="color:var(--indicator-active);margin-left:3px;font-size:9px;" title="active ESP">●</span>` : "";
              const summary    = espEventSummary(row.payload || "", evtype);
              return `
                <tr>
                  <td style="white-space:nowrap;color:var(--text-soft);font-size:11px;">${escapeHtml(timeStr)}</td>
                  <td style="white-space:nowrap;">
                    <span style="color:${color};font-weight:700;">${icon} ${escapeHtml(evtype)}</span>
                  </td>
                  <td style="color:var(--text-soft);font-size:11px;white-space:nowrap;">${escapeHtml(topic)}${activeDot}</td>
                  <td style="font-size:12px;word-break:break-word;max-width:420px;">${escapeHtml(summary)}</td>
                </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  function simpleRows(rows, fields) {
    if (!rows.length) return `<div class="empty">${escapeHtml(t("webui_no_rows", "No rows."))}</div>`;
    return `
      <div class="table-wrap">
        <table>
          <thead><tr>${fields.map((field) => `<th>${escapeHtml(field)}</th>`).join("")}</tr></thead>
          <tbody>
            ${rows
              .map((row) => `<tr>${fields.map((field) => `<td>${field === "id" ? `<strong>${escapeHtml(row[field] || "-")}</strong>` : escapeHtml(row[field] || "-")}</td>`).join("")}</tr>`)
              .join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  // Notice above a live log: no RAM directory (the log is off), a failed
  // fetch, or nothing logged yet.
  function liveLogNotice(log, emptyText) {
    const box = (text) => `<div class="empty">${escapeHtml(text)}</div>`;
    if (log.available === false) {
      return box(t("live_log_unavailable", "Live logs are kept only in the add-on's RAM directory (/tmp on tmpfs). This system has none, so they are off to spare the data disk."));
    }
    if (log.error) return box(`${t("live_log_error", "Cannot load the log")}: ${log.error}`);
    if (!log.loaded) return box(t("webui_loading", "Loading..."));
    if (!asArray(log.rows).length) return box(emptyText);
    return "";
  }

  function logsTabs() {
    const tabs = [
      ["events", t("live_log_events_tab", "Add-on events")],
      ["wmbusmeters", t("live_log_wmbusmeters_tab", "wmbusmeters")],
    ];
    return `<div class="filters">${tabs.map(([key, label]) =>
      `<span class="filter${state.logsTab === key ? " active" : ""}" data-action="logs-tab" data-tab="${key}" style="cursor:pointer;">${escapeHtml(label)}</span>`
    ).join("")}</div>`;
  }

  // One line of the wmbusmeters log. A decoded telegram (a JSON line) is one
  // row "name · id · driver" with the start of the JSON; a click shows the
  // whole JSON formatted. Other lines (warnings, key errors, start-up) as is.
  // Full or compact frame, from the "hex" wmbusmeters adds (addtelegramhex,
  // decrypted). The TPL CI byte follows the 10-byte DLL header, or an ELL
  // header (CI 8C-8F, 2/8/10/16 bytes) first: 72/78/7A carry the record
  // headers (full), 73/79/7B only a format signature (compact - decodable
  // once wmbusmeters has seen a full frame of that meter or knows the format).
  function telegramFrameKind(hex) {
    const h = String(hex || "");
    if (!/^[0-9A-Fa-f]+$/.test(h) || h.length < 24) return "";
    const byte = (i) => parseInt(h.slice(i * 2, i * 2 + 2), 16);
    let pos = 10;
    const ell = {0x8C: 2, 0x8D: 8, 0x8E: 10, 0x8F: 16}[byte(pos)];
    if (ell !== undefined) pos += 1 + ell;
    if (pos * 2 + 2 > h.length) return "";
    const ci = byte(pos);
    if ([0x72, 0x78, 0x7A].includes(ci)) return "full";
    if ([0x73, 0x79, 0x7B].includes(ci)) return "compact";
    if (ci >= 0xA0 && ci <= 0xB7) return "mfr";
    return "";
  }

  function wmbusmetersLogRow(row) {
    const time = `<span class="live-log-time">${escapeHtml(row.time.slice(11))}</span>`;
    if (!row.text.startsWith("{")) {
      return `<div class="live-log-row">${time}<span class="live-log-msg">${escapeHtml(row.text)}</span></div>`;
    }
    let parsed = null;
    try { parsed = JSON.parse(row.text); } catch (error) { parsed = null; }
    const key = `${row.time}|${row.text.length}|${row.text.slice(0, 80)}`;
    const open = state.expandedLogLines.has(key);
    const head = parsed
      ? [parsed.name, parsed.id, parsed.meter || parsed.driver].filter(Boolean).join(" · ")
      : t("live_log_json_cut", "JSON (cut)");
    const kind = parsed ? telegramFrameKind(parsed.hex) : "";
    const kindLabel = {
      full: t("log_frame_full", "full frame"),
      compact: t("log_frame_compact", "compact frame"),
      mfr: t("log_frame_mfr", "manufacturer format"),
    }[kind];
    const kindBadge = kindLabel
      ? ` <span class="log-frame ${kind}" title="${escapeHtml(t("log_frame_hint", "From the telegram's CI byte. A compact frame decodes only after wmbusmeters has seen a full frame of the meter, or knows its format."))}">${escapeHtml(kindLabel)}</span>`
      : "";
    return `
      <div class="live-log-row json" data-action="log-line-toggle" data-key="${escapeHtml(key)}" style="cursor:pointer;">
        ${time}
        <span class="live-log-msg">
          <span class="live-log-head">${open ? "▾" : "▸"} ${escapeHtml(head)}${kindBadge}</span>
          ${open
            ? `<pre class="live-log-json">${escapeHtml(parsed ? JSON.stringify(parsed, null, 2) : row.text)}</pre>`
            : `<span class="live-log-preview">${escapeHtml(row.text)}</span>`}
        </span>
      </div>`;
  }

  // The decoding wmbusmeters' own output, newest first.
  function wmbusmetersLogSection() {
    const log = state.liveLog.wmbusmeters;
    const rows = asArray(log.rows).slice().reverse();
    const notice = liveLogNotice(log, t("live_log_wmbusmeters_empty", "Nothing from wmbusmeters yet. Its output appears here line by line as it decodes."));
    return `
      <section class="section">
        <div class="section-head"><h2>${escapeHtml(t("live_log_wmbusmeters_title", "wmbusmeters output"))}</h2><span>${rows.length} ${escapeHtml(t("webui_rows", "rows"))}${logExportLink("wmbusmeters")}</span></div>
        ${logsTabs()}
        ${notice || `<div class="live-log">${rows.map((row) => wmbusmetersLogRow(row)).join("")}</div>`}
      </section>
    `;
  }

  function logsPage() {
    const data = state.data || {};
    if (state.logsTab === "wmbusmeters") return wmbusmetersLogSection();
    // Legend ported from old webui page_logs: explains what "RAW" and
    // "candidate" entries mean in the event stream, plus a color key
    // matching the new event-level CSS classes (ok / warn / candidate /
    // error). Helps users read the log without having to learn the
    // colour code by trial and error.
    return `
      ${logsTabs()}
      <section class="section">
        <div class="section-head"><h2>${escapeHtml(t("webui_runtime_events", "Runtime events"))}</h2><span>${asArray(data.events).length} ${escapeHtml(t("webui_rows", "rows"))}${logExportLink("events")}</span></div>
        <div style="margin-bottom:12px;padding:10px 14px;border:1px dashed var(--border-dashed);border-radius:8px;color:var(--text-soft);font-size:12px;display:grid;gap:6px;">
          <div><b style="color:var(--text-label);">${escapeHtml(t("webui_legend", "Legend"))}:</b></div>
          <div>${escapeHtml(t("raw_legend", "RAW telegram received = raw HEX frame arrived from MQTT."))}</div>
          <div>${escapeHtml(t("candidate_legend", "candidate = meter detected in LISTEN/SEARCH, but not configured in meters[]."))}</div>
          <div style="display:flex;gap:14px;flex-wrap:wrap;margin-top:4px;">
            <span><span style="display:inline-block;width:8px;height:8px;background:var(--status-ok-bright);border-radius:50%;margin-right:5px;"></span>ok</span>
            <span><span style="display:inline-block;width:8px;height:8px;background:var(--status-warn-strong);border-radius:50%;margin-right:5px;"></span>warn / candidate</span>
            <span><span style="display:inline-block;width:8px;height:8px;background:var(--status-bad-strong);border-radius:50%;margin-right:5px;"></span>error</span>
          </div>
        </div>
        ${eventsList(asArray(data.events))}
      </section>
    `;
  }

  // ── Diagnostics tab ────────────────────────────────────────────────────────
  //
  // Comparison first, detail second. With several boards the opening question
  // is never "what is board X doing" but "which one behaves differently", and
  // four stacked cards answer that badly.
  //
  // The restart column exists because a restart used to be invisible: it resets
  // the sequence counters, so the event erases its own evidence. Four boards
  // here rebooted every 15 minutes for a whole day and the only symptom was
  // slightly worse reception.
  function diagStatusPill(status) {
    const map = {
      ok: ["ok", t("diag_status_ok", "OK")],
      warn: ["warn", t("diag_status_warn", "needs attention")],
      alarm: ["warn", t("diag_status_alarm", "alarm")],
      unknown: ["", t("diag_status_unknown", "not enough data")],
    };
    const pair = map[status] || map.unknown;
    return `<span class="pill ${pair[0]}" style="font-size:11px;">${escapeHtml(pair[1])}</span>`;
  }

  function diagAge(seconds) {
    const n = Number(seconds) || 0;
    if (n <= 0) return "-";
    if (n < 120) return `${Math.round(n)} s`;
    if (n < 7200) return `${Math.round(n / 60)} min`;
    return `${Math.round(n / 3600)} h`;
  }

  function diagReasonNotes(device) {
    const reasons = asArray(device.reasons);
    const notes = [];
    if (reasons.indexOf("silent") >= 0) {
      const alive = (device.lights || {}).alive || {};
      notes.push(t("diag_reason_silent", "The board has sent no health pulse for {age}. It is switched off, has lost Wi-Fi or MQTT, or has hung. Reception from it resumes only when it comes back; check its power supply first.", {age: diagAge(alive.pulse_age_s)}));
    }
    if (reasons.indexOf("api_reboot_timeout") >= 0) {
      notes.push(t("diag_reason_api_reboot_timeout", "Restarts are spaced about 15 minutes apart. That is ESPHome's default api.reboot_timeout, which restarts the board whenever no Native API client is connected - and an MQTT-only receiver has none. Set reboot_timeout: 0s under api: in the firmware YAML."));
    } else if (reasons.indexOf("reboot_loop") >= 0) {
      notes.push(t("diag_reason_reboot_loop", "The board restarted several times in the last 24 hours. Reception statistics reset on every restart."));
    } else if (reasons.indexOf("reboots") >= 0) {
      notes.push(t("diag_reason_reboots", "The board restarted more than once in the last 24 hours. A single restart is not flagged, because reflashing the board causes one."));
    }
    if (reasons.indexOf("sequence_gaps") >= 0) {
      notes.push(t("diag_reason_gaps", "Events are missing from this board's sequence. That proves an event was lost between the ESP and this add-on; it does not say the radio was at fault."));
    }
    if (reasons.indexOf("not_enough_data") >= 0) {
      notes.push(t("diag_reason_young", "Too few events since the last restart to judge anything yet."));
    }
    return notes;
  }

  // A board with no clock still works; it just cannot say when a frame
  // arrived. Worth stating, because an empty timestamp column otherwise
  // reads as a bug in the add-on.
  function diagClockText(clock) {
    const c = clock || {};
    if (!c.stamped && !c.unstamped) return "-";
    if (!c.stamped) return t("diag_clock_none", "no timestamp");
    const skew = Math.abs(Number(c.skew_s) || 0);
    const skewText = `${skew} s`;
    if (c.partial) return `${t("diag_clock_partial", "partly stamped")} (${skewText})`;
    return `${t("diag_clock_synced", "synced")} (${skewText})`;
  }

  // Split "  key: value (marker)" into pieces the panel can style.
  // The marker is the useful signal: "default" is background noise,
  // "CHANGED" is why the reader opened the panel in the first place.
  function diagConfigParse(line) {
    const raw = String(line || "").replace(/^\s+/, "");
    const m = raw.match(/^\s*([^:]+?):\s*(.*?)\s*\(([^)]+)\)\s*$/);
    if (!m) return { key: raw, value: "", marker: "", state: "info" };
    const marker = m[3].trim();
    let state = "info";
    if (/^CHANGED/i.test(marker)) state = "changed";
    else if (/^default/i.test(marker)) state = "default";
    else if (/^set$/i.test(marker)) state = "set";
    else if (/^required$/i.test(marker)) state = "info";
    return { key: m[1].trim(), value: m[2].trim(), marker, state };
  }

  // Rozwijana pod re-renderach - <details> gubi stan, wiec pamietamy je
  // per plytka w localStorage; delegowany listener nizej dopisuje toggle.
  function diagConfigOpenKey(name) { return "esp:cfg-open:" + String(name || ""); }
  // Toggle event nie bubbluje - jeden listener w capture'ie zbiera wszystko.
  if (typeof window !== "undefined" && !window.diagConfigOpenListenerBound) {
    window.diagConfigOpenListenerBound = true;
    document.addEventListener("toggle", (ev) => {
      const el = ev.target;
      if (!el || el.tagName !== "DETAILS") return;
      const key = el.getAttribute("data-cfg-key");
      if (!key) return;
      try { localStorage.setItem(key, el.open ? "1" : (el.getAttribute("data-cfg-closed") || "0")); } catch (_) {}
    }, true);
  }
  function diagConfigSection(cfg, name) {
    const rows = (cfg && Array.isArray(cfg.lines)) ? cfg.lines : [];
    if (!rows.length) return "";
    const colorFor = st => st === "changed" ? "var(--state-changed)"
      : st === "default" ? "var(--text-soft)"
      : st === "set" ? "var(--state-set)" : "var(--text-label)";
    const body = rows.map(line => {
      const p = diagConfigParse(line);
      const c = colorFor(p.state);
      return `<tr>` +
        `<td style="color:var(--text-soft);padding:2px 6px 2px 0;white-space:nowrap;">${escapeHtml(p.key)}</td>` +
        `<td style="padding:2px 6px;">${escapeHtml(p.value)}</td>` +
        `<td style="text-align:right;padding:2px 0;color:${c};font-size:11px;">${escapeHtml(p.marker)}</td>` +
        `</tr>`;
    }).join("");
    const radioTag = cfg.radio ? ` <span style="color:var(--text-soft);font-weight:400;">(${escapeHtml(cfg.radio)})</span>` : "";
    const changed = rows.reduce((n, line) => n + (diagConfigParse(line).state === "changed" ? 1 : 0), 0);
    const changedTag = changed > 0
      ? ` <span style="color:var(--state-changed);font-weight:400;">(${changed} ${escapeHtml(t("diag_config_changed", "changed"))})</span>`
      : "";
    let openAttr = "";
    try { if (localStorage.getItem(diagConfigOpenKey(name)) === "1") openAttr = " open"; } catch (_) {}
    const key = escapeHtml(diagConfigOpenKey(name));
    return `<details data-cfg-key="${key}" style="margin-top:12px;"${openAttr}><summary style="cursor:pointer;font-size:12px;color:var(--text-soft);margin-bottom:4px;list-style:revert;">${escapeHtml(t("diag_config", "Configuration"))}${radioTag}${changedTag}</summary><table style="width:100%;font-size:12px;font-family:ui-monospace,Menlo,Consolas,monospace;margin-top:6px;">${body}</table></details>`;
  }
  function diagDeviceCard(device) {
    const notes = diagReasonNotes(device);
    const noteHtml = notes.length
      ? `<div style="margin-top:10px;display:flex;flex-direction:column;gap:6px;">${notes.map(n => `<div style="font-size:12px;color:var(--text-label);background:var(--surface-inset);border:1px dashed var(--border-dashed);border-radius:6px;padding:8px 10px;">${escapeHtml(n)}</div>`).join("")}</div>`
      : "";
    const kv = [
      [t("diag_frames", "Frames"), String(device.frames || 0)],
      [t("diag_meters", "Meters"), String(device.meters || 0)],
      [t("diag_last_frame", "Last frame"), diagAge(device.age_s)],
      [t("diag_uptime", "Uptime"), diagAge(device.uptime_s)],
      [t("diag_boot_id", "boot_id"), String(device.boot_id || "-")],
      [t("diag_last_seq", "Last seq"), String(device.last_seq || 0)],
      [t("diag_missing", "Missing events"), String(device.missing || 0)],
      [t("diag_out_of_order", "Out of order"), String(device.out_of_order || 0)],
      [t("diag_reboots", "Restarts (24 h)"), String(device.reboots_24h || 0)],
      [t("diag_clock", "ESP clock"), diagClockText(device.clock)],
    ];
    return `
      <div class="card" style="margin-top:10px;">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
          <strong>${escapeHtml(device.name || "?")}</strong>
          ${diagStatusPill(device.status)}
        </div>
        <table style="width:100%;font-size:13px;">
          ${kv.map(pair => `<tr><td style="color:var(--text-soft);padding:2px 0;">${escapeHtml(pair[0])}</td><td style="text-align:right;padding:2px 0;">${escapeHtml(pair[1])}</td></tr>`).join("")}
        </table>
        ${diagConfigSection(device.config, device.name)}
        ${noteHtml}
      </div>`;
  }

  // Board tiles (Boards tab): one per board the add-on hears, drawn from what
  // the board announces on <board>/diag/settings. Without it the board runs
  // firmware that cannot take settings: the tile is greyed out and says so.
  // A board that announces no settings and is not behind an ESP-NOW bridge
  // (the bridge case has its own message).
  function boardNoSettings(d) {
    const s = d.settings;
    return !d.removable && d.via !== "espnow" && (!s || typeof s !== "object" || !s.listen_mode);
  }

  // grouped: the explanation is shown once above the cards, so the card keeps
  // only its pill.
  function boardTile(d, grouped = false) {
    const name = String(d.name || "?");
    const s = d.settings;
    const pending = (state.bsPending || {})[name];
    // The board's colour from the Panel flow, so a board looks the same in both.
    const color = flowColors().get(name) || FLOW_STATE.unknown;
    const head = (pill) => `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <strong class="board-tile-name"><span class="board-tile-dot"></span>${escapeHtml(name)}</strong>${pill}</div>`;
    // A board behind an ESP-NOW bridge: chip, listen mode, bridge and link signal
    // from the pulse the bridge publishes for it. withChip=false on the settings
    // tile, which already shows the listen mode.
    const viaLine = (withChip) => {
      if (d.via !== "espnow") return "";
      const pu = d.pulse || {};
      const parts = [];
      if (withChip && pu.chip) parts.push(escapeHtml(String(pu.chip)));
      if (withChip && pu.listen_mode) parts.push(escapeHtml(String(pu.listen_mode)));
      parts.push(`${escapeHtml(t("bs_via_espnow", "behind ESP-NOW bridge"))}${pu.bridge ? ` <strong>${escapeHtml(String(pu.bridge))}</strong>` : ""}`);
      if (Number.isFinite(Number(pu.link_rssi)) && Number(pu.link_rssi) < 0) parts.push(`${escapeHtml(t("bs_link", "link"))} ${Number(pu.link_rssi)} dBm`);
      return `<p class="hint" style="margin:6px 0 0;">${parts.join(" · ")}</p>`;
    };
    if (d.removable) {
      // Quiet board: what the add-on has is the last state the broker keeps, not
      // the current one, and nobody is there to take a setting. So no buttons,
      // only what was known last - and the way to take it off the lists.
      const mode = String(((s || {}).listen_mode || {}).value || "");
      const known = [String((s || {}).radio || (d.config || {}).radio || (d.pulse || {}).chip || ""),
        mode === "both" ? t("bs_both", "both") : mode.toUpperCase()].filter(Boolean).join(" · ");
      const since = Number(d.last_alive) > 0
        ? t("bs_silent_since", "Last heard: {when}.", {when: fmtTime(new Date(Number(d.last_alive) * 1000).toISOString())})
        : t("bs_silent_start", "Not heard since the add-on started.");
      return `<div class="card board-tile board-tile-off" style="--c:${color}">
        ${head(`<span class="pill bad">${escapeHtml(t("silent_label", "silent"))}</span>`)}
        <p class="hint" style="margin:8px 0 0;">${escapeHtml(since)}${known ? ` ${escapeHtml(t("bs_silent_known", "Last known settings: {settings}.", {settings: known}))}` : ""}</p>
        <p class="hint" style="margin:8px 0 0;">${escapeHtml(t("bs_silent_note", "The board is switched off, replaced, or sends to another MQTT broker. Its settings can be changed again once it is back."))}</p>
        <div style="margin-top:10px;"><button class="btn sm danger" data-action="board-remove" data-board="${escapeHtml(name)}">${escapeHtml(t("bs_remove", "Remove board"))}</button></div>
      </div>`;
    }
    if ((!s || typeof s !== "object" || !s.listen_mode) && d.via === "espnow") {
      // Behind an ESP-NOW bridge (repeater mode): the board has no MQTT, so it can
      // never announce settings. Saying "rebuild it" would send the user in circles.
      return `<div class="card board-tile board-tile-off" style="--c:${color}">
        ${head(`<span class="pill muted">${escapeHtml(t("bs_via_espnow", "behind ESP-NOW bridge"))}</span>`)}
        ${viaLine(true)}
        <p class="hint" style="margin:8px 0 0;">${escapeHtml(t("bs_no_settings_espnow", "This board is behind an ESP-NOW bridge and has not sent its settings through it yet (or runs an older repeater firmware). Rebuild the node and the bridge from the current example to change its settings here."))}</p>
      </div>`;
    }
    if (!s || typeof s !== "object" || !s.listen_mode) {
      return `<div class="card board-tile board-tile-off" style="--c:${color}">
        ${head(`<span class="pill muted">${escapeHtml(t("bs_old_fw", "older firmware"))}</span>`)}
        ${grouped ? "" : `<p class="hint" style="margin:8px 0 0;">${escapeHtml(t("bs_no_settings", "This board does not announce settings (no diag/settings), so the add-on cannot change them. Rebuild it with the current component."))}</p>`}
      </div>`;
    }
    const lm = s.listen_mode || {};
    const value = String(lm.value || "");
    const unsupported = asArray(lm.unsupported);
    const weak = asArray(lm.weak);
    let pill = `<span class="pill ok">${escapeHtml(t("bs_online", "online"))}</span>`;
    let note = "";
    if (pending) {
      const ps = s[pending.key || "listen_mode"] || {};
      if (pending.value === String(ps.value || "") || (pending.value === "yaml" && ps.source === "yaml")) {
        delete state.bsPending[name];
      } else if (Date.now() - pending.at > 90000) {
        pill = `<span class="pill bad">${escapeHtml(t("bs_no_confirm", "not confirmed"))}</span>`;
        note = t("bs_pending_slow", "No confirmation from the board yet. Check that it is online.");
      } else {
        pill = `<span class="pill warn">${escapeHtml(t("bs_restarting", "restarting…"))}</span>`;
        note = t("bs_pending", "Sent. The board stores it and restarts (about 10 s).");
      }
    }
    const label = (o) => o === "both" ? t("bs_both", "both") : o.toUpperCase();
    const buttons = asArray(lm.options).map(o => {
      const on = o === value;
      const off = unsupported.includes(o) || !!(state.bsPending || {})[name];
      return `<button class="btn sm${on ? " primary" : ""}" data-action="board-set"
        data-board="${escapeHtml(name)}" data-key="listen_mode" data-value="${escapeHtml(o)}"
        ${off || on ? "disabled" : ""}>${escapeHtml(label(o))}${weak.includes(o) ? " ⚠" : ""}</button>`;
    }).join("");
    const hints = [];
    if (weak.includes("s1")) hints.push(t("bs_weak_s1", "S1 works on this chip, with weaker sensitivity."));
    if (unsupported.includes("s1")) hints.push(t("bs_unsupported_s1", "S1 is not available on this chip."));
    const source = lm.source === "stored"
      ? `${escapeHtml(t("bs_source_stored", "stored on the board"))} · <a href="#" data-action="board-set" data-board="${escapeHtml(name)}" data-key="listen_mode" data-value="yaml">${escapeHtml(t("bs_reset", "back to YAML ({value})", {value: label(String(lm.yaml || "both"))}))}</a>`
      : escapeHtml(t("bs_source_yaml", "from YAML"));
    // Further settings the board announces (diagnostic_mode, rx_gain, ...):
    // one row each with what it does, same buttons and "back to YAML".
    const optLabel = (spec, o) => o === "on" || o === "true" ? t("bs_on", "on")
      : o === "off" && spec.options.includes("on") ? t("bs_off", "off")
      : o === "false" ? t("bs_off", "off")
      : `${o}${spec.unit ? " " + spec.unit : ""}`;
    // Same order on every board, whatever order the firmware sends: the
    // settings all boards have first, then the chip's own.
    const ORDER = ["diagnostic_mode", "publish_rssi", "rx_gain", "long_gfsk_packets", "sx1276_busy_ether_mode"];
    const rank = (k) => (ORDER.indexOf(k) + 1) || ORDER.length + 1;
    const extra = Object.keys(s).filter((k) => !["v", "radio", "listen_mode"].includes(k)
      && s[k] && typeof s[k] === "object" && Array.isArray(s[k].options))
      .sort((x, y) => rank(x) - rank(y) || x.localeCompare(y)).map((k) => {
      const spec = s[k];
      const cur = String(spec.value || "");
      const btns = spec.options.map((o) => {
        const on = String(o) === cur;
        return `<button class="btn sm${on ? " primary" : ""}" data-action="board-set"
          data-board="${escapeHtml(name)}" data-key="${escapeHtml(k)}" data-value="${escapeHtml(String(o))}"
          ${on || pending ? "disabled" : ""}>${escapeHtml(optLabel(spec, String(o)))}</button>`;
      }).join("");
      const src = spec.source === "stored"
        ? `${escapeHtml(t("bs_source_stored", "stored on the board"))} · <a href="#" data-action="board-set" data-board="${escapeHtml(name)}" data-key="${escapeHtml(k)}" data-value="yaml">${escapeHtml(t("bs_reset", "back to YAML ({value})", {value: optLabel(spec, String(spec.yaml || ""))}))}</a>`
        : escapeHtml(t("bs_source_yaml", "from YAML"));
      const desc = t(`bo_${k}`, "");
      return `<div class="hint" style="margin:10px 0 4px;">${escapeHtml(t(`bs_key_${k}`, k))}: <strong>${escapeHtml(optLabel(spec, cur))}</strong> (${src})</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">${btns}</div>
        ${desc ? `<div class="bo-desc" style="font-size:11px;margin-top:4px;">${escapeHtml(desc)}</div>` : ""}`;
    }).join("");
    return `<div class="card board-tile" style="--c:${color}">
      ${head(pill)}
      ${viaLine(false)}
      <div class="hint" style="margin:6px 0;">${escapeHtml(String(s.radio || ""))} · ${escapeHtml(t("bs_listen_mode", "Listen mode"))}: <strong>${escapeHtml(label(value))}</strong> (${source})</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">${buttons}</div>
      ${extra}
      ${note ? `<p class="hint" style="margin:6px 0 0;">${escapeHtml(note)}</p>` : ""}
      ${hints.length ? `<p class="hint" style="margin:6px 0 0;">${escapeHtml(hints.join(" "))}</p>` : ""}
    </div>`;
  }

  function boardTiles(devices) {
    const sorted = devices.slice().sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
    // Two or more boards in the same "no settings" state: one banner with the
    // list instead of the same paragraph on every card.
    const noSettings = sorted.filter(boardNoSettings);
    const grouped = noSettings.length >= 2;
    const banner = grouped
      ? `<div class="notice" style="margin-bottom:12px;">${escapeHtml(t("bs_no_settings_many", "These boards do not announce settings (no diag/settings), so the add-on cannot change them. Rebuild them with the current component."))}
          <div style="margin-top:6px;"><strong>${noSettings.map((d) => escapeHtml(String(d.name || "?"))).join(", ")}</strong></div></div>`
      : "";
    return `<section class="section">
      <div class="section-head"><h2>${escapeHtml(t("bs_title", "Board settings"))}</h2>
        <span class="hint">${escapeHtml(t("bs_apply_restart", "A change restarts the board (about 10 s)."))}</span></div>
      ${banner}
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px;">${sorted.map((d) => boardTile(d, grouped)).join("")}</div>
      ${boardYamlHint()}
    </section>`;
  }

  function espDiagPage() {
    const diag = (state.data || {}).esp_diag || {};
    const devices = asArray(diag.devices);
    if (!devices.length) {
      return `
        <section class="section">
          <div class="section-head"><h2>${escapeHtml(t("nav_diagnostics", "Diagnostics"))}</h2></div>
          <div class="empty">${escapeHtml(t("diag_no_devices", "No board has published receive metadata yet. This page needs firmware that publishes the rx topic."))}</div>
          ${boardYamlHint()}
        </section>`;
    }
    const counts = {ok: 0, warn: 0, alarm: 0, unknown: 0};
    devices.forEach(d => { counts[d.status] = (counts[d.status] || 0) + 1; });
    const summary = [
      counts.ok ? `<span class="pill ok" style="font-size:11px;">${counts.ok} ${escapeHtml(t("diag_status_ok", "OK"))}</span>` : "",
      counts.warn ? `<span class="pill warn" style="font-size:11px;">${counts.warn} ${escapeHtml(t("diag_status_warn", "needs attention"))}</span>` : "",
      counts.alarm ? `<span class="pill warn" style="font-size:11px;">${counts.alarm} ${escapeHtml(t("diag_status_alarm", "alarm"))}</span>` : "",
      counts.unknown ? `<span class="pill" style="font-size:11px;">${counts.unknown} ${escapeHtml(t("diag_status_unknown", "not enough data"))}</span>` : "",
    ].join(" ");

    const rows = devices.map(d => `
      <tr>
        <td>${escapeHtml(d.name || "?")}</td>
        <td style="text-align:right;">${escapeHtml(String(d.frames || 0))}</td>
        <td style="text-align:right;">${escapeHtml(String(d.meters || 0))}</td>
        <td style="text-align:right;">${escapeHtml(String(d.missing || 0))}</td>
        <td style="text-align:right;">${escapeHtml(String(d.reboots_24h || 0))}</td>
        <td style="text-align:right;">${escapeHtml(diagAge(d.age_s))}</td>
        <td>${diagStatusPill(d.status)}</td>
      </tr>`).join("");

    // Folded by default: the status lights above answer "is it fine" at a
    // glance. It opens by itself when a board needs attention, unless it was
    // closed while those very boards were the problem.
    const problems = devices.filter((d) => d.status === "warn" || d.status === "alarm").map((d) => d.name).sort();
    const sig = "0|" + problems.join(",");
    let stored = null;
    try { stored = localStorage.getItem("esp:diag-open"); } catch (_) {}
    const open = stored === "1" || (problems.length > 0 && stored !== sig);
    return `${boardTiles(devices)}${lightsSection(devices)}
      <details class="section diag-fold" data-cfg-key="esp:diag-open" data-cfg-closed="${escapeHtml(sig)}"${open ? " open" : ""}>
        <summary class="section-head">
          <h2>${escapeHtml(t("diag_section", "Diagnostics"))}</h2>
          <span>${summary}</span>
        </summary>
        <table>
          <thead>
            <tr>
              <th>${escapeHtml(t("diag_board", "Board"))}</th>
              <th style="text-align:right;">${escapeHtml(t("diag_frames", "Frames"))}</th>
              <th style="text-align:right;">${escapeHtml(t("diag_meters", "Meters"))}</th>
              <th style="text-align:right;">${escapeHtml(t("diag_missing", "Missing events"))}</th>
              <th style="text-align:right;">${escapeHtml(t("diag_reboots", "Restarts (24 h)"))}</th>
              <th style="text-align:right;">${escapeHtml(t("diag_last_frame", "Last frame"))}</th>
              <th>${escapeHtml(t("diag_state", "State"))}</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
        <div style="font-size:11px;color:var(--text-note);margin-top:8px;">
          ${escapeHtml(t("diag_gap_caveat", "A gap in the sequence means an event was lost between the ESP and this add-on. It does not identify the radio, MQTT, the network or the subscriber as the cause."))}
        </div>
        <div class="section-head" style="margin-top:18px;"><h2>${escapeHtml(t("diag_per_board", "Per board"))}</h2></div>
        ${devices.map(diagDeviceCard).join("")}
      </details>
    `;
  }

  function espLogsPage() {
    const data = state.data || {};
    const esp = data.esp || {};
    const suggestion = esp.suggestion || {};
    const events = asArray(esp.events);

    // Use the backend's single source of truth for ESP activity. It is based
    // on wmbus/+/telegram freshness; diag/summary and other diag events remain
    // log-only context and do not keep a device active.
    const devices = asArray(esp.devices);
    const activeDevices = new Set(
      devices
        .filter(d => d && d.active && d.name)
        .map(d => d.name)
    );
    const visibleEvents = filterEspEventsByActiveDevices(events, activeDevices);

    // Badge — one pill per active device. When the list is empty we don't
    // render any badge.
    const activeDeviceBadges = devices
      .filter(d => d && d.active && d.name)
      .map(d => `<span class="pill ${d.health === "warn" ? "warn" : "ok"}" style="font-size:11px;margin-left:6px;">📡 ${escapeHtml(t("active_filter", "Active"))}: ${escapeHtml(d.name)}</span>`)
      .join("");

    // Help notice — shown only when NO active ESP has diag enabled. When
    // at least one ESP is publishing diag events the notice becomes
    // counter-productive (it says "diagnostics required" while events
    // are clearly arriving). The flag is computed in webui.py's
    // _esp_payload() based on per-device has_diag + active state.
    const anyDiagActive = !!(esp.any_diag_active);
    const helpNotice = anyDiagActive ? "" : `
      <div class="notice" style="font-size:11px;color:var(--text-soft);padding:10px 14px;background:var(--surface-inset);border:1px dashed var(--border-dashed);border-radius:6px;margin-bottom:14px;display:flex;gap:10px;align-items:flex-start;">
        <span style="font-size:16px;flex-shrink:0;">📝</span>
        <div>
          <strong style="color:var(--text-label);display:block;margin-bottom:3px;">${escapeHtml(t("esp_diag_required_title", "ESP diagnostics required"))}</strong>
          <div>${escapeHtml(t("esp_diag_required_text", "These events only appear when diagnostic publishing is enabled in your ESP firmware (ESPHome config). If the table is empty even though telegrams arrive, check the ESP's YAML for the diag/* topics."))}</div>
          <div style="margin-top:4px;color:var(--text-note);">${escapeHtml(t("esp_diag_retained_hint", "ESP activity is detected from wmbus/+/telegram, with wmbus/+/diag/summary as an optional heartbeat. Other retained diag events are log-only."))}</div>
        </div>
      </div>`;

    // The diagnostic events are folded under the real log; the open state
    // lives in `state`, as a <details> would close on every live re-render.
    const diagOpen = Boolean(state.espDiagOpen);
    return `
      ${espLiveLogSection()}
      <section class="section">
        <div class="section-head" data-action="esp-diag-toggle" style="cursor:pointer;">
          <h2>${diagOpen ? "▾" : "▸"} ${escapeHtml(t("webui_esp_events", "ESP events"))}</h2>
          <span>${visibleEvents.length} ${escapeHtml(t("webui_rows", "rows"))}${activeDeviceBadges}${logExportLink("esp-events")}</span>
        </div>
        ${diagOpen ? `
          ${helpNotice}
          ${espEventsTable(events, activeDevices)}
          <div class="section-head" style="margin-top:14px;"><h2>${escapeHtml(t("webui_suggestion", "Suggestion"))}</h2></div>
          ${Object.keys(suggestion).length ? objectKv(suggestion) : `<div class="empty">${escapeHtml(t("webui_no_suggestion", "No tuning suggestion."))}</div>`}
        ` : ""}
      </section>
    `;
  }

  // Download of one log with meter numbers and other identifiers masked
  // (webui.py log_export_text). Its own data-action keeps a click from also
  // toggling a clickable section head; the browser follows the link.
  function logExportLink(source) {
    return `<a class="btn sm" data-action="log-export" href="api/log-export?source=${encodeURIComponent(source)}" download
      title="${escapeHtml(t("log_export_hint", "Downloads this log with meter numbers replaced by 99000001, 99000002, … and keys, serial numbers, IP/MAC addresses and network names masked. Read it before you share it."))}"
      style="margin-left:10px;">${escapeHtml(t("log_export_btn", "Export (anonymised)"))}</a>`;
  }

  // The boards' own ESPHome log (what `esphome logs` shows), from the
  // <node>/debug topic ESPHome's mqtt: component publishes. Newest first,
  // filterable by node and to warnings/errors.
  function espLiveLogSection() {
    const log = state.liveLog.esp;
    const all = asArray(log.rows);
    const nodes = [...new Set(all.map((row) => row.node))].sort();
    if (state.liveLogNode !== "all" && !nodes.includes(state.liveLogNode)) state.liveLogNode = "all";
    const rows = all
      .filter((row) => state.liveLogNode === "all" || row.node === state.liveLogNode)
      .filter((row) => state.liveLogLevel !== "warn" || row.level === "W" || row.level === "E")
      .reverse();
    const chip = (action, key, value, label) =>
      `<span class="filter${value === key ? " active" : ""}" data-action="${action}" data-value="${escapeHtml(key)}" style="cursor:pointer;">${escapeHtml(label)}</span>`;
    const notice = liveLogNotice(log, t("live_log_esp_empty", "No ESPHome log yet. The boards publish it on <node name>/debug when the mqtt: component keeps its default log_topic; a board that set log_topic: null sends none."));
    const levelName = {E: "error", W: "warn", I: "info", D: "debug", V: "verbose", C: "config"};
    return `
      <section class="section">
        <div class="section-head"><h2>${escapeHtml(t("live_log_esp_title", "ESPHome log"))}</h2><span>${rows.length} ${escapeHtml(t("webui_rows", "rows"))}${logExportLink("esp")}</span></div>
        ${nodes.length ? `<div class="filters">
          ${chip("live-log-node", "all", state.liveLogNode, t("filter_all", "All"))}
          ${nodes.map((node) => chip("live-log-node", node, state.liveLogNode, node)).join("")}
          <span style="flex:1"></span>
          ${chip("live-log-level", "warn", state.liveLogLevel, t("live_log_warn_only", "Warnings and errors only"))}
        </div>` : ""}
        ${notice || `<div class="live-log">${rows.map((row) => `
          <div class="live-log-row lvl-${escapeHtml(row.level || "I")}">
            <span class="live-log-time">${escapeHtml(fmtClock(new Date(row.epoch * 1000).toISOString()))}</span>
            <span class="live-log-node">${escapeHtml(row.node)}</span>
            <span class="live-log-level">${escapeHtml(levelName[row.level] || row.level || "")}</span>
            <span class="live-log-msg"><span class="live-log-tag">[${escapeHtml(row.tag)}]</span> ${escapeHtml(row.message)}</span>
          </div>`).join("")}</div>`}
      </section>
    `;
  }

  function objectKv(obj) {
    const entries = Object.entries(obj || {}).slice(0, 24);
    if (!entries.length) return `<div class="empty">No data.</div>`;
    return `
      <div class="kv">
        ${entries.map(([key, value]) => `<div>${escapeHtml(key)}</div><div>${escapeHtml(typeof value === "object" ? JSON.stringify(value) : value)}</div>`).join("")}
      </div>
    `;
  }

  // Port of old webui event_level_for_ui(): convert raw event level+message into
  // a UI-friendly (cssClass, label, displayMessage). "Detected unconfigured meter"
  // warnings are re-classified as "candidate" events and the message is rewritten
  // so users see them as informational candidate hits rather than warnings.
  function eventLevelForUi(level, message) {
    const lvl = String(level || "").toLowerCase();
    const msg = String(message || "");
    if (lvl === "warn" && msg.indexOf("Detected unconfigured meter") !== -1) {
      const label   = t("candidate_detected_label", "Candidate detected");
      const display = msg.replace("Detected unconfigured meter", label);
      return {cssClass: "candidate", label: label, message: display};
    }
    return {cssClass: lvl, label: lvl || "info", message: msg};
  }

  function eventsList(rows) {
    if (!rows.length) return `<div class="empty">${escapeHtml(t("webui_no_events", "No events yet."))}</div>`;
    return `
      <div class="event-list">
        ${rows
          .map((row) => {
            const ui = eventLevelForUi(row.level, row.message);
            return `
              <div class="event-row">
                <div>${fmtTime(row.time)}</div>
                <div class="event-level ${escapeHtml(ui.cssClass)}">${escapeHtml(ui.label)}</div>
                <div>${escapeHtml(ui.message)}</div>
              </div>
            `;
          })
          .join("")}
      </div>
    `;
  }

  // Editable add-on options, generated from config_options (parsed server-side
  // from config.yaml schema) so the form never drifts from HA's own. Values
  // live in state.configEdits (not the DOM) so live SSE re-renders never lose
  // typing — same "state, not DOM" rule the modals use. Secrets are write-only.
  function renderConfigForm() {
    const opts = ((state.data || {}).config_options) || [];
    if (!opts.length) return "";
    const edits = state.configEdits || {};
    const inStyle = "font-family:monospace;width:180px;max-width:46vw;";
    const field = (s) => {
      const k = s.key;
      const cur = (k in edits) ? edits[k] : s.value;
      const desc = t("cfg_desc_" + k, "");
      let input;
      if (s.type === "bool") {
        const on = (cur === true || String(cur) === "true");
        input = `<input type="checkbox" ${on ? "checked" : ""} onchange="window.__cfgSet('${k}', this.checked)">`;
      } else if (s.type === "enum") {
        input = `<select onchange="window.__cfgSet('${k}', this.value)" style="${inStyle}">${(s.choices || []).map(c => `<option value="${escapeHtml(c)}" ${String(cur) === c ? "selected" : ""}>${escapeHtml(c)}</option>`).join("")}</select>`;
      } else if (s.type === "int" || s.type === "float") {
        input = `<input type="number" step="${s.type === "float" ? "any" : "1"}" value="${escapeHtml(String(cur == null ? "" : cur))}" oninput="window.__cfgSet('${k}', this.value)" style="${inStyle}">`;
      } else if (s.secret) {
        const ph = s.secret_set ? t("cfg_secret_set", "•••• set — leave blank to keep") : t("cfg_secret_empty", "(not set)");
        input = `<input type="password" autocomplete="new-password" value="${escapeHtml(String((k in edits) ? edits[k] : ""))}" placeholder="${escapeHtml(ph)}" oninput="window.__cfgSet('${k}', this.value)" style="${inStyle}">`;
      } else {
        input = `<input type="text" value="${escapeHtml(String(cur == null ? "" : cur))}" oninput="window.__cfgSet('${k}', this.value)" style="${inStyle}">`;
      }
      return `<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:7px 0;border-bottom:1px solid var(--border-row);">
          <div style="display:flex;flex-direction:column;gap:2px;min-width:0;">
            <code style="font-size:12px;color:var(--text-heading-soft);">${escapeHtml(k)}</code>
            ${desc ? `<span style="font-size:11px;color:var(--text-soft);">${escapeHtml(desc)}</span>` : ""}
          </div>
          <div style="flex:0 0 auto;text-align:right;">${input}</div>
        </div>`;
    };
    // The wired M-Bus options are fenced off in their own bordered block. They
    // belong to a separate engine that most installations never turn on, and
    // mixing them into the main list invited the wrong reading — that this is
    // where you configure a radio dongle. The note says what it is not.
    const mbusOpts = opts.filter((s) => s.key.startsWith("mbus_"));
    // RX history and its export: for investigating reception, off by default.
    const rxKeys = ["esp_rx_api_enabled", "esp_rx_history_hours", "esp_diag_history_enabled"];
    const rxOpts = opts.filter((s) => rxKeys.includes(s.key));
    // "Save to ESPHome" is the one option that lets the add-on write outside its
    // own folder: a block in its own colour, linked from the Boards and the
    // Board YAML tabs.
    const eyKeys = ["esp_yaml_save_enabled"];
    const eyOpts = opts.filter((s) => eyKeys.includes(s.key));
    const mainOpts = opts.filter((s) => !s.key.startsWith("mbus_") && !rxKeys.includes(s.key) && !eyKeys.includes(s.key));
    const eyBlock = eyOpts.length
      ? `<div id="cfg-esp-yaml-save" class="notice warn" style="margin-top:18px;">
           <h3 style="margin:0 0 4px;font-size:14px;">💾 ${escapeHtml(t("cfg_eysave_section", "Save board YAML to ESPHome"))}</h3>
           <p style="font-size:11px;margin:0 0 10px;">${escapeHtml(t("cfg_eysave_section_note", "Adds a Save to ESPHome button to the Board YAML tab. The add-on then creates a new file in the esphome folder of Home Assistant. It never changes or deletes a file that is already there. Off by default, works as soon as you save the options."))}</p>
           ${eyOpts.map(field).join("")}
           ${eySaveProblem() ? `<p style="font-size:11px;margin:10px 0 0;">⚠️ ${escapeHtml(eySaveProblem())}</p>` : ""}
         </div>`
      : "";
    const rxReason = ((state.data || {}).rx_history || {}).reason || "";
    const rxBlock = rxOpts.length
      ? `<div style="margin-top:18px;border:1px solid var(--border-card);border-radius:8px;padding:12px 14px;background:var(--surface-card-esp);">
           <h3 style="margin:0 0 4px;font-size:14px;color:var(--text-heading-soft);">📡 ${escapeHtml(t("cfg_rxhist_section", "RX history and export"))}</h3>
           <p style="font-size:11px;color:var(--text-soft);margin:0 0 10px;">${escapeHtml(t("cfg_rxhist_section_note", "For investigating reception. Off by default; decoding does not depend on it."))}</p>
           ${rxReason ? `<p style="font-size:11px;color:var(--status-warn-strong);margin:0 0 10px;">⚠️ ${escapeHtml(t("cfg_rxhist_refused_" + rxReason, "A longer history is refused on this machine."))}</p>` : ""}
           ${rxOpts.map(field).join("")}
         </div>`
      : "";
    const mbusBlock = mbusOpts.length
      ? `<div style="margin-top:18px;border:1px solid var(--border-card);border-radius:8px;padding:12px 14px;background:var(--surface-card-esp);">
           <h3 style="margin:0 0 4px;font-size:14px;color:var(--text-heading-soft);">🔌 ${escapeHtml(t("cfg_mbus_section", "M-Bus (wired) — separate engine"))}</h3>
           <p style="font-size:11px;color:var(--text-soft);margin:0 0 10px;">${escapeHtml(t("cfg_mbus_section_note", "Wired M-Bus only — not for radio dongles."))}</p>
           ${mbusOpts.map(field).join("")}
         </div>`
      : "";

    return `
      <section class="section">
        <div class="section-head"><h2>⚙️ ${escapeHtml(t("cfg_title", "Configuration"))}</h2></div>
        <p style="font-size:12px;color:var(--text-soft);margin:0 0 10px;">${escapeHtml(t("cfg_intro", "Edit the add-on options here — the same options as the Home Assistant Configuration tab, with an explanation of each. Core options take effect after an add-on restart."))}</p>
        ${mainOpts.map(field).join("")}
        ${eyBlock}
        ${rxBlock}
        ${mbusBlock}
        <div style="margin-top:12px;display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
          <button class="btn primary" data-action="save-config">${escapeHtml(t("cfg_save", "Save options"))}</button>
          <span style="font-size:11px;color:var(--status-warn-strong);">⚠️ ${escapeHtml(t("cfg_restart_note", "After saving, restart the add-on (top bar) to apply core options."))}</span>
        </div>
      </section>`;
  }

  function settingsPage() {
    const data = state.data || {};
    const model = data.model || {};
    const cfg = model.cfg || {};
    const mqtt = model.mqtt || {};
    const meta = data.meta || {};
    const themeMode = loadThemeMode();
    const themeLabels = {
      dark: t("theme_dark", "Dark"),
      light: t("theme_light", "Light"),
      auto: t("theme_auto", "Auto (system)"),
      contrast: t("theme_contrast", "High contrast"),
    };
    return `
      <section class="section">
        <div class="section-head"><h2>${escapeHtml(t("theme_title", "Appearance"))}</h2></div>
        <div class="field" style="max-width:320px;">
          <label for="theme-select">${escapeHtml(t("theme_label", "Skin"))}</label>
          <select id="theme-select" onchange="window.__setTheme(this.value)">${THEME_MODES.map(m => `<option value="${m}"${m === themeMode ? " selected" : ""}>${escapeHtml(themeLabels[m])}</option>`).join("")}</select>
        </div>
        <p class="hint" style="margin-top:8px;">${escapeHtml(t("theme_hint", "Applies at once and is remembered in this browser. Auto follows the light or dark setting of your system."))}</p>
      </section>
      <section class="section grid two">
        <div>
          <div class="section-head"><h2>${escapeHtml(t("webui_runtime", "Runtime"))}</h2></div>
          <div class="kv">
            <div>Mode</div><div>${escapeHtml(meta.runtime || "-")}</div>
            <div>${escapeHtml(t("webui_base_path", "Base path"))}</div><div class="mono">${escapeHtml(meta.base || "-")}</div>
            <div>${escapeHtml(t("webui_raw_topic", "Raw topic"))}</div><div class="mono">${escapeHtml(cfg.raw_topic || "-")}</div>
            <div>State prefix</div><div class="mono">${escapeHtml(cfg.state_prefix || "-")}</div>
            <div>Discovery prefix</div><div class="mono">${escapeHtml(cfg.discovery_prefix || "-")}</div>
            <div>${escapeHtml(t("webui_search_mode", "Search mode"))}</div><div>${escapeHtml(String(cfg.search_mode ?? false))}</div>
          </div>
        </div>
        <div>
          <div class="section-head"><h2>MQTT</h2></div>
          <div class="kv">
            <div>Connected</div><div>${escapeHtml(String(!!model.mqtt_ok))}</div>
            <div>Host</div><div class="mono">${escapeHtml(mqtt.host || "-")}</div>
            <div>Port</div><div class="mono">${escapeHtml(mqtt.port || "-")}</div>
            <div>Mode</div><div>${escapeHtml(cfg.mqtt_mode || "-")}</div>
          </div>
        </div>
      </section>
      <section class="section">
        <div class="section-head"><h2>🩺 ${escapeHtml(t("doctor_title", "Discovery Doctor"))}</h2></div>
        <p style="font-size:12px;color:var(--text-soft);margin:0 0 10px;">${escapeHtml(t("doctor_intro", "Telegrams reach the broker but entities do not appear in Home Assistant? Run the checklist — it verifies the broker connection, the discovery prefix, and whether retained discovery configs actually exist on the broker."))}</p>
        <button class="btn primary" data-action="run-discovery-doctor">${escapeHtml(t("doctor_run_btn", "Run checks"))}</button>
      </section>
      <section class="section">
        <div class="section-head"><h2>⚠️ ${escapeHtml(t("reset_title", "Reset add-on"))}</h2></div>
        <p style="font-size:12px;color:var(--text-soft);margin:0 0 10px;">${escapeHtml(t("reset_intro", "Removes ALL configured meters, clears their Home Assistant entities (retained discovery), and wipes runtime state (candidates, ignored list, statistics). The add-on returns to its post-install state. This cannot be undone."))}</p>
        <button class="btn danger" data-action="factory-reset">${escapeHtml(t("reset_btn", "Remove all meters & reset"))}</button>
      </section>
      ${renderConfigForm()}
      <section class="section">
        <div class="section-head"><h2>${escapeHtml(t("webui_options_snapshot", "Options snapshot"))}</h2></div>
        <div class="code">${escapeHtml(JSON.stringify(maskSecrets(data.options || {}), null, 2))}</div>
      </section>
    `;
  }

  // Never render the MQTT password in plaintext in the snapshot.
  function maskSecrets(obj) {
    const o = Object.assign({}, obj);
    if (o.external_mqtt_password) o.external_mqtt_password = "••••••";
    return o;
  }

  // Discovery Doctor modal — renders the checklist from state.doctorModal:
  // {loading} | {error} | {data: <api response>}. Read-only (no inputs), so
  // live re-renders cannot lose anything.
  function renderDoctorModal() {
    const dm = state.doctorModal || {};
    const d = dm.data || {};
    const probe = d.probe || null;
    const row = (ok, label, hint, warn = false) => `
      <div style="display:flex;gap:10px;align-items:flex-start;padding:7px 0;border-bottom:1px solid var(--border-row);">
        <span style="font-size:15px;line-height:1;">${ok ? "✅" : (warn ? "⚠️" : "❌")}</span>
        <div>
          <div style="font-size:13px;">${escapeHtml(label)}</div>
          ${!ok && hint ? `<div style="font-size:11px;color:var(--text-soft);margin-top:2px;">${escapeHtml(hint)}</div>` : ""}
        </div>
      </div>`;
    let body;
    if (dm.loading) {
      body = `<p style="color:var(--text-soft);">${escapeHtml(t("doctor_running", "Probing the broker… (up to ~25 s — the bridge subscribes to the discovery topics)"))}</p>`;
    } else if (dm.error) {
      body = `<p style="color:var(--status-warn-strong);">${escapeHtml(dm.error)}</p>`;
    } else {
      const haBirth = String((probe || {}).ha_status_topic || "");
      const meters = (probe || {}).meters || [];
      const checks = [
        row(!!d.mqtt_connected,
          `${t("doctor_check_mqtt", "MQTT broker connection")} (${d.mqtt_host || "?"})`,
          t("doctor_hint_mqtt", "The bridge is not connected — check the broker address and credentials in the add-on configuration.")),
        row(!!d.discovery_enabled,
          t("doctor_check_enabled", "MQTT Discovery enabled"),
          t("doctor_hint_enabled", "discovery_enabled is off — Home Assistant will not create any entities.")),
        row(!!d.discovery_retain,
          t("doctor_check_retain", "Discovery configs published as retained"),
          t("doctor_hint_retain", "Without discovery_retain Home Assistant loses the entities after every restart."),
          true),
        probe
          // Three independent signals, strongest first: the opt-in canary
          // verification ("verified" = HA Core API confirmed the entity
          // exists), a retained birth captured by the probe, or a live birth
          // seen by the bridge's continuous healthcheck subscriber. HA's
          // birth is often NOT retained and is published only when the HA
          // MQTT integration (re)starts — on a healthy system where the
          // add-on restarted last, all MQTT-side signals can legitimately be
          // absent, hence the actionable ⚠ wording instead of a false ❌.
          ? row(d.ha_verification === "verified" || haBirth === "online" || d.ha_presence === "online",
              `${t("doctor_check_prefix", "HA listens on this discovery prefix")} (${d.discovery_prefix})`,
              (haBirth === "offline" || d.ha_presence === "offline" || d.ha_verification === "not_created")
                ? t("doctor_hint_prefix_offline", "A retained HA birth message exists on this prefix, but reports offline — Home Assistant may be down or disconnected from this broker.")
                : t("doctor_hint_prefix", "Cannot confirm from MQTT alone: HA's birth message is often not retained and is sent only when the HA MQTT integration starts. If your entities appear in HA, everything works. To get a definitive ✓: reload the MQTT integration in HA (publishes a fresh birth) and re-run, or enable verify_ha_entities."),
              haBirth === "" && d.ha_presence !== "offline" && d.ha_verification !== "not_created")
          : row(false,
              t("doctor_check_probe", "Live broker probe"),
              t("doctor_hint_probe", "The bridge did not answer in time — is the pipeline running?")),
        ...(probe ? meters.map(m => row(Number(m.retained_configs) > 0,
          `${t("doctor_check_meter", "Retained discovery configs for")} ${m.id} (${m.retained_configs})`,
          t("doctor_hint_meter", "No retained config on the broker for this meter — it publishes after the first decoded telegram; use the re-discovery button below after checking the meter decodes."))) : []),
      ].join("");
      const samples = probe ? meters.filter(m => m.sample).map(m => `
        <details style="margin-top:6px;">
          <summary style="cursor:pointer;font-size:11px;color:var(--text-soft);">${escapeHtml(t("doctor_sample", "Discovery payload sample"))} — ${escapeHtml(m.id)}</summary>
          <pre class="mono" style="max-height:30vh;overflow:auto;white-space:pre-wrap;word-break:break-all;background:var(--surface-deep);border:1px solid var(--border-deep);border-radius:6px;padding:8px;font-size:10px;">${escapeHtml(m.sample)}</pre>
        </details>`).join("") : "";
      body = `${checks}${samples}
        <p style="font-size:11px;color:var(--muted);margin:10px 0 0;">${escapeHtml(t("doctor_rediscover_hint", "Force re-discovery clears the discovery cache (pipeline soft reload); configs republish as each meter's next telegram arrives."))}</p>`;
    }
    return `
      <div class="modal-backdrop">
        <div class="modal" role="dialog" aria-modal="true" aria-labelledby="doctor-title">
          <div class="modal-head">
            <h2 id="doctor-title">🩺 ${escapeHtml(t("doctor_title", "Discovery Doctor"))}</h2>
          </div>
          <div class="modal-body">${body}</div>
          <div class="modal-actions">
            <button class="btn" type="button" data-action="close-doctor-modal">${escapeHtml(t("webui_cancel", "Cancel"))}</button>
            ${(!dm.loading && !dm.error) ? `<button class="btn primary" type="button" data-action="doctor-force-discovery">${escapeHtml(t("doctor_force_btn", "Force re-discovery"))}</button>` : ""}
          </div>
        </div>
      </div>`;
  }

  function aboutPage() {
    const data = state.data || {};
    const meta = data.meta || {};
    return `
      <section class="section grid two">
        <div class="card metric">
          <span class="label">Version</span>
          <span class="value">${escapeHtml(meta.version || "dev")}</span>
          <span class="sub">${escapeHtml(meta.runtime || "-")}</span>
        </div>
        <div class="card metric">
          <span class="label">${escapeHtml(t("webui_data_path", "Data path"))}</span>
          <span class="value" style="font-size:18px">${escapeHtml(meta.base || "-")}</span>
          <span class="sub">Runtime files used by the dashboard</span>
        </div>
      </section>
      <section class="section">
        <div class="section-head"><h2>${escapeHtml(t("webui_pipeline", "Pipelines"))}</h2></div>
        <h3>${escapeHtml(t("about_pipeline_radio", "Wireless wM-Bus"))}</h3>
        <div class="code">${escapeHtml(t("about_pipeline_radio_flow", "wM-Bus meter → ESP32 / gateway → MQTT raw HEX → wmbusmeters stdin:hex → MQTT decoded JSON + Home Assistant Discovery"))}</div>
        <h3 style="margin-top:16px;">${escapeHtml(t("about_pipeline_wired", "Wired M-Bus"))}</h3>
        <div class="code">${escapeHtml(t("about_pipeline_wired_flow", "M-Bus meter → master converter / serial port → separate polling wmbusmeters instance → MQTT decoded JSON + Home Assistant Discovery"))}</div>
      </section>
      <section class="section">
        <div class="section-head"><h2>${escapeHtml(t("about_ai_title", "AI-assisted development"))}</h2></div>
        <p>${escapeHtml(t("about_ai_p1", "This project uses AI-assisted development and review. Some code, documentation, analysis, comparisons, and refactoring were created or refined with help from AI tools, including OpenAI ChatGPT and Anthropic Claude."))}</p>
        <p>${escapeHtml(t("about_ai_p2", "Final responsibility for the repository content, testing, licensing, maintenance, and release decisions remains with the repository maintainer. AI assistance was used as a development and review aid, not as an independent copyright holder."))}</p>
      </section>
    `;
  }

  // Drivers wmbusmeters marks as replaced ("replaced_by" in drivers.json):
  // the last group of a picker, each with the name of its successor. They stay
  // selectable, because existing configurations use them.
  function oldDriversOptgroup(selected) {
    const old = {};
    (state.drivers || []).forEach(d => { if (d.driver && d.replaced_by) old[d.driver] = d.replaced_by; });
    const names = Object.keys(old).sort();
    if (!names.length) return "";
    const sel = String(selected || "").toLowerCase();
    return `<optgroup label="${escapeHtml(t("old_drivers_group", "Old drivers"))}">${names.map(n =>
      `<option value="${escapeHtml(n)}"${n.toLowerCase() === sel ? " selected" : ""}>${escapeHtml(`${n} → ${old[n]}`)}</option>`).join("")}</optgroup>`;
  }

  // Driver picker shared by the add-meter and change-driver modals.
  // A real <select> (mouse-browsable, grouped by meter type, built from
  // assets/drivers.json = the wmbusmeters copy shipped in THIS image) plus a
  // "custom" option revealing a text input restricted to [A-Za-z0-9_]. The
  // final value always lands in a hidden input (name/id = hiddenId) so form
  // submission and save handlers read one place. A prefill of "unknown"
  // maps to "auto" — an undetected candidate must not block manual choice.
  //
  // Every change is ALSO written into state (state.modal.driver /
  // state.editModal.driver) via window.__driverPickerSet: live SSE renders
  // rebuild the modal and morphdom preserves only the FOCUSED form control,
  // so an unfocused select/hidden input silently reset to the prefill and
  // the save then persisted "auto" instead of the user's pick (confirmed in
  // the wild: options.json kept type=auto after choosing istawater). With
  // the choice in state, every rebuild renders the user's current pick.
  function driverPickerHtml(prefill, hiddenId, hiddenName) {
    // Accepted external drivers join the catalog in a group of their own, and
    // so do the vendor formats the add-on decodes itself (vendor_formats.py).
    const extGroup = t("xdrv_picker_group", "External (uploaded)");
    const vendGroup = t("vendor_picker_group", "Decoded by the add-on");
    const drivers = (state.drivers || []).concat(
      asArray(state.data?.external_drivers).map(n => ({driver: n, type: extGroup})),
      asArray(state.data?.vendor_formats).map(v => ({driver: v && v.driver, type: vendGroup})));
    const known = new Set(drivers.map(d => d.driver));
    // prefill === "" means "custom mode, empty text" (mid-typing across a
    // re-render); other empty-ish/unknown prefills fall back to "auto".
    const customEmpty = prefill === "";
    let pre = String(prefill || "auto").trim();
    if (pre === "unknown") pre = "auto";
    const isCustom = customEmpty || (pre !== "auto" && !known.has(pre));
    const customVal = customEmpty ? "" : (isCustom ? pre : "");
    const hiddenVal = isCustom ? customVal : pre;
    const groups = {};
    drivers.forEach(d => {
      const n = d.driver || "";
      if (!n || n === "auto" || n === "unknown" || d.replaced_by) return;
      const g = d.type || "Other";
      (groups[g] = groups[g] || []).push(n);
    });
    const optgroups = Object.keys(groups).sort().map(g =>
      `<optgroup label="${escapeHtml(g)}">${groups[g].sort().map(n =>
        `<option value="${escapeHtml(n)}"${(!isCustom && n === pre) ? " selected" : ""}>${escapeHtml(n)}</option>`).join("")}</optgroup>`).join("");
    const selId = `${hiddenId}-select`;
    const customId = `${hiddenId}-custom`;
    const wrapId = `${hiddenId}-custom-wrap`;
    const selectJs = `(function(s){var w=document.getElementById('${wrapId}');var c=document.getElementById('${customId}');if(s.value==='__custom__'){w.style.display='';window.__driverPickerSet('${hiddenId}',((c&&c.value)||'').trim());if(c)c.focus();}else{w.style.display='none';window.__driverPickerSet('${hiddenId}',s.value);}})(this)`;
    const customJs = `(function(i){var v=i.value.replace(/[^A-Za-z0-9_]/g,'');i.value=v;window.__driverPickerSet('${hiddenId}',v);})(this)`;
    return `
      <select id="${selId}" onchange="${selectJs}">
        <option value="auto"${(!isCustom && pre === "auto") ? " selected" : ""}>auto</option>
        ${optgroups}
        ${oldDriversOptgroup(isCustom ? "" : pre)}
        <option value="__custom__"${isCustom ? " selected" : ""}>${escapeHtml(t("driver_custom_option", "Other (type manually)…"))}</option>
      </select>
      <div id="${wrapId}" style="${isCustom ? "" : "display:none;"}margin-top:6px;">
        <input id="${customId}" value="${escapeHtml(customVal)}" oninput="${customJs}" placeholder="${escapeHtml(t("driver_custom_placeholder", "driver name (letters, digits, _)"))}">
      </div>
      <input type="hidden" id="${hiddenId}"${hiddenName ? ` name="${hiddenName}"` : ""} value="${escapeHtml(hiddenVal)}">
      ${state.drivers === null ? `<div style="font-size:10px;color:var(--muted);margin-top:4px;">${escapeHtml(t("webui_loading", "Loading…"))}</div>` : ""}`;
  }

  // State-side sink for driverPickerHtml (see comment there) and the
  // change-driver modal's key field. Updates state WITHOUT re-rendering, so
  // typing keeps focus; the next live render rebuilds from the stored value.
  function clearEditCompareDom() {
    const el = document.getElementById("edit-driver-compare-result");
    if (el) el.innerHTML = "";
  }

  window.__driverPickerSet = function (hiddenId, value) {
    const v = String(value == null ? "" : value);
    if (hiddenId === "meter-driver" && state.modal) {
      state.modal.driver = v;
      state.modal.compare = null;
      clearEditCompareDom();
    }
    if (hiddenId === "edit-meter-driver" && state.editModal) {
      state.editModal.driver = v;
      state.editModal.compare = null;
      clearEditCompareDom();
    }
    const h = document.getElementById(hiddenId);
    if (h) h.value = v;
  };
  // Settings config-form sink: store edits in state (not the DOM) so live SSE
  // re-renders never lose typing. No render() per keystroke (would drop focus).
  window.__cfgSet = function (key, value) {
    if (!state.configEdits) state.configEdits = {};
    state.configEdits[key] = value;
    // Only the top-bar button follows at once (no full render: focus).
    const b = document.getElementById("top-restart");
    if (b) b.outerHTML = topRestartButton();
  };

  // Unsaved settings: an edit that differs from the saved value (a secret
  // counts once something is typed).
  function configDirty() {
    const edits = state.configEdits || {};
    for (const s of ((state.data || {}).config_options) || []) {
      if (!(s.key in edits)) continue;
      if (s.secret ? String(edits[s.key]) !== "" : String(edits[s.key]) !== String(s.value)) return true;
    }
    return false;
  }

  // On SETTINGS with unsaved changes the top-bar button saves and restarts,
  // so a change is applied without scrolling down to "Save options".
  function topRestartButton() {
    if (state.route === "settings" && configDirty()) {
      return `<button class="btn danger-outline" id="top-restart" data-action="save-restart">${escapeHtml(t("save_restart_addon", "SAVE + RESTART ADDON"))}</button>`;
    }
    return `<button class="btn danger-outline" id="top-restart" data-action="restart">${escapeHtml(t("webui_restart", "Restart"))}</button>`;
  }

  function configPayload() {
    const edits = state.configEdits || {};
    const payload = {};
    for (const s of ((state.data || {}).config_options) || []) {
      const k = s.key;
      if (s.secret) {
        // Blank/untouched secret = keep current — only send a typed value.
        if (k in edits && String(edits[k]) !== "") payload[k] = edits[k];
      } else {
        payload[k] = (k in edits) ? edits[k] : s.value;
      }
    }
    return payload;
  }
  window.__editModalKeySet = function (value) {
    if (state.editModal) {
      state.editModal.key = String(value == null ? "" : value);
      state.editModal.compare = null;
      clearEditCompareDom();
    }
  };
  window.__modalKeySet = function (value) {
    if (state.modal) {
      state.modal.key = String(value == null ? "" : value);
      state.modal.compare = null;
      clearEditCompareDom();
    }
  };
  // exclude_fields lives in state for the same reason the AES key does: a live
  // SSE render rebuilds the modal DOM, and an input that only existed in the
  // DOM would lose what the user is typing.
  // --- exclude_fields helpers -------------------------------------------
  // The stored value is a whitespace/comma separated list of glob patterns.
  // The field table below distinguishes two ways a field can be excluded:
  // by its exact name (a checkbox can toggle that) and by a glob someone
  // typed (only editing the pattern can change that), so the table never
  // silently rewrites a pattern the user wrote by hand.
  function excludeTokens(text) {
    return String(text || "").replace(/,/g, " ").split(/\s+/).filter(Boolean);
  }

  function tokenIsGlob(token) {
    return /[*?]/.test(token);
  }

  function tokenMatches(token, name) {
    const lowerName = String(name || "").toLowerCase();
    const lowerToken = String(token || "").toLowerCase();
    if (!tokenIsGlob(lowerToken)) return lowerToken === lowerName;
    const rx = new RegExp("^" + lowerToken
      .replace(/[.+^${}()|[\]\\]/g, "\\$&")
      .replace(/\*/g, ".*")
      .replace(/\?/g, ".") + "$");
    return rx.test(lowerName);
  }

  // Returns "" (published), "name" (excluded by an exact entry) or "glob".
  function fieldExclusionKind(name, text) {
    let kind = "";
    for (const token of excludeTokens(text)) {
      if (!tokenMatches(token, name)) continue;
      if (tokenIsGlob(token)) kind = kind || "glob";
      else return "name";
    }
    return kind;
  }

  function toggleExcludedName(text, token) {
    const tokens = excludeTokens(text);
    const kept = tokens.filter(existing => existing.toLowerCase() !== String(token).toLowerCase());
    if (kept.length !== tokens.length) return kept.join(" ");
    return tokens.concat([token]).join(" ");
  }

  // wmbusmeters prints templated names for repeated fields, e.g.
  // total_volume_subunit{subunit_counter}_m3. That is not a literal field name
  // and the placeholder braces are not accepted by the backend validator, so a
  // checkbox on such a row contributes the equivalent glob instead.
  function fieldPattern(name) {
    return String(name || "").replace(/\{[^}]*\}/g, "*");
  }

  window.__modalExcludeSet = function (value) {
    if (state.modal) state.modal.excludeFields = String(value == null ? "" : value);
  };
  window.__editModalNameSet = function (value) {
    if (state.editModal) state.editModal.name = String(value == null ? "" : value);
  };

  window.__editModalExcludeSet = function (value) {
    if (state.editModal) state.editModal.excludeFields = String(value == null ? "" : value);
  };
  // Same live-state treatment for the formulas: an SSE-driven re-render mid-typing
  // must not throw the half-written formula away.
  window.__modalCalcSet = function (value) {
    if (state.modal) state.modal.calculatedFields = String(value == null ? "" : value);
    updateCalcSelfWarning("meter-calculated-warning", value);
  };
  window.__editModalCalcSet = function (value) {
    if (state.editModal) state.editModal.calculatedFields = String(value == null ? "" : value);
    updateCalcSelfWarning("edit-meter-calculated-warning", value);
  };
  window.__modalStaticSet = function (value) {
    if (state.modal) state.modal.staticFields = String(value == null ? "" : value);
  };
  window.__editModalStaticSet = function (value) {
    if (state.editModal) state.editModal.staticFields = String(value == null ? "" : value);
  };

  // Catalog of every field a driver can report, from wmbusmeters --listfields.
  // It is the driver's own list, so it also covers fields this meter has not
  // sent yet — unlike the entities, which only exist once a telegram carried
  // the field.
  function loadDriverFields(driver) {
    const key = String(driver || "").trim().toLowerCase();
    if (!key || key === "auto" || key === "other") return;
    if (state.driverFields[key] && !state.driverFields[key].error) return;
    state.driverFields[key] = {loading: true, fields: [], error: ""};
    render();
    fetch(`api/driver-fields?driver=${encodeURIComponent(key)}`, {cache: "no-store"})
      .then(r => r.json())
      .then(payload => {
        state.driverFields[key] = payload && payload.ok
          ? {loading: false, fields: payload.fields || [], error: ""}
          : {loading: false, fields: [], error: (payload && payload.message) || "error"};
        render();
      })
      .catch(error => {
        state.driverFields[key] = {loading: false, fields: [], error: String(error.message || error)};
        render();
      });
  }


  // Preset chips for the two free-text field options. The key before "=" is the
  // name the field gets in Home Assistant, so it cannot be guessed for the user
  // - but it can be offered. A click appends the template and puts the caret
  // after it, which leaves exactly the value to type.
  //
  // The calculated presets are whole formulas rather than bare names: the
  // arithmetic is unit-aware, so a starting point that already balances its
  // units teaches more than an empty "name=" would. Field names differ per
  // driver, and the driver field table below the input lists the real ones.
  const FIELD_PRESETS = {
    static: ["location=", "apartment=", "floor=", "riser="],
    calc: [
      "difftemp_c=flow_temperature_c - return_temperature_c",
      "net_m3=total_m3 - backflow_m3",
      "half_m3=total_m3 / 2 counter",
    ],
  };

  // Names whose formula reads the same name ("total_m3=total_m3 + 1 m3").
  // wmbusmeters 3.1.1 applies such a formula twice for most drivers, without a
  // word in its log (wmbusmeters issue 2237). Only the exact name does that:
  // total_m3 from target_m3, or total_l from total_m3, is computed once.
  function calcSelfNames(text) {
    return String(text || "").split(/[;\n]/)
      .map(entry => {
        const at = entry.indexOf("=");
        return at < 0 ? ["", ""] : [entry.slice(0, at).trim(), entry.slice(at + 1)];
      })
      .filter(([name, formula]) => name && formula.split(/[^A-Za-z0-9_]+/).includes(name))
      .map(([name]) => name);
  }

  function calcSelfWarningText(text) {
    return [...new Set(calcSelfNames(text))].map(name =>
      t("calculated_fields_self", "{name}: the formula uses its own name, so wmbusmeters may apply it twice and show a wrong value. Give the result a new name, e.g. corrected_{name}.")
        .split("{name}").join(name)).join(" ");
  }

  // The input is not re-rendered while typing, so the line under it is updated
  // in place; a render draws the same text from state.
  function updateCalcSelfWarning(id, text) {
    const box = document.getElementById(id);
    if (!box) return;
    box.textContent = calcSelfWarningText(text);
    box.hidden = !box.textContent;
  }

  function calcSelfWarningHtml(id, text) {
    const message = calcSelfWarningText(text);
    return `<div id="${id}" role="status" style="font-size:11px;color:var(--status-warn-strong);margin-top:4px;"${message ? "" : " hidden"}>${escapeHtml(message)}</div>`;
  }

  function presetRow(kind, scope) {
    const chips = (FIELD_PRESETS[kind] || []).map(text => `
      <button class="btn sm" type="button"
        data-action="append-field-preset" data-kind="${escapeHtml(kind)}"
        data-scope="${escapeHtml(scope)}" data-text="${escapeHtml(text)}"
        title="${escapeHtml(text)}">+ ${escapeHtml(text.split("=")[0])}</button>`).join("");
    return `<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:4px;align-items:center;">
      <span style="font-size:10px;color:var(--muted);">${escapeHtml(t("field_presets_hint", "Templates — click to insert:"))}</span>
      ${chips}
    </div>`;
  }

  function driverFieldsSection(driver, excludeText, scope) {
    const key = String(driver || "").trim().toLowerCase();
    if (!key || key === "auto" || key === "other") {
      return `<div style="font-size:11px;color:var(--text-driver-note);">${escapeHtml(t("driver_fields_pick_driver", "Choose a specific driver to list its fields."))}</div>`;
    }
    const entry = state.driverFields[key];
    if (!entry) {
      return `<button class="btn" type="button" data-action="load-driver-fields" data-driver="${escapeHtml(key)}">${escapeHtml(t("driver_fields_show", "Show driver fields"))}</button>`;
    }
    if (entry.loading) {
      return `<div style="font-size:11px;color:var(--text-driver-note);">${escapeHtml(t("driver_fields_loading", "Loading fields…"))}</div>`;
    }
    if (entry.error) {
      return `<div style="font-size:11px;color:var(--text-error-soft);">${escapeHtml(entry.error)}</div>
        <button class="btn" type="button" data-action="load-driver-fields" data-driver="${escapeHtml(key)}">${escapeHtml(t("retry", "Retry"))}</button>`;
    }
    const rows = entry.fields.map(field => {
      const pattern = fieldPattern(field.name);
      const templated = pattern !== field.name;
      // A field that can never become an entity here (see NON_ENTITY_FIELDS in
      // webui.py) keeps its row, but loses the checkbox and says why. Ticking
      // it did nothing, which read as a broken switch.
      const noEntity = String(field.no_entity || "");
      if (noEntity) {
        const why = noEntity === "identity"
          ? t("driver_fields_identity", "meter identity — already in the device name and in the entity attributes")
          : t("driver_fields_not_in_json", "the decoder does not send this field on the RAW path");
        return `
        <tr style="opacity:0.55;">
          <td style="padding:2px 6px;"><input type="checkbox" disabled></td>
          <td class="mono" style="padding:2px 6px;white-space:nowrap;">${escapeHtml(field.name)}</td>
          <td style="padding:2px 6px;color:var(--text-soft);">${escapeHtml(field.description || "")} <span style="color:var(--text-driver-note);">(${escapeHtml(why)})</span></td>
        </tr>`;
      }
      // A templated row has no literal name to match, so it counts as excluded
      // only when its own glob is present verbatim; a hand-written pattern
      // still greys out ordinary rows.
      const kind = templated
        ? (excludeTokens(excludeText).some(tk => tk.toLowerCase() === pattern.toLowerCase()) ? "name" : "")
        : fieldExclusionKind(field.name, excludeText);
      const published = kind === "";
      const byGlob = kind === "glob";
      return `
        <tr style="${byGlob ? "opacity:0.55;" : ""}">
          <td style="padding:2px 6px;">
            <input type="checkbox" ${published ? "checked" : ""} ${byGlob ? "disabled" : ""}
              data-action="toggle-driver-field" data-name="${escapeHtml(pattern)}" data-scope="${escapeHtml(scope)}">
          </td>
          <td class="mono" style="padding:2px 6px;white-space:nowrap;">${escapeHtml(field.name)}</td>
          <td style="padding:2px 6px;color:var(--text-soft);">${escapeHtml(field.description || "")}${byGlob ? ` <span style="color:var(--status-warn-strong);">${escapeHtml(t("driver_fields_by_pattern", "(excluded by a pattern)"))}</span>` : ""}</td>
        </tr>`;
    }).join("");
    return `
      <div style="max-height:260px;overflow:auto;border:1px solid var(--border-table);border-radius:6px;">
        <table style="width:100%;border-collapse:collapse;font-size:11px;">${rows}</table>
      </div>
      <div style="font-size:10px;color:var(--muted);margin-top:3px;">${escapeHtml(t("driver_fields_table_hint", "Unchecked fields get no entity. Rows dimmed by a pattern can only be changed in the field above."))}</div>`;
  }

  function renderEditDriverModal() {
    const em = state.editModal || {};
    const editKey = String(em.key || "");
    const editKeyPartial = editKey.length > 0 && editKey.length !== 32;
    return `
      <div class="modal-backdrop">
        <div class="modal modal-wide" role="dialog" aria-modal="true" aria-labelledby="edit-driver-title">
          <div class="modal-head">
            <h2 id="edit-driver-title">${escapeHtml(t("edit_meter_title", "Edit meter"))} — ${escapeHtml(em.id || "")}</h2>
          </div>
          <div class="modal-body">
            <label for="edit-meter-name">${escapeHtml(t("meter_name_label", "Name"))}</label>
            <input id="edit-meter-name" autocomplete="off" maxlength="64"
              value="${escapeHtml(em.name || "")}"
              placeholder="${escapeHtml(t("meter_name_placeholder", "e.g. Kitchen water"))}"
              oninput="window.__editModalNameSet(this.value)">
            <div style="font-size:10px;color:var(--muted);margin-top:3px;">${escapeHtml(t("meter_rename_hint", "Shown as the device name in Home Assistant. Renaming keeps the entities and their history - only the displayed name changes, entity IDs stay as they were created."))}</div>
            <label for="edit-meter-driver-select" style="margin-top:8px;">${escapeHtml(t("driver", "Driver"))}</label>
            ${driverPickerHtml(em.driver, "edit-meter-driver", "")}
            <label for="edit-meter-key" style="margin-top:8px;">${escapeHtml(t("aes_key_label", "AES key"))}</label>
            ${(() => {
              // Same key UX as the add-meter modal: live hex-strip, 32-char
              // counter, border colour, Save disabled at 1–31 chars. The
              // visual state is ALSO derived from state (em.key) at render
              // time so live SSE rebuilds repaint it correctly mid-typing.
              const k = editKey;
              const partial = editKeyPartial;
              const border = k.length === 32 ? "var(--status-ok-edge)" : (partial ? "var(--status-warn-dark-edge)" : "");
              const cnt = k.length === 32 ? "✓ 32" : (k.length > 0 ? `${k.length}/32` : "");
              const cntColor = k.length === 32 ? "var(--status-ok-strong)" : "var(--status-warn-strong)";
              const keyJs = `(function(inp){var v=inp.value.replace(/[^0-9A-Fa-f]/g,'').slice(0,32);inp.value=v;window.__editModalKeySet(v);var cnt=document.getElementById('edit-aes-key-count');var btn=document.getElementById('edit-driver-save');var cmp=document.getElementById('edit-driver-compare');if(v.length===0){inp.style.borderColor='';if(cnt)cnt.textContent='';if(btn)btn.disabled=false;if(cmp)cmp.disabled=false;}else if(v.length===32){inp.style.borderColor='var(--status-ok-edge)';if(cnt){cnt.textContent='✓ 32';cnt.style.color='var(--status-ok-strong)';}if(btn)btn.disabled=false;if(cmp)cmp.disabled=false;}else{inp.style.borderColor='var(--status-warn-dark-edge)';if(cnt){cnt.textContent=v.length+'/32';cnt.style.color='var(--status-warn-strong)';}if(btn)btn.disabled=true;if(cmp)cmp.disabled=true;}})(this)`;
              return `
            <div style="display:flex;gap:8px;align-items:center;">
              <input id="edit-meter-key" autocomplete="off" maxlength="32" value="${escapeHtml(k)}"
                style="font-family:monospace;flex:1;${border ? `border-color:${border};` : ""}"
                placeholder="${escapeHtml(t("change_driver_keep_key", "Leave empty to keep the current key."))}"
                oninput="${escapeHtml(keyJs)}">
              <span id="edit-aes-key-count" style="font-size:11px;font-weight:700;min-width:40px;text-align:right;color:${cntColor};">${escapeHtml(cnt)}</span>
            </div>`;
            })()}
            <label for="edit-meter-exclude-fields" style="margin-top:8px;">${escapeHtml(t("exclude_fields_label", "Fields to skip"))}</label>
            <input id="edit-meter-exclude-fields" autocomplete="off" value="${escapeHtml(em.excludeFields || "")}"
              placeholder="${escapeHtml(t("exclude_fields_placeholder", "e.g. consumption_at_history_*, history_*_date"))}"
              oninput="window.__editModalExcludeSet(this.value)">
            <div style="font-size:10px;color:var(--muted);margin-top:3px;">${escapeHtml(t("exclude_fields_hint", "Patterns for fields that get no Home Assistant entity. * matches any text; separate with commas. Removing a field also deletes its existing entity and its history."))}</div>
            <label for="edit-meter-calculated-fields" style="margin-top:8px;">${escapeHtml(t("calculated_fields_label", "Calculated fields"))}</label>
            <input id="edit-meter-calculated-fields" autocomplete="off" value="${escapeHtml(em.calculatedFields || "")}"
              placeholder="${escapeHtml(t("calculated_fields_placeholder", "e.g. difftemp_c=flow_temperature_c - return_temperature_c"))}"
              oninput="window.__editModalCalcSet(this.value)">
            ${calcSelfWarningHtml("edit-meter-calculated-warning", em.calculatedFields)}
            ${presetRow("calc", "edit")}
            <div style="font-size:10px;color:var(--muted);margin-top:3px;">${escapeHtml(t("calculated_fields_hint", "wmbusmeters computes these from the telegram and they become entities like any other field. One name=formula per entry, separated by semicolons. The arithmetic is unit-aware: total_m3 / 2 counter works, total_m3 * 2 does not."))}</div>
            <label for="edit-meter-static-fields" style="margin-top:8px;">${escapeHtml(t("static_fields_label", "Constant fields"))}</label>
            <input id="edit-meter-static-fields" autocomplete="off" value="${escapeHtml(em.staticFields || "")}"
              placeholder="${escapeHtml(t("static_fields_placeholder", "e.g. location=kitchen; apartment=12"))}"
              oninput="window.__editModalStaticSet(this.value)">
            ${presetRow("static", "edit")}
            <div style="font-size:10px;color:var(--muted);margin-top:3px;">${escapeHtml(t("static_fields_hint", "Fixed values attached to this meter, one name=value per entry, separated by semicolons. The decoder copies them into the telegram as text, so they arrive as attributes and as diagnostic entities - a label, not a measurement."))}</div>
            <div style="margin-top:8px;">${driverFieldsSection(em.driver, em.excludeFields, "edit")}</div>
            <div style="margin-top:12px;display:flex;gap:8px;align-items:center;">
              <button id="edit-driver-compare" class="btn" type="button" data-action="compare-driver" data-id="${escapeHtml(em.id || "")}"${editKeyPartial ? " disabled" : ""}>${escapeHtml(t("compare_btn", "Compare"))}</button>
              <span style="font-size:11px;color:var(--text-soft);">${escapeHtml(t("compare_hint", "Choose a driver above, enter the AES key if needed, then compare. Left column = saved/auto driver; right column = selected driver."))}</span>
            </div>
            ${renderCompareResult(em.compare)}
          </div>
          <div class="modal-actions">
            <button class="btn" type="button" data-action="close-edit-modal">${escapeHtml(t("webui_cancel", "Cancel"))}</button>
            <button id="edit-driver-save" class="btn primary" type="button" data-action="save-edit-driver" data-id="${escapeHtml(em.id || "")}"${editKeyPartial ? " disabled" : ""}>${escapeHtml(t("save_btn", "Save"))}</button>
          </div>
        </div>
      </div>`;
  }

  // On-demand driver comparison panel inside the "Change driver" modal.
  // state.editModal.compare = {loading} | {error} | {data: <api response>}.
  // Shows real decoded fields/values for the auto/saved vs selected driver so
  // the user judges by values, not by a heuristic score.
  function renderCompareResult(cmp) {
    if (!cmp) return `<div id="edit-driver-compare-result"></div>`;
    if (cmp.loading) return `<div id="edit-driver-compare-result"><p style="font-size:12px;color:var(--text-soft);margin:8px 0 0;">${escapeHtml(t("compare_running", "Decoding…"))}</p></div>`;
    if (cmp.error) return `<div id="edit-driver-compare-result"><p style="font-size:12px;color:var(--status-warn-strong);margin:8px 0 0;">${escapeHtml(cmp.error)}</p></div>`;
    const d = cmp.data || {};
    const cur = d.current || {fields: {}};
    const cand = d.candidate || {fields: {}};
    const cf = cur.fields || {};
    const df = cand.fields || {};
    const sameDriver = Boolean(d.same_driver || String(cur.driver || "").toLowerCase() === String(cand.driver || "").toLowerCase());
    if (sameDriver) {
      return `<div id="edit-driver-compare-result">
        <p style="font-size:12px;color:var(--text-soft);margin:8px 0 0;">${escapeHtml(t("compare_same_driver", "Both sides use the same driver. Choose a different driver in the Driver field, then click Compare."))}</p>
      </div>`;
    }
    const currentLabel = cur.source === "auto"
      ? t("compare_auto", "Auto")
      : t("compare_current", "Saved");
    const keys = Array.from(new Set([...Object.keys(cf), ...Object.keys(df)])).sort();
    const cell = (obj, k) => (k in obj) ? escapeHtml(String(obj[k])) : `<span style="color:var(--text-dash);">—</span>`;
    const rows = keys.map(k => {
      const gain = (k in df) && !(k in cf);
      const diff = (k in cf) && (k in df) && String(cf[k]) !== String(df[k]);
      const bg = gain ? "background:var(--diff-gain-bg);" : (diff ? "background:var(--diff-change-bg);" : "");
      return `<tr style="${bg}"><td style="padding:2px 8px;font-family:monospace;font-size:11px;">${escapeHtml(k)}</td><td style="padding:2px 8px;font-size:11px;">${cell(cf, k)}</td><td style="padding:2px 8px;font-size:11px;">${cell(df, k)}</td></tr>`;
    }).join("");
    return `<div id="edit-driver-compare-result">
      <div class="compare-table-wrap">
        <table style="width:100%;border-collapse:collapse;">
          <thead><tr style="position:sticky;top:0;background:var(--surface-deep);">
            <th style="text-align:left;padding:4px 8px;font-size:11px;color:var(--text-soft);">${escapeHtml(t("compare_field", "Field"))}</th>
            <th style="text-align:left;padding:4px 8px;font-size:11px;color:var(--text-soft);">${escapeHtml(currentLabel)}: ${escapeHtml(cur.driver || "")}</th>
            <th style="text-align:left;padding:4px 8px;font-size:11px;color:var(--text-soft);">${escapeHtml(t("compare_candidate", "Selected"))}: ${escapeHtml(cand.driver || "")}</th>
          </tr></thead>
          <tbody>${rows || `<tr><td colspan="3" style="padding:6px 8px;font-size:11px;color:var(--text-soft);">${escapeHtml(t("compare_empty", "Neither driver decoded any field (encrypted without a key?)."))}</td></tr>`}</tbody>
        </table>
      </div>
      <p style="font-size:10px;color:var(--status-warn-strong);margin:6px 0 0;">⚠️ ${escapeHtml(t("compare_warn", "Green = extra field, amber = different value. More fields does NOT mean correct — verify against the meter's display."))}</p>
    </div>`;
  }

  // Appended to a question about a meter no driver knows: what working out a
  // new format needs. English, as the discussion is public.
  const UNKNOWN_METER_CHECKLIST = [
    "",
    "",
    "---",
    "To work out the format, please add (how: https://github.com/Kustonium/homeassistant-wmbus-mqtt-bridge/blob/main/docs/UNKNOWN_METER.md):",
    "- [ ] every screen the display shows, with the time you read it",
    "- [ ] a photo of the label (exact model)",
    "- [ ] more telegrams from a day or two, with the time of each",
    "",
    "No guarantee: not every meter can be decoded.",
  ].join("\n");

  // The report as shown, copied and sent: anonymised unless the user unticked it.
  function reportModalText(rm) {
    return (rm.anon ? rm.reportAnon : rm.report) || "";
  }

  // Clipboard API needs a secure context — HA ingress over plain HTTP falls
  // back to the legacy textarea + execCommand path. True when it worked.
  async function copyToClipboard(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
      }
      return true;
    } catch (error) {
      toast(error.message, true);
      return false;
    }
  }

  function renderReportModal() {
    const rm = state.reportModal || {};
    const body = rm.loading
      ? `<p style="color:var(--text-soft);">${escapeHtml(t("export_report_loading", "Analyzing telegram…"))}</p>`
      : rm.error
        ? `<p style="color:var(--status-warn-strong);">${escapeHtml(rm.error)}</p>`
        : `<pre class="mono" style="max-height:50vh;overflow:auto;white-space:pre-wrap;word-break:break-all;background:var(--surface-deep);border:1px solid var(--border-deep);border-radius:6px;padding:10px;font-size:11px;">${escapeHtml(reportModalText(rm))}</pre>`;
    const anonToggle = rm.reportAnon ? `
            <label style="display:flex;align-items:center;gap:6px;font-size:12px;margin:0 0 8px;cursor:pointer;">
              <input type="checkbox" data-action="toggle-report-anon"${rm.anon ? " checked" : ""}>
              ${escapeHtml(t("export_report_anonymize", "Hide the meter number (replaced by 99999999)"))}
            </label>` : "";
    return `
      <div class="modal-backdrop">
        <div class="modal" role="dialog" aria-modal="true" aria-labelledby="export-report-title">
          <div class="modal-head">
            <h2 id="export-report-title">${escapeHtml(rm.undecoded ? t("export_report_unknown_title", "Question about an unknown meter") : t("export_report_title", "wmbusmeters issue report"))} —${escapeHtml(rm.id || "")}</h2>
          </div>
          <div class="modal-body">
            <p style="font-size:11px;color:var(--status-warn-strong);margin:0 0 8px;">⚠️ ${escapeHtml(rm.anon
              ? t("export_report_privacy_anon", "The meter number and common serial/fabrication fields are masked. Review the report before sharing it; the AES key is never included.")
              : t("export_report_privacy", "The telegram contains your meter's serial number. The AES key is never included."))}</p>
            ${rm.keyUsed ? `<p style="font-size:11px;color:var(--status-warn-strong);margin:0 0 8px;">🔓 ${escapeHtml(t("export_report_key_used", "The analysis ran with your configured AES key — if the telegram is encrypted, the report shows meter readings; the key itself is never included."))}</p>` : ""}
            ${rm.undecoded && rm.report ? `<p style="font-size:12px;color:var(--text-soft);margin:0 0 8px;">ℹ️ ${escapeHtml(t("export_report_unknown_hint", "No driver knows this meter yet. That is not a bug: ask the add-on author."))}</p>` : ""}
            ${anonToggle}
            ${body}
          </div>
          <div class="modal-actions">
            <button class="btn" type="button" data-action="close-report-modal">${escapeHtml(t("webui_cancel", "Cancel"))}</button>
            ${rm.report ? (() => {
              const issue = `<a class="btn" href="https://github.com/wmbusmeters/wmbusmeters/issues/new" target="_blank" rel="noopener noreferrer">${escapeHtml(t("export_report_open_issue", "Open a new wmbusmeters issue"))}</a>`;
              const ask = `<button class="btn" type="button" data-action="ask-author-report" title="${escapeHtml(t("export_report_ask_hint", "Opens a new question in the add-on's GitHub Discussions with this report filled in. You review it and post it from your own account."))}">${escapeHtml(t("export_report_ask", "Ask the add-on author"))}</button>`;
              // A meter no driver knows: only the question to the author. An
              // upstream issue about a frame nobody can read, without display
              // readings, is noise for wmbusmeters; it comes at the end, with a
              // driver and its tests.
              return `${rm.undecoded ? ask : issue + ask}
              <button class="btn primary" type="button" data-action="copy-report">${escapeHtml(t("copy", "Copy"))}</button>`;
            })() : ""}
          </div>
        </div>
      </div>`;
  }

  function renderModal() {
    const modal = state.modal || {};
    const modalKey = String(modal.key || "");
    const modalKeyPartial = modalKey.length > 0 && modalKey.length !== 32;
    const modalKeyBorder = modalKey.length === 32 ? "var(--status-ok-edge)" : (modalKeyPartial ? "var(--status-warn-dark-edge)" : "");
    const modalKeyCount = modalKey.length === 32 ? "✓ 32" : (modalKey.length > 0 ? `${modalKey.length}/32` : "");
    const modalKeyCountColor = modalKey.length === 32 ? "var(--status-ok-strong)" : "var(--status-warn-strong)";
    // Inline AES key validation script — runs in the same window context.
    // Strips non-hex chars, validates 0 or 32 hex chars, colours input,
    // shows char counter, enables/disables submit and compare buttons.
    const keyValidateJs = `(function(inp){
      var v = inp.value.replace(/[^0-9A-Fa-f]/g,'').slice(0,32);
      inp.value = v;
      if(window.__modalKeySet) window.__modalKeySet(v);
      var cnt = document.getElementById('aes-key-count');
      var btn = document.getElementById('add-meter-submit');
      var cmp = document.getElementById('add-driver-compare');
      if(v.length===0){
        inp.style.borderColor='';
        if(cnt) cnt.textContent='';
        if(btn) btn.disabled=false;
        if(cmp) cmp.disabled=false;
      } else if(v.length===32){
        inp.style.borderColor='var(--status-ok-edge)';
        if(cnt){cnt.textContent='✓ 32';cnt.style.color='var(--status-ok-strong)';}
        if(btn) btn.disabled=false;
        if(cmp) cmp.disabled=false;
      } else {
        inp.style.borderColor='var(--status-warn-dark-edge)';
        if(cnt){cnt.textContent=v.length+'/32';cnt.style.color='var(--status-warn-strong)';}
        if(btn) btn.disabled=true;
        if(cmp) cmp.disabled=true;
      }
    })(this)`;
    return `
      <div class="modal-backdrop">
        <div class="modal modal-wide" role="dialog" aria-modal="true" aria-labelledby="add-meter-title">
          <div class="modal-head">
            <h2 id="add-meter-title">${escapeHtml(t("webui_add_meter", "Add meter"))}</h2>
          </div>
          <form id="add-meter-form">
            <div class="modal-body">
              <div class="form-grid" style="grid-template-columns:1fr">
                <div class="field">
                  <label for="meter-id">${escapeHtml(t("meter_id", "Meter ID"))}</label>
                  <input id="meter-id" name="meter_id" value="${escapeHtml(modal.id || "")}" required pattern="(?:0[xX])?[0-9A-Fa-f\\s]{8,}">
                </div>
                <div class="field">
                  <label for="meter-name">${escapeHtml(t("webui_meter_name", "Name"))}</label>
                  <input id="meter-name" name="meter_name" value="${escapeHtml(modal.name || "")}">
                </div>
                <div class="field">
                  <label for="meter-driver-select">${escapeHtml(t("driver", "Driver"))}</label>
                  ${driverPickerHtml(modal.driver, "meter-driver", "driver")}
                </div>
                <div class="field">
                  <label for="meter-key">
                    ${escapeHtml(t("webui_aes_key", "AES key"))}
                    <span style="font-size:10px;color:var(--muted);font-weight:400;margin-left:6px;">${escapeHtml(t("key_hint_short", "32 hex chars, or leave empty"))}</span>
                  </label>
                  <div style="display:flex;gap:8px;align-items:center;">
                    <input id="meter-key" name="key" autocomplete="off" value="${escapeHtml(modalKey)}" maxlength="32"
                      style="font-family:monospace;flex:1;${modalKeyBorder ? `border-color:${modalKeyBorder};` : ""}"
                      placeholder="${escapeHtml(t("key_input_placeholder", "e.g. 00112233445566778899AABBCCDDEEFF"))}"
                      oninput="${escapeHtml(keyValidateJs)}">
                    <span id="aes-key-count" style="font-size:11px;font-weight:700;min-width:40px;text-align:right;color:${modalKeyCountColor};">${escapeHtml(modalKeyCount)}</span>
                  </div>
                  <div style="font-size:10px;color:var(--muted);margin-top:3px;">${escapeHtml(t("no_aes_key_note", 'key: "" = no key'))} · zero-key: <span class="mono">0000…0000</span></div>
                  ${modal.aesRequired ? `<div style="font-size:11px;color:var(--status-warn-strong);margin-top:6px;">🔐 ${escapeHtml(t("add_aes_warning", "This candidate is encrypted — without the 32-hex AES key it will NOT decode (this is not a bug). You can add it now and enter the key later via the Driver… button. Ask your building manager, the utility company or the meter installer for the key."))}</div>` : ""}
                </div>
                <div class="field">
                  <label for="meter-exclude-fields">
                    ${escapeHtml(t("exclude_fields_label", "Fields to skip"))}
                    <span style="font-size:10px;color:var(--muted);font-weight:400;margin-left:6px;">${escapeHtml(t("exclude_fields_hint_short", "optional — leave empty to publish everything"))}</span>
                  </label>
                  <input id="meter-exclude-fields" name="exclude_fields" autocomplete="off"
                    value="${escapeHtml(modal.excludeFields || "")}"
                    placeholder="${escapeHtml(t("exclude_fields_placeholder", "e.g. consumption_at_history_*, history_*_date"))}"
                    oninput="window.__modalExcludeSet(this.value)">
                  <div style="font-size:10px;color:var(--muted);margin-top:3px;">${escapeHtml(t("exclude_fields_hint", "Patterns for fields that get no Home Assistant entity. * matches any text; separate with commas. Removing a field also deletes its existing entity and its history."))}</div>
                  <label for="meter-calculated-fields" style="margin-top:8px;">
                    ${escapeHtml(t("calculated_fields_label", "Calculated fields"))}
                    <span style="font-size:10px;color:var(--muted);font-weight:400;margin-left:6px;">${escapeHtml(t("calculated_fields_hint_short", "optional — the decoder computes them"))}</span>
                  </label>
                  <input id="meter-calculated-fields" name="calculated_fields" autocomplete="off"
                    value="${escapeHtml(modal.calculatedFields || "")}"
                    placeholder="${escapeHtml(t("calculated_fields_placeholder", "e.g. difftemp_c=flow_temperature_c - return_temperature_c"))}"
                    oninput="window.__modalCalcSet(this.value)">
                  ${calcSelfWarningHtml("meter-calculated-warning", modal.calculatedFields)}
                  ${presetRow("calc", "add")}
                  <div style="font-size:10px;color:var(--muted);margin-top:3px;">${escapeHtml(t("calculated_fields_hint", "wmbusmeters computes these from the telegram and they become entities like any other field. One name=formula per entry, separated by semicolons. The arithmetic is unit-aware: total_m3 / 2 counter works, total_m3 * 2 does not."))}</div>
                  <label for="meter-static-fields" style="margin-top:8px;">
                    ${escapeHtml(t("static_fields_label", "Constant fields"))}
                    <span style="font-size:10px;color:var(--muted);font-weight:400;margin-left:6px;">${escapeHtml(t("static_fields_hint_short", "optional — a label, not a measurement"))}</span>
                  </label>
                  <input id="meter-static-fields" name="static_fields" autocomplete="off"
                    value="${escapeHtml(modal.staticFields || "")}"
                    placeholder="${escapeHtml(t("static_fields_placeholder", "e.g. location=kitchen; apartment=12"))}"
                    oninput="window.__modalStaticSet(this.value)">
                  ${presetRow("static", "add")}
                  <div style="font-size:10px;color:var(--muted);margin-top:3px;">${escapeHtml(t("static_fields_hint", "Fixed values attached to this meter, one name=value per entry, separated by semicolons. The decoder copies them into the telegram as text, so they arrive as attributes and as diagnostic entities - a label, not a measurement."))}</div>
                  <div style="margin-top:8px;">${driverFieldsSection(modal.driver, modal.excludeFields, "add")}</div>
                </div>
                <div class="field">
                  <div style="display:flex;gap:8px;align-items:center;">
                    <button id="add-driver-compare" class="btn" type="button" data-action="compare-driver" data-id="${escapeHtml(modal.id || "")}"${modalKeyPartial ? " disabled" : ""}>${escapeHtml(t("compare_btn", "Compare"))}</button>
                    <span style="font-size:11px;color:var(--text-soft);">${escapeHtml(t("compare_hint", "Choose a driver above, enter the AES key if needed, then compare. Left column = saved/auto driver; right column = selected driver."))}</span>
                  </div>
                  ${renderCompareResult(modal.compare)}
                </div>
              </div>
            </div>
            <div class="modal-actions">
              <button class="btn" type="button" data-action="close-modal">${escapeHtml(t("webui_cancel", "Cancel"))}</button>
              <button id="add-meter-submit" class="btn primary" type="submit"${modalKeyPartial ? " disabled" : ""}>${escapeHtml(t("webui_add", "Add"))}</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  // ── Wired M-Bus tab ────────────────────────────────────────
  function ensureDriverCatalog() {
    if (state.drivers !== null) return;
    // Mark the request as in flight so repeated M-Bus renders do not start
    // duplicate downloads before the first response arrives.
    state.drivers = [];
    fetch("assets/drivers.json", {cache: "no-store"})
      .then(r => (r.ok ? r.json() : []))
      .then(list => {
        state.drivers = Array.isArray(list) ? list : [];
        render();
      })
      .catch(() => { state.drivers = []; });
  }

  // Radio environment: hourly counts per board (radio_env.py) against the
  // same hour on earlier days of the same kind (working day / weekend),
  // picked by the backend. Display only.
  async function loadRadioEnv(force = false) {
    if (state.reLoading) return;
    if (state.re && !force) return;
    state.reLoading = true;
    try {
      const band = state.reBand || "all";
      const response = await fetch(`api/radio-env?band=${encodeURIComponent(band)}`, {cache: "no-store"});
      state.re = response.ok ? await response.json() : {error: true};
    } catch (_) {
      state.re = {error: true};
    } finally {
      state.reLoading = false;
      state.reAt = Date.now();
      render();
    }
  }

  function reHours(list) {
    const hours = asArray(list).map(Number).filter(h => Number.isFinite(h)).sort((a, b) => a - b);
    if (!hours.length) return "";
    const ranges = [];
    let start = hours[0], prev = hours[0];
    for (const h of hours.slice(1).concat([null])) {
      if (h !== null && h === prev + 1) { prev = h; continue; }
      ranges.push(start === prev ? `${String(start).padStart(2, "0")}` : `${String(start).padStart(2, "0")}–${String(prev + 1).padStart(2, "0")}`);
      if (h !== null) { start = h; prev = h; }
    }
    // A night range wraps midnight: 21–24 and 00–05 read as 21–05.
    if (ranges.length >= 2 && hours[0] === 0 && hours[hours.length - 1] === 23) {
      const last = ranges.pop(), firstR = ranges.shift();
      ranges.unshift(`${last.split("–")[0]}–${firstR.split("–")[1] || firstR}`);
    }
    return ranges.join(", ");
  }

  // Listen mode as the boards announce it (t1/c1/both/s1), shown as bands.
  function listenModeBands(mode) {
    return {t1: "T1", c1: "C1", both: "T1+C1", s1: "S1"}[String(mode || "").toLowerCase()] || "";
  }

  // Status lights (board_lights.py): one per question a user can act on,
  // each remembering the last 24 hours. Numbers are shown only next to a
  // yellow or red light; a green one needs no reading.
  const LIGHT_KEYS = ["alive", "radio", "keeps_up", "reception"];
  const LIGHT_COLOR = {ok: "var(--light-ok)", warn: "var(--light-warn)", bad: "var(--light-bad)", none: "var(--light-none)"};

  function boardLightsOf(name) {
    const d = asArray(((state.data || {}).esp_diag || {}).devices).find((x) => x && x.name === name);
    return (d && d.lights) || {};
  }

  function lightLabel(k) {
    return t(`light_${k}`, {alive: "Alive", radio: "Radio", keeps_up: "Keeps up", reception: "Reception"}[k] || k);
  }

  function lightClock(epoch) {
    const n = Number(epoch) || 0;
    return n > 0 ? new Date(n * 1000).toLocaleTimeString(undefined, {hour: "2-digit", minute: "2-digit"}) : "—";
  }

  function lightValue(k, l) {
    if (!l || (l.state !== "warn" && l.state !== "bad")) return "";
    if (k === "alive") {
      return l.stale ? t("lv_pulse_stale", "no pulse for {age}", {age: fmtInterval(Number(l.pulse_age_s) || 0)})
        : t("lv_reboots", "restarts: {n}, last {time}", {n: l.reboots, time: lightClock(l.last_boot)});
    }
    if (k === "radio") {
      if (l.deaf) {
        return l.silent_s === null || l.silent_s === undefined ? t("lv_radio_never", "no interrupts yet")
          : t("lv_radio_deaf", "no interrupts for {age}", {age: fmtInterval(Number(l.silent_s) || 0)});
      }
      return t("lv_radio_no_data", "interrupts without data: {n} ({pct}%)", {n: l.no_data, pct: l.no_data_pct});
    }
    if (k === "keeps_up") {
      return t("lv_keeps_up", "overruns: {o}, truncated: {tr}, last {time}", {o: l.overrun, tr: l.truncated, time: lightClock(l.last)});
    }
    const typ = (v) => (v === null || v === undefined) ? "" : ` (${t("lv_typ", "typical {typ}%", {typ: v})})`;
    const parts = [];
    if (l.drop_bad) parts.push(t("lv_drop", "rejected {pct}%", {pct: l.drop_pct}) + typ(l.drop_typ));
    if (l.sym_bad) parts.push(t("lv_sym", "invalid symbols {pct}%", {pct: l.sym_pct}) + typ(l.sym_typ));
    return parts.join("; ");
  }

  function lightTitle(k, l) {
    const st = (l && l.state) || "none";
    const v = lightValue(k, l);
    const tip = st === "none" ? t("light_none_tip", "No data: the board sends no diagnostic summary (diagnostic_mode off).")
      : t(`light_${k}_tip`, "");
    const learning = l && l.learning ? t("light_learning", "learning this board's normal (about a day)") : "";
    return [`${lightLabel(k)}: ${t(`lights_legend_${st}`, st)}`, learning, v, tip].filter(Boolean).join(" · ");
  }

  // Four small dots for the Panel's board node, right-aligned to x.
  function lightDotsSvg(lights, x, y) {
    if (!lights || !Object.keys(lights).length) return "";
    return `<g class="flow-lights">${LIGHT_KEYS.map((k, i) => {
      const l = lights[k] || {state: "none"};
      return `<circle cx="${x - (LIGHT_KEYS.length - 1 - i) * 9}" cy="${y}" r="3.2" style="fill:${LIGHT_COLOR[l.state] || LIGHT_COLOR.none}"><title>${escapeHtml(lightTitle(k, l))}</title></circle>`;
    }).join("")}</g>`;
  }

  function lightDotsHtml(lights) {
    if (!lights || !Object.keys(lights).length) return "";
    return `<span class="flow-nb-lights">${LIGHT_KEYS.map((k) => {
      const l = lights[k] || {state: "none"};
      return `<i style="background:${LIGHT_COLOR[l.state] || LIGHT_COLOR.none}" title="${escapeHtml(lightTitle(k, l))}"></i>`;
    }).join("")}</span>`;
  }

  // An S1 board whose pulse is fine is quiet, not dead: S1 meters send
  // rarely and on schedules that differ between installations.
  function flowS1Quiet(d, info, lights, stale) {
    return !stale && !info.live && String(d.listen_mode || "").toLowerCase() === "s1"
      && (lights.alive || {}).state === "ok";
  }

  // Colour of a board node on the Panel. A board whose health pulse went stale
  // is down (off, off the network, hung) - red, not the grey that reads as
  // "nothing to say". Grey stays for boards without a pulse (older firmware)
  // and for a stale bridge, where nothing about the boards is known.
  function flowBoardNodeColor(info, quiet, lights, own, stale) {
    if (info.live || quiet) return own;
    if (info.warn) return FLOW_STATE.warn;
    return !stale && (lights.alive || {}).stale ? FLOW_STATE.bad : FLOW_STATE.unknown;
  }

  function lightsSection(devices) {
    const rows = devices.filter((d) => d && d.lights && Object.keys(d.lights).length)
      .sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
    if (!rows.length) return "";
    const colors = flowColors();
    const card = (d) => {
      const band = listenModeBands(((d.settings || {}).listen_mode || {}).value);
      return `<div class="card lights-card" style="--c:${colors.get(d.name) || FLOW_STATE.unknown}">
        <div class="lights-head"><span class="lights-name">${escapeHtml(d.name)}</span>${band ? `<span class="hint">${escapeHtml(band)}</span>` : ""}</div>
        ${LIGHT_KEYS.map((k) => {
          const l = d.lights[k] || {state: "none"};
          const v = lightValue(k, l);
          return `<div class="lights-row" title="${escapeHtml(lightTitle(k, l))}"><span class="lights-dot" style="background:${LIGHT_COLOR[l.state] || LIGHT_COLOR.none}"></span><span>${escapeHtml(lightLabel(k))}</span>${v ? `<span class="lights-val">${escapeHtml(v)}</span>` : ""}</div>`;
        }).join("")}
      </div>`;
    };
    const legend = ["ok", "warn", "bad", "none"].map((s) =>
      `<span><span class="lights-dot" style="background:${LIGHT_COLOR[s]}"></span>${escapeHtml(t(`lights_legend_${s}`, s))}</span>`).join("");
    return `<section class="section">
      <div class="section-head"><h2>${escapeHtml(t("lights_title", "Status lights"))}</h2>
        <span class="hint">${escapeHtml(t("lights_hint", "Last 24 hours. Hover over a light for details."))}</span></div>
      <div class="lights-grid">${rows.map(card).join("")}</div>
      <div class="lights-legend hint">${legend}</div>
    </section>`;
  }

  function radioEnvPage() {
    const x = state.re || {};
    if (x.error) {
      return `<div class="card"><p>${escapeHtml(t("re_load_failed", "Could not load the radio environment."))}</p></div>`;
    }
    // All bands together (as before) or one band at a time.
    const band = state.reBand || "all";
    const bandSwitch = `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">${["all", "T1", "C1", "S1"].map((b) =>
      `<button class="btn sm${b === band ? " primary" : ""}" data-action="re-band" data-band="${b}"${b === band ? " disabled" : ""}>${escapeHtml(b === "all" ? t("re_band_all", "All bands") : b)}</button>`).join("")}</div>
      ${band !== "all" ? `<p class="hint" style="margin:8px 0 0;">${escapeHtml(t("re_band_hint", "Only frames received in {band}, and only the boards that listen to it now. Bands are counted separately from this version on, so typical values for a band need {n} days of the same kind first.", {band, n: x.min_samples || 3}))}</p>` : ""}`;
    const titleCard = `<div class="card"><h2>${escapeHtml(t("re_title", "Radio environment"))}</h2>
        <p class="hint">${escapeHtml(t("re_intro", "How busy the air around your boards is, compared with the same hour on earlier days of the same kind. It changes nothing in reception."))}</p>${bandSwitch}</div>`;
    if (x.empty) {
      return `<div class="re-page">${titleCard}<div class="card">
        <p class="hint">${escapeHtml(band === "all" ? t("re_no_data", "No data yet. Counting starts with the first frame from an ESP board.")
          : t("re_band_no_data", "No frames in {band} yet, and no board listens to it now.", {band}))}</p></div></div>`;
    }
    const dayType = x.day_type === "weekend" ? t("re_weekend", "weekend") : t("re_workday", "working day");
    const verdictPill = {
      normal: ["ok", t("re_v_normal", "Normal traffic")],
      quiet: ["warn", t("re_v_quiet", "Quieter than usual")],
      busy: ["warn", t("re_v_busy", "Busier than usual")],
      collisions: ["bad", t("re_v_collisions", "Collisions likely")],
      interference: ["bad", t("re_v_interference", "Interference likely")],
      one_board: ["warn", t("re_v_one_board", "Only {board} differs", {board: x.odd_board || ""})],
      learning: ["muted", t("re_v_learning", "Collecting data")],
      silent: ["bad", t("re_v_silent", "No frames from the boards")],
    }[x.verdict] || ["muted", t("re_v_learning", "Collecting data")];
    const verdictHint = x.verdict === "one_board"
      ? t("re_v_hint_board", "The board, not the air: antenna, placement or configuration.")
      : x.verdict === "learning"
        ? t("re_learning_note", "Typical values need {n} earlier days of the same kind. Collected so far: {days} days.", {n: x.min_samples || 3, days: x.days})
        : asArray(x.boards).length > 1 ? t("re_v_hint_all", "All boards agree.") : "";
    const fmt = (v) => (v === null || v === undefined) ? "—" : String(v);
    // Labels and pills on this page start with a capital letter.
    const cap = (s) => s ? String(s).charAt(0).toLocaleUpperCase() + String(s).slice(1) : s;
    const typ = (x.head_typ_lo !== null && x.head_typ_lo !== undefined)
      ? t("re_typical", "typically {range}", {range: `${x.head_typ_lo}–${x.head_typ_hi}`})
      : t("re_typical_pending", "typical: collecting data");
    const hasSym = x.sym_pct !== null && x.sym_pct !== undefined;
    const symTyp = (x.sym_typ_pct !== null && x.sym_typ_pct !== undefined)
      ? t("re_typical", "typically {range}", {range: `${x.sym_typ_pct}%`})
      : hasSym ? t("re_typical_pending", "typical: collecting data")
        : t("re_no_sym", "Turn on diagnostic_mode: normal on the boards to see invalid symbols.");
    const hh = String(x.hour ?? "").padStart(2, "0");
    const top = `<div class="card" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;">
      <div><div class="hint">${escapeHtml(t("re_now", "Now ({time}, {day})", {time: `${hh}:00`, day: dayType}))}</div>
        <div style="font-size:22px;font-weight:600;">${escapeHtml(t("re_frames_h", "{n} frames/h", {n: fmt(x.head_frames_h)}))}</div>
        <div class="hint">${escapeHtml(cap(typ))}</div>
        ${x.head && asArray(x.boards).length > 1 ? `<div class="hint">${escapeHtml(cap(t("re_head_board", "board that hears the most: {board}", {board: x.head})))}</div>` : ""}</div>
      <div><div class="hint">${escapeHtml(t("re_sym", "Invalid 3-of-6 symbols"))}</div>
        <div style="font-size:22px;font-weight:600;">${escapeHtml(x.sym_pct === null || x.sym_pct === undefined ? "—" : `${x.sym_pct}%`)}</div>
        <div class="hint">${escapeHtml(cap(symTyp))}</div></div>
      <div><div class="hint">${escapeHtml(t("re_verdict", "Verdict"))}</div>
        <div style="margin-top:6px;"><span class="pill ${verdictPill[0]}">${escapeHtml(cap(verdictPill[1]))}</span></div>
        <div class="hint" style="margin-top:6px;">${escapeHtml(verdictHint)}</div></div>
    </div>`;

    const heat = asArray(x.heat);
    // Three colours only, by where the hour sits among the filled cells:
    // yellow = near the quietest, green = around the median (normal traffic),
    // red = near the busiest (the borders lie halfway between median and
    // min/max).
    const heatVals = heat.flat().filter(v => typeof v === "number").sort((a, b) => a - b);
    const hMin = heatVals.length ? heatVals[0] : 0;
    const hMax = heatVals.length ? heatVals[heatVals.length - 1] : 0;
    const hMed = heatVals.length ? (heatVals.length % 2 ? heatVals[(heatVals.length - 1) / 2]
      : (heatVals[heatVals.length / 2 - 1] + heatVals[heatVals.length / 2]) / 2) : 0;
    // Colours come from the skin (--heat-*), read now so a skin change shows
    // on the next render; the numbers are the fallback if a value is unreadable.
    const cssRgb = (name, fallback) => {
      try {
        const m = /^#([0-9a-f]{6})$/i.exec(getComputedStyle(document.documentElement).getPropertyValue(name).trim());
        if (m) return [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16));
      } catch (_) {}
      return fallback;
    };
    const HC = [cssRgb("--heat-min", [210, 170, 40]), cssRgb("--heat-median", [63, 185, 80]), cssRgb("--heat-max", [235, 80, 70])];  // min, median, max
    const mix = (a, b, f) => `rgb(${a.map((c, i) => Math.round(c + (b[i] - c) * f)).join(",")})`;
    const heatColor = v => {
      if (hMax <= hMin) return mix(HC[1], HC[1], 0);
      if (v < (hMin + hMed) / 2) return mix(HC[0], HC[0], 0);
      if (v > (hMed + hMax) / 2) return mix(HC[2], HC[2], 0);
      return mix(HC[1], HC[1], 0);
    };
    const days = [0, 1, 2, 3, 4, 5, 6].map(i => t(`re_wd_${i}`, ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i]));
    const heatRows = heat.map((row, wd) => `<div style="font-size:11px;color:var(--muted);">${escapeHtml(days[wd])}</div>` +
      asArray(row).map((v, h) => typeof v === "number"
        ? `<div title="${escapeHtml(`${days[wd]} ${String(h).padStart(2, "0")}:00 · ${v}/h`)}" style="height:14px;border-radius:2px;background:${heatColor(v)};"></div>`
        : `<div style="height:14px;border-radius:2px;border:1px dashed var(--signal-off);"></div>`).join("")).join("");
    const heatCard = `<div class="card">
      <h3>${escapeHtml(t("re_heatmap", "Air density: week × hour"))}</h3>
      <div style="display:grid;grid-template-columns:30px repeat(24,minmax(0,1fr));gap:2px;align-items:center;">${heatRows}</div>
      <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--muted);margin:4px 0 0 32px;"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div>
      ${heatVals.length ? `<div style="display:flex;gap:14px;flex-wrap:wrap;font-size:12px;margin-top:8px;">${[
        ["re_heat_min", "min", hMin, HC[0]], ["re_heat_median", "median", hMed, HC[1]], ["re_heat_max", "max", hMax, HC[2]]]
        .map(([k, d, v, c]) => `<span><span style="display:inline-block;width:12px;height:12px;border-radius:2px;vertical-align:-2px;background:${mix(c, c, 0)};"></span> ${escapeHtml(t(k, d))} ${Math.round(v)}/h</span>`).join("")}</div>` : ""}
      <p class="hint">${escapeHtml(t("re_heatmap_hint", "Green = quietest hour, yellow = median, red = busiest (frames per hour). Empty cells: no data yet."))}</p>
    </div>`;

    const statePill = (b) => {
      const pct = b.ratio ? Math.round(Math.abs(b.ratio - 1) * 100) : 0;
      return {
        normal: ["ok", t("re_s_normal", "as usual")],
        fewer: ["warn", t("re_s_fewer", "{pct}% fewer", {pct})],
        more: ["warn", t("re_s_more", "{pct}% more", {pct})],
        more_errors: ["bad", t("re_s_more_errors", "{pct}% more, more errors", {pct})],
        errors: ["bad", t("re_s_errors", "more errors")],
        learning: ["muted", t("re_s_learning", "collecting data")],
        silent: ["bad", t("re_s_silent", "no frames")],
      }[b.state] || ["muted", b.state];
    };
    // Per column, three colours: the strongest board green, the weakest red,
    // the rest yellow. For invalid symbols the lowest rate is the strongest.
    // Returns the cell attribute.
    const rank = (key, lowBest) => {
      const vals = asArray(x.boards).map(b => b[key]).filter(v => typeof v === "number");
      const lo = Math.min(...vals), hi = Math.max(...vals);
      return (v) => {
        if (typeof v !== "number" || vals.length < 2 || hi <= lo) return "";
        const best = lowBest ? lo : hi, worst = lowBest ? hi : lo;
        const c = v === best ? HC[0] : v === worst ? HC[2] : HC[1];
        return ` style="color:${mix(c, c, 0)};font-weight:600;"`;
      };
    };
    // Trend against the typical value for this hour and kind of day: ▲ above,
    // ▼ below. Frames: beyond ±15 %. Invalid symbols: half again or half as
    // much, and at least 0.3 points apart. Nothing until typical is known.
    const arrow = (now, typ, up, label) => (up === null) ? ""
      : ` <span title="${escapeHtml(t("re_typical", "typically {range}", {range: label}))}">${up ? "▲" : "▼"}</span>`;
    const trendFrames = (b) => {
      if (typeof b.frames_h !== "number" || !b.typ) return "";
      const r = b.frames_h / b.typ;
      return arrow(b.frames_h, b.typ, r > 1.15 ? true : r < 0.85 ? false : null, `${b.typ}/h`);
    };
    const trendSym = (b) => {
      const v = b.sym_pct, ty = b.sym_typ_pct;
      if (typeof v !== "number" || typeof ty !== "number" || b.state === "learning") return "";
      const far = Math.abs(v - ty) >= 0.3;
      return arrow(v, ty, far && v > ty * 1.5 ? true : far && v < ty / 1.5 ? false : null, `${ty}%`);
    };
    const rkFrames = rank("frames_h", false), rkMeters = rank("meters", false), rkSym = rank("sym_pct", true);
    const diagPill = (b) => {
      const m = String(b.diag_mode || "");
      if (m === "off") return `<span class="pill warn">off</span>`;
      if (m) return `<span class="pill ok">${escapeHtml(m)}</span>`;
      return b.summaries ? `<span class="pill ok">${escapeHtml(cap(t("re_diag_on", "on")))}</span>` : `<span class="hint">—</span>`;
    };
    const diagOff = asArray(x.boards).filter(b => b.diag_mode === "off" || (!b.diag_mode && !b.summaries));
    const boardRows = asArray(x.boards).map(b => {
      const p = statePill(b);
      return `<tr>
        <td>${escapeHtml(b.name)}${listenModeBands(b.listen_mode) ? ` <span class="hint">· ${escapeHtml(listenModeBands(b.listen_mode))}</span>` : ""}</td>
        <td${rkFrames(b.frames_h)}>${escapeHtml(fmt(b.frames_h))}${trendFrames(b)}${b.typ !== null && b.typ !== undefined ? ` <span class="hint">/ ${escapeHtml(String(b.typ))}</span>` : ""}</td>
        <td${rkMeters(b.meters)}>${escapeHtml(fmt(b.meters))}</td>
        <td${rkSym(b.sym_pct)}>${escapeHtml(b.sym_pct === null || b.sym_pct === undefined ? "—" : `${b.sym_pct}%`)}${trendSym(b)}</td>
        <td>${diagPill(b)}</td>
        <td><span class="pill ${p[0]}">${escapeHtml(cap(p[1]))}</span></td>
      </tr>`;
    }).join("");
    const boardsCard = `<div class="card">
      <h3>${escapeHtml(t("re_boards", "Boards: now against typical for this time"))}</h3>
      <div class="table-wrap"><table>
        <thead><tr><th>${escapeHtml(t("re_col_board", "Board"))}</th><th>${escapeHtml(t("re_col_frames", "Frames/h"))}</th>
          <th>${escapeHtml(t("re_col_meters", "Meters"))}</th><th>${escapeHtml(t("re_col_sym", "Invalid symbols"))}</th>
          <th>diagnostic_mode</th><th>${escapeHtml(t("re_col_state", "State"))}</th></tr></thead>
        <tbody>${boardRows}</tbody></table></div>
      ${diagOff.length ? `<p class="hint">${escapeHtml(t("re_diag_off_hint", "{boards}: diagnostic_mode is off, so no 60 s summaries: no invalid-symbol rate and no collisions or interference verdict. Frames, meters, the map and far meters still work. To get it, set diagnostic_mode: normal in the board's YAML.", {boards: diagOff.map(b => b.name).join(", ")}))}</p>` : ""}
      ${asArray(x.boards).length > 1 ? `<p class="hint">${escapeHtml(t("re_boards_hint", "A change on one board points at that board (antenna, placement, configuration). On all boards at once, at the air."))}</p>` : ""}
    </div>`;

    const far = asArray(x.far);
    const farPeak = Math.max(1, ...far.filter(v => typeof v === "number"));
    const best = reHours(x.far_best);
    const farCard = `<div class="card">
      <h3>${escapeHtml(t("re_far", "When far meters can be heard"))}</h3>
      <p class="hint" style="margin:0 0 8px;">${escapeHtml(t("re_far_hint", "Each bar is one hour of the day: how many weak frames (-90 dBm or weaker) a board hears in it, on average. Weak frames come from far meters, so a taller bar means more far meters on air at that hour. Bright bars: the best hours."))}</p>
      <div style="display:flex;gap:6px;">
        <div style="display:flex;flex-direction:column;justify-content:space-between;font-size:11px;color:var(--muted);height:80px;text-align:right;min-width:34px;">
          <span>${escapeHtml(String(Math.round(farPeak)))}/h</span><span>0</span></div>
        <div style="flex:1;min-width:0;">
          <div style="display:flex;align-items:flex-end;gap:2px;height:80px;border-bottom:1px solid var(--border-rail);">${far.map((v, h) =>
            `<div title="${escapeHtml(`${String(h).padStart(2, "0")}:00–${String((h + 1) % 24).padStart(2, "0")}:00 · ${v === null ? "—" : v}/h`)}" style="flex:1;border-radius:2px 2px 0 0;background:${typeof v !== "number" ? "transparent" : v >= 0.7 * farPeak ? "var(--status-ok-flow)" : "var(--bar-far-dim)"};height:${typeof v === "number" ? Math.max(2, Math.round(78 * v / farPeak)) : 0}px;"></div>`).join("")}</div>
          <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--muted);margin-top:4px;">${[0, 3, 6, 9, 12, 15, 18, 21].map((h) => `<span>${String(h).padStart(2, "0")}</span>`).join("")}<span>24</span></div>
        </div>
      </div>
      ${best ? `<p>${escapeHtml(t("re_far_best", "Best: {day} {range}. Looking for a far meter? Leave the search running then.", {day: dayType, range: best}))}</p>`
        : `<p class="hint">${escapeHtml(t("re_far_pending", "No full hours stored yet. The chart fills in hour by hour."))}</p>`}
    </div>`;

    return `<div class="re-page">
      ${titleCard}
      ${top}${heatCard}${boardsCard}${farCard}
    </div>`;
  }

  async function loadDrivers(force = false) {
    if (state.xdrvLoading) return;
    if (state.xdrv && !force) return;
    state.xdrvLoading = true;
    try {
      const response = await fetch("api/drivers", {cache: "no-store"});
      state.xdrv = response.ok ? await response.json() : {error: true};
    } catch (_) {
      state.xdrv = {error: true};
    } finally {
      state.xdrvLoading = false;
      render();
    }
  }

  // Why a file was refused, in the user's words; the code itself as a fallback.
  function xdrvReason(code) {
    const c = String(code || "");
    if (!c) return "";
    return t(`xdrv_reason_${c}`, c);
  }

  function driversPage() {
    const x = state.xdrv || {};
    if (x.error) {
      return `<div class="card"><p>${escapeHtml(t("xdrv_load_failed", "Could not load the external drivers."))}</p></div>`;
    }
    const files = asArray(x.files);
    const inst = x.instance || {};
    const instState = String(inst.state || "");
    const instPill = {
      running: ["ok", t("xdrv_inst_running", "Running")],
      exited: ["warn", t("xdrv_inst_exited", "Restarting")],
      crash_loop: ["bad", t("xdrv_inst_crash_loop", "Stopped after repeated crashes")],
      no_meters: ["muted", t("xdrv_inst_no_meters", "Not started: no meter uses an external driver")],
      disabled: ["muted", t("xdrv_inst_disabled", "Off")],
    }[instState] || ["muted", t("xdrv_inst_unknown", "Not started yet")];
    const missing = Object.entries(x.missing || {});
    const rows = files.map(f => {
      const status = f.ok === null || f.ok === undefined
        ? `<span class="pill muted">${escapeHtml(t("xdrv_status_pending", "Checked at the next reload"))}</span>`
        : f.ok
          ? `<span class="pill ok">${escapeHtml(t("xdrv_status_ok", "Accepted"))}</span>`
          : `<span class="pill bad">${escapeHtml(t("xdrv_status_rejected", "Rejected"))}</span><div class="hint">${escapeHtml(xdrvReason(f.reason))}</div>`;
      const replaces = asArray(f.replaces).length
        ? `<div class="hint">${escapeHtml(t("xdrv_replaces", "Takes over telegrams of the built-in driver: {drivers}", {drivers: f.replaces.join(", ")}))}</div>`
        : "";
      const meters = asArray(f.meters).length
        ? f.meters.map(m => escapeHtml(m)).join("<br>")
        : `<span class="hint">${escapeHtml(t("xdrv_no_meters", "none"))}</span>`;
      return `<tr>
        <td><code>${escapeHtml(f.name)}</code>${replaces}</td>
        <td>${f.nda
          ? `<span class="pill warn">${escapeHtml(t("xdrv_nda", "NDA - not in backups"))}</span>`
          : `<span class="pill muted">${escapeHtml(t("xdrv_not_nda", "In backups"))}</span>`}</td>
        <td>${status}</td>
        <td>${meters}</td>
        <td><button class="btn danger" data-action="xdrv-delete" data-name="${escapeHtml(f.name)}"${state.xdrvBusy ? " disabled" : ""}>${escapeHtml(t("xdrv_delete", "Remove"))}</button></td>
      </tr>`;
    }).join("");
    return `<div class="xdrv-page">
      <div class="card banner-untested">
        <h2>${escapeHtml(t("xdrv_title", "External drivers (.xmq)"))}</h2>
        <p><strong>${escapeHtml(t("xdrv_responsibility", "The add-on's support ends at this tab. An external driver is your own file: you know what it does and you take responsibility for it. Problems with decoding through it are not add-on bugs."))}</strong></p>
        <p class="hint">${escapeHtml(t("xdrv_how", "Every file is checked in a separate wmbusmeters process before anything uses it. Meters set to an external driver are decoded by a separate wmbusmeters instance, so a failing driver cannot stop the other meters. The driver name must start with {prefix}.", {prefix: x.prefix || "external_"}))}</p>
      </div>
      <div class="card">
        <h3>${escapeHtml(t("xdrv_upload_title", "Upload a driver"))}</h3>
        <input type="file" id="xdrv_file" accept=".xmq,text/plain">
        <label style="display:block;margin-top:8px;"><input type="checkbox" id="xdrv_not_nda"${state.xdrvNotNda ? " checked" : ""} onchange="window.__xdrvNotNda(this.checked)">
          ${escapeHtml(t("xdrv_not_nda_label", "This driver is NOT covered by an NDA (it may go into Home Assistant backups)"))}</label>
        <p class="hint">${escapeHtml(t("xdrv_nda_default", "Unchecked, the file is treated as confidential: it stays in the add-on and is left out of backups."))}</p>
        <div class="row-actions">
          <button class="btn primary" data-action="xdrv-upload"${state.xdrvBusy ? " disabled" : ""}>${escapeHtml(state.xdrvBusy ? t("xdrv_checking", "Checking...") : t("xdrv_upload", "Check and upload"))}</button>
        </div>
        <p class="hint">${escapeHtml(t("xdrv_use_hint", "Then set the meter's driver to the uploaded name (in the driver list under \"External\"). Changes apply after the pipeline reload that follows."))}</p>
      </div>
      <div class="card">
        <h3>${escapeHtml(t("xdrv_list_title", "Uploaded drivers"))}</h3>
        <p>${escapeHtml(t("xdrv_instance", "External instance"))}: <span class="pill ${instPill[0]}">${escapeHtml(instPill[1])}</span>
          ${inst.last_rc !== undefined && inst.last_rc !== 0 ? `<span class="hint">rc=${escapeHtml(String(inst.last_rc))}</span>` : ""}</p>
        ${missing.length ? `<p class="banner warn" style="margin:8px 0;">⚠ ${escapeHtml(t("xdrv_missing", "Meters set to a driver that is not uploaded (skipped): {list}", {list: missing.map(([d, m]) => `${d}: ${m.join(", ")}`).join("; ")}))}</p>` : ""}
        ${files.length ? `<div class="table-wrap"><table>
          <thead><tr>
            <th>${escapeHtml(t("xdrv_col_name", "Driver"))}</th>
            <th>${escapeHtml(t("xdrv_col_nda", "Storage"))}</th>
            <th>${escapeHtml(t("xdrv_col_status", "Check"))}</th>
            <th>${escapeHtml(t("xdrv_col_meters", "Meters"))}</th>
            <th></th>
          </tr></thead>
          <tbody>${rows}</tbody>
        </table></div>` : `<p class="hint">${escapeHtml(t("xdrv_empty", "No driver uploaded yet."))}</p>`}
      </div>
      ${files.some(f => f.ok) ? driverMatchesCard() : ""}
    </div>`;
  }

  // Meters on air an uploaded driver is for (api/drivers/matches): the mvt of
  // its detect block against each meter's latest frame. decode=1 adds a trial
  // decode (Drivers tab); decode=0 is the cheap form for the RX pills.
  async function loadDriverMatches(decode) {
    if (state.xdrvMatchesLoading) return;
    state.xdrvMatchesLoading = true;
    try {
      const response = await fetch(`api/drivers/matches?decode=${decode ? 1 : 0}`, {cache: "no-store"});
      const data = response.ok ? await response.json() : {error: true};
      if (decode) state.xdrvMatches = data;
      const ids = {};
      for (const d of asArray(data.drivers)) {
        for (const m of asArray(d.meters)) (ids[m.id] = ids[m.id] || []).push(d.name);
      }
      state.xdrvMatchIds = {at: Date.now(), ids};
    } catch (_) {
      if (decode) state.xdrvMatches = {error: true};
    } finally {
      state.xdrvMatchesLoading = false;
      render();
    }
  }

  // RX / SEARCH: refreshed at most once a minute while the tab is open.
  function ensureDriverMatchIds() {
    if (!driversTabVisible() || state.xdrvMatchesLoading) return;
    const at = state.xdrvMatchIds?.at || 0;
    if (Date.now() - at > 60000) loadDriverMatches(false);
  }

  function xdrvMatchPill(id) {
    if (!driversTabVisible()) return "";
    const names = state.xdrvMatchIds?.ids?.[id];
    if (!names || !names.length) return "";
    return `<div style="margin-top:4px;"><a class="pill warn" href="#drivers" style="text-decoration:none;" title="${escapeHtml(t("xdrv_match_pill_hint", "An uploaded external driver is for this meter - see DRIVERS"))}">${escapeHtml(t("xdrv_match_pill", "matches: {driver}", {driver: names.join(", ")}))}</a></div>`;
  }

  function driverMatchesCard() {
    const mt = state.xdrvMatches;
    const head = `<h3>${escapeHtml(t("xdrv_matches_title", "Matching meters on air"))}
      <button class="btn" style="margin-left:8px;" data-action="xdrv-matches-refresh"${state.xdrvMatchesLoading ? " disabled" : ""}>${escapeHtml(t("xdrv_matches_refresh", "Check again"))}</button></h3>
      <p class="hint">${escapeHtml(t("xdrv_matches_hint", "Meters whose latest frame has the manufacturer, version and type from the driver's detect block, each decoded on trial with the driver. Nothing running is touched."))}</p>`;
    if (!mt) {
      if (!state.xdrvMatchesLoading) loadDriverMatches(true);
      return `<div class="card">${head}<p>${escapeHtml(t("xdrv_matches_checking", "Checking the meters on air..."))}</p></div>`;
    }
    if (mt.error) {
      return `<div class="card">${head}<p>${escapeHtml(t("xdrv_load_failed", "Could not load the external drivers."))}</p></div>`;
    }
    const stateText = (m) => {
      if (m.state === "decoded") {
        return Object.entries(m.values || {}).map(([k, v]) =>
          `<div class="mono" style="font-size:12px;"><span style="color:var(--muted);">${escapeHtml(k)}</span> ${escapeHtml(String(v))}</div>`).join("");
      }
      const key = {
        no_values: ["xdrv_match_no_values", "No values: an encrypted frame without the key, or the driver does not fit its content."],
        failed: ["xdrv_match_failed", "The trial decode failed."],
        not_checked: ["xdrv_match_not_checked", "Not checked (only the first meters are decoded)."],
      }[m.state] || ["xdrv_match_not_checked", "Not checked (only the first meters are decoded)."];
      return `<span class="hint">${escapeHtml(t(key[0], key[1]))}</span>`;
    };
    const sections = asArray(mt.drivers).map(d => {
      const meters = asArray(d.meters);
      const rows = meters.map(m => {
        const cfg = m.configured;
        let action;
        if (!cfg) {
          action = `<button class="btn primary" data-action="open-add" data-id="${escapeHtml(m.id)}" data-driver="${escapeHtml(d.name)}">${escapeHtml(t("xdrv_match_add", "Add with this driver"))}</button>`;
        } else if (cfg.driver === d.name) {
          action = `<span class="pill ok">${escapeHtml(t("xdrv_match_in_use", "Uses it"))}</span>`;
        } else {
          action = `<button class="btn" data-action="open-edit-driver" data-id="${escapeHtml(m.id)}" data-driver="${escapeHtml(d.name)}">${escapeHtml(t("xdrv_match_switch", "Switch to {driver}", {driver: d.name}))}</button>`;
        }
        return `<tr>
          <td><strong>${escapeHtml(m.id)}</strong>${cfg ? `<div class="hint">${escapeHtml(cfg.name)} · ${escapeHtml(cfg.driver)}</div>` : `<div class="hint">${escapeHtml(t("xdrv_match_new", "not configured"))}</div>`}</td>
          <td class="mono" style="font-size:12px;">${escapeHtml(m.mvt)}</td>
          <td>${fmtTime(m.last_seen)}</td>
          <td>${stateText(m)}</td>
          <td>${action}</td>
        </tr>`;
      }).join("");
      return `<h4 style="margin:14px 0 6px;"><code>${escapeHtml(d.name)}</code></h4>
        ${meters.length ? `<div class="table-wrap"><table>
          <thead><tr>
            <th>ID</th>
            <th>${escapeHtml(t("xdrv_match_col_mvt", "Manufacturer, version, type"))}</th>
            <th>${escapeHtml(t("xdrv_match_col_seen", "Latest frame"))}</th>
            <th>${escapeHtml(t("xdrv_match_col_values", "Trial decode"))}</th>
            <th></th>
          </tr></thead><tbody>${rows}</tbody></table></div>`
          : `<p class="hint">${escapeHtml(t("xdrv_match_none", "No meter with this data is heard now ({mvts}). Some meters fall silent at night and at weekends.", {mvts: asArray(d.mvts).join("; ")}))}</p>`}`;
    }).join("");
    return `<div class="card">${head}${sections || `<p class="hint">${escapeHtml(t("xdrv_empty", "No driver uploaded yet."))}</p>`}</div>`;
  }

  // The checkbox lives in state: a live render rebuilds the page from it, and
  // morphdom would otherwise put an unfocused checkbox back to unchecked.
  window.__xdrvNotNda = (checked) => { state.xdrvNotNda = Boolean(checked); };

  async function postDrivers(endpoint, payload) {
    const response = await fetch(`api/drivers/${endpoint}`, {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify(payload || {}),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result.ok === false) {
      throw new Error(xdrvReason(result.reason) || `HTTP ${response.status}`);
    }
    return result;
  }

  async function loadMbus(force = false) {
    if (state.mbusLoading) return;
    if (state.mbus && !force) return;
    state.mbusLoading = true;
    try {
      // Device nodes can appear after the add-on and WebUI have started.
      // Never reuse a cached response here: otherwise a newly attached USB
      // adapter remains invisible until the user performs Ctrl+F5.
      const response = await fetch("api/mbus", {cache: "no-store"});
      state.mbus = await response.json();
      ensureDriverCatalog();
    } catch (_) {
      state.mbus = {error: true};
    } finally {
      state.mbusLoading = false;
      render();
    }
  }

  async function refreshMbusDevices() {
    if (state.mbusLoading || state.route !== "mbus" || !state.mbus) return;
    state.mbusLoading = true;
    try {
      const response = await fetch("api/mbus", {cache: "no-store"});
      const fresh = await response.json();
      // Refresh only live discovery/runtime fields. Keeping the form values
      // from state prevents a background USB refresh from discarding edits the
      // user has not saved yet.
      state.mbus.devices = asArray(fresh.devices);
      state.mbus.access = fresh.access || {};
      state.mbus.runtime = fresh.runtime || {};
    } catch (_) {
      // A transient refresh failure must not replace a usable form with an
      // error page. The next tick or tab entry retries automatically.
    } finally {
      state.mbusLoading = false;
      render();
    }
  }

  // Fetched separately from /api/mbus and only on demand: the log is the one
  // part of this tab that keeps growing, and nobody needs it re-sent with every
  // panel refresh.
  async function loadMbusConsole() {
    try {
      const response = await fetch("api/mbus/console?limit=200");
      const data = await response.json();
      state.mbusConsole = {lines: asArray(data.lines)};
    } catch (_) {
      state.mbusConsole = {lines: []};
    }
    render();
  }

  // M-Bus form sinks: edits go to state, not the DOM - the same rule __cfgSet
  // follows, and for the same reason. refreshMbusDevices() re-renders this tab
  // every 5 s, and morphdom rewrites the value of every input that is not the
  // focused one, so a row that was edited and then left alone was silently
  // reverted to the last saved entry.
  window.__mbusMeterSet = function (index, field, value) {
    const meters = asArray(state.mbus && state.mbus.meters);
    if (!meters[index]) return;
    meters[index][field] = String(value == null ? "" : value);
  };

  // The driver <select>: a pick is stored at once; "Other…" swaps the cell
  // for a text field (one render, on change - not per keystroke).
  window.__mbusTypePick = function (index, value) {
    const meters = asArray(state.mbus && state.mbus.meters);
    if (!meters[index]) return;
    if (value === "__other__") {
      state.mbus.meters = mbusMetersFromForm();
      state.mbus.meters[index].type = "";
      state.mbus.meters[index].typeCustom = true;
      render();
      return;
    }
    meters[index].type = String(value || "auto");
  };

  // The address decides whether "Poll once" and "Detect driver" are enabled, so
  // unlike the other fields it needs a render to take effect. On change, not on
  // input: this file's rule is no render() per keystroke, and change fires when
  // the field is left - focus has moved by then, so nothing is dropped.
  window.__mbusAddressCommit = function () {
    render();
  };

  // The scan range inputs render from state.mbusScan, so without a sink they
  // were rewritten by morphdom on the next 5 s refresh - the same way the meter
  // rows were before __mbusMeterSet. It matters more here: a full sweep is a
  // range somebody types once and then watches for minutes.
  window.__mbusScanRangeSet = function (which, value) {
    if (!state.mbusScan) state.mbusScan = {};
    const n = Number(value);
    state.mbusScan[which] = Number.isFinite(n) ? n : 0;
  };

  window.__mbusPollIntervalSet = function (value) {
    if (state.mbus) state.mbus.poll_interval = String(value == null ? "" : value);
  };

  // The row inputs cover four fields. Everything else an entry can carry - key,
  // type_other, calculated_fields, static_fields - has no widget in this table,
  // so it is carried over from the loaded entry at the same index. Without that
  // carry-over every "Save meters" posted a row without those fields and
  // mbus_save_meters() rebuilds the meter from the payload alone: an AES key and
  // both field lists set on the add-on Configuration page were silently dropped.
  // Spread rather than a second whitelist - an explicit list is what caused this
  // in the first place, and it would go stale again the next time mbus_meters
  // grows a field. Index alignment holds because the rows, their data-i and
  // state.mbus.meters are all produced from the same array.
  function mbusMetersFromForm() {
    const loaded = asArray(state.mbus?.meters);
    return Array.from(document.querySelectorAll(".mbus-m-name")).map((input, index) => {
      const row = {
        ...loaded[index],
        id: input.value.trim(),
        address: (document.querySelector(`.mbus-m-addr[data-i="${index}"]`)?.value || "").trim(),
        type: (document.querySelector(`.mbus-m-type[data-i="${index}"]`)?.value || "auto").trim() || "auto",
        poll_interval: (document.querySelector(`.mbus-m-poll[data-i="${index}"]`)?.value || "").trim(),
      };
      delete row.typeCustom;  // a form flag, never saved
      return row;
    });
  }

  // The driver column. A <datalist> did not work here: the browser offers
  // only the entries that match the text already in the field (with "auto"
  // in it, nothing else), and a pick from its popup was lost when the 5 s
  // refresh re-rendered the tab. A <select> holds every driver of the
  // catalog shipped with this image whatever the field holds; "Other…"
  // turns the cell into a text field for a driver it does not list, and a
  // saved name the catalog does not know opens as that text field.
  function mbusDriverNames() {
    const names = ["auto"];
    for (const d of state.drivers || []) {
      const name = String(d.driver || "").trim();
      if (name && !names.some(n => n.toLowerCase() === name.toLowerCase())) names.push(name);
    }
    return names;
  }

  function mbusDriverField(index, m) {
    const value = String(m.type || "auto").trim() || "auto";
    const names = mbusDriverNames();
    const known = names.some(n => n.toLowerCase() === value.toLowerCase());
    const hint = escapeHtml(t("mbus_driver_picker_hint", "Choose a driver shipped with this add-on, leave auto, or type a custom driver name."));
    if (m.typeCustom || (!known && state.drivers && state.drivers.length)) {
      return `<input type="text" class="mbus-m-type" data-i="${index}" value="${escapeHtml(m.typeCustom ? (m.type || "") : value)}"
                placeholder="${escapeHtml(t("mbus_driver_custom_placeholder", "driver name"))}" title="${hint}"
                oninput="window.__mbusMeterSet(${index}, 'type', this.value)">`;
    }
    const types = {};
    const old = new Set();
    for (const d of state.drivers || []) {
      const name = String(d.driver || "").trim().toLowerCase();
      if (name && !(name in types)) types[name] = String(d.type || "");
      if (name && d.replaced_by) old.add(name);
    }
    // Catalog not loaded yet: keep the saved name selectable, never turn it into "auto".
    if (!known) names.push(value);
    const options = names.filter(n => !old.has(n.toLowerCase())).map(n => {
      const type = types[n.toLowerCase()];
      return `<option value="${escapeHtml(n)}"${n.toLowerCase() === value.toLowerCase() ? " selected" : ""}>${
        escapeHtml(type ? `${n} — ${type}` : n)}</option>`;
    }).join("");
    return `<select class="mbus-m-type" data-i="${index}" title="${hint}"
              onchange="window.__mbusTypePick(${index}, this.value)">${options}
              ${oldDriversOptgroup(value)}
              <option value="__other__">${escapeHtml(t("mbus_driver_other", "Other…"))}</option></select>`;
  }

  function mbusAccessBanner(mbus) {
    const access = mbus.access || {};
    // The gate is NOT "no ports listed": Supervisor bind-mounts the host's
    // whole /dev into every add-on, so ports show up even without uart:true.
    // Only a failed open on the port the user picked proves anything.
    if (access.openable === "denied") {
      const key = access.mode === "addon" ? "mbus_no_access_addon" : "mbus_no_access_docker";
      return `<div class="banner banner-warn">${escapeHtml(t(key,
        access.mode === "addon"
          ? "Reinstall the add-on — this version maps serial ports."
          : "Add devices: /dev/serial/by-id/… to your compose file and recreate the container."))}</div>`;
    }
    if (access.openable === "device_missing") {
      return `<div class="banner banner-warn">${escapeHtml(t("mbus_device_missing",
        "The configured port no longer exists."))}</div>`;
    }
    if (access.openable === "busy_or_error") {
      return `<div class="banner banner-warn">${escapeHtml(t("mbus_device_busy",
        "The port exists but cannot be opened — another program may be using it."))}</div>`;
    }
    return "";
  }

  // Bus health. Access ("can the port be opened") is answered by the banner
  // above; this answers the other half, which only the bridge can know: does
  // anything on the wire actually reply, and when it does not, which of the
  // several causes is it. They share one symptom - nothing arrives - and the
  // decoder names the cause only in its own log, which is why the state is
  // carried out through status_mbus.json rather than inferred here.
  const MBUS_HEALTH = {
    ok:               {cls: "ok",    key: "mbus_health_ok"},
    partial:          {cls: "warn",  key: "mbus_health_partial"},
    starting:         {cls: "muted", key: "mbus_health_starting"},
    disabled:         {cls: "muted", key: "mbus_health_disabled"},
    unknown:          {cls: "muted", key: "mbus_health_unknown"},
    not_configured:   {cls: "warn",  key: "mbus_health_not_configured"},
    no_meters:        {cls: "warn",  key: "mbus_health_no_meters"},
    no_reply:         {cls: "warn",  key: "mbus_health_no_reply"},
    damaged_frames:   {cls: "warn",  key: "mbus_health_damaged"},
    not_mbus_traffic: {cls: "bad",   key: "mbus_health_not_mbus"},
    bus_down:         {cls: "bad",   key: "mbus_health_bus_down"},
    device_missing:   {cls: "bad",   key: "mbus_health_device_missing"},
    identity_changed: {cls: "bad",   key: "mbus_health_identity_changed"},
  };

  function mbusMeterAge(epoch) {
    const ts = Number(epoch);
    if (!ts) return t("mbus_never_answered", "never answered");
    const age = Math.max(0, Math.floor(Date.now() / 1000) - ts);
    return t("mbus_answered_ago", "last answered {age} ago").replace("{age}", fmtInterval(age));
  }

  function mbusHealthCard(mbus) {
    const rt = mbus.runtime || {};
    const state_ = String(rt.state || "unknown");
    const meta = MBUS_HEALTH[state_] || MBUS_HEALTH.unknown;
    // Every configured meter, not only those that answered: a silent one is
    // what this card is for. Its last silence comes from the decoder's
    // "(meter) <name> <address> did not send a response!".
    const configured = asArray(mbus.meters).map((m) => String((m && m.id) || "").trim()).filter(Boolean);
    const names = Array.from(new Set([...configured, ...Object.keys(rt.meters || {})]));
    // Only worth showing once the engine is on: with polling off the state is
    // "disabled" and the whole card would be a row of dashes.
    if (!mbus.enabled && state_ !== "identity_changed") return "";

    const rows = names.sort().map((name) => {
      const m = (rt.meters || {})[name] || {};
      const okAt = Number(m.last_ok_epoch || 0);
      const silentAt = Number(m.last_silent_epoch || 0);
      const clash = m.clash_with
        ? ` <span class="pill bad"><span class="dot"></span>${escapeHtml(
            t("mbus_clash", "answered with two different ids ({other})").replace("{other}", m.clash_with))}</span>`
        : "";
      const silent = silentAt > okAt
        ? ` <span class="pill warn"><span class="dot"></span>${escapeHtml(
            t("mbus_silent_ago", "no answer for {age}").replace(
              "{age}", fmtInterval(Math.max(0, Math.floor(Date.now() / 1000) - silentAt))))}</span>`
        : "";
      return `<div class="mbus-meter-state">
        <span class="name">${escapeHtml(name)}</span>
        <span class="detail">${escapeHtml(m.id ? `id ${m.id} · ` : "")}${escapeHtml(mbusMeterAge(okAt))}</span>
        ${silent}${clash}
      </div>`;
    }).join("");

    // Every state carries a one-line explanation; an empty string means the
    // state label already says everything and the paragraph is dropped rather
    // than rendered blank.
    const hint = t(meta.key + "_hint", "");
    const skipped = Number(rt.meters_skipped || 0);
    const skippedNote = skipped > 0
      ? `<p class="hint">${escapeHtml(
          t("mbus_meters_skipped", "{n} configured entr(ies) were rejected and are not polled — see the log.")
            .replace("{n}", String(skipped)))}</p>`
      : "";

    return `
      <div class="card">
        <h2>${escapeHtml(t("mbus_health_title", "Bus status"))}</h2>
        <div class="mbus-health-head">
          <span class="pill ${meta.cls}"><span class="dot"></span>${escapeHtml(t(meta.key, state_))}</span>
          <span class="detail">${escapeHtml(t("mbus_health_meters", "{n} meter(s) polled")
            .replace("{n}", String(rt.meters_configured || 0)))}</span>
        </div>
        ${hint ? `<p class="hint">${escapeHtml(hint)}</p>` : ""}
        ${skippedNote}
        ${rows}
      </div>`;
  }

  // Address scan. This is the wired equivalent of the candidate list, which on
  // a cable does not exist: nothing on a bus transmits on its own, so the only
  // way to learn an address is to ask for it. It therefore TRANSMITS, which is
  // why it never starts by itself, is capped per run, and is refused while the
  // engine holds the bus.
  function mbusScanCard(mbus) {
    const scan = state.mbusScan || {};
    const labels = {
      not_requested: t("mbus_scan_data_not_requested", "no data request"),
      no_reply: t("mbus_scan_data_no_reply", "no data reply"),
      ack: t("mbus_scan_data_ack", "ACK only"),
      frame_short: t("mbus_scan_data_short", "short frame"),
      frame_long: t("mbus_scan_data_long", "valid long frame"),
      not_mbus: t("mbus_scan_data_foreign", "foreign/non-M-Bus data"),
      checksum: t("mbus_scan_data_checksum", "bad checksum"),
      incomplete: t("mbus_scan_data_incomplete", "incomplete frame"),
      multiple: t("mbus_scan_data_multiple", "multiple/colliding frames"),
    };
    const rows = (scan.results || scan.found || []).map((f) => `
      <div class="mbus-meter-state">
        <span class="name">p${f.address}</span>
        <span class="detail">${escapeHtml(f.answered ? t("mbus_scan_answered", "present") : t("mbus_scan_silent", "no response"))} · ${escapeHtml(labels[f.data_state] || f.data_state || "")}${f.hex ? ` · <code>${escapeHtml(f.hex.slice(0, 24))}</code>` : ""}</span>
        ${f.answered ? `<button class="btn" data-action="mbus-scan-add" data-addr="${f.address}">${escapeHtml(t("mbus_scan_add", "Add"))}</button>` : ""}
      </div>`).join("");
    // While the sweep runs, say how far it has got: a full range is minutes of
    // work and a bare "Scanning..." gives the reader no way to tell progress
    // from a hang.
    const progress = scan.running
      ? `<p class="hint">${escapeHtml(
          t("mbus_scan_progress", "Scanning p{at} of p{to}… {n} answered so far.")
            .replace("{at}", String(scan.at ?? scan.from ?? 0))
            .replace("{to}", String(scan.to ?? 0))
            .replace("{n}", String((scan.found || []).length)))}</p>`
      : "";
    const summary = scan.done
      ? `<p class="hint">${escapeHtml(
          (scan.cancelled
            ? t("mbus_scan_summary_cancelled", "Stopped after p{first}–p{last}: {n} answered.")
            : t("mbus_scan_summary", "Scanned p{first}–p{last}: {n} answered."))
            .replace("{first}", String(scan.first))
            .replace("{last}", String(scan.last))
            .replace("{n}", String((scan.found || []).length)))}</p>`
      : "";
    return `
      <div class="mbus-scan-section">
        <p class="hint">${escapeHtml(t("mbus_scan_hint", "The diagnostic scan checks whether each address acknowledges and immediately requests its data. It never starts on its own. Valid primaries are p0–p250; p0 is where a meter answers until it is given an address."))}</p>
        <div class="mbus-scan-controls">
          <label>${escapeHtml(t("mbus_scan_from", "From"))}
            <input type="number" id="mbus_scan_first" min="0" max="250" value="${escapeHtml(String(scan.nextFirst ?? 0))}"
                   oninput="window.__mbusScanRangeSet('nextFirst', this.value)">
          </label>
          <label>${escapeHtml(t("mbus_scan_to", "To"))}
            <input type="number" id="mbus_scan_last" min="0" max="250" value="${escapeHtml(String(scan.nextLast ?? 31))}"
                   oninput="window.__mbusScanRangeSet('nextLast', this.value)">
          </label>
        </div>
        <div class="row-actions">
          <button class="btn primary" data-action="mbus-scan"${mbus.enabled || scan.running ? " disabled" : ""}>${escapeHtml(
            scan.running ? t("mbus_scan_running", "Scanning…") : t("mbus_scan_button", "Scan this range"))}</button>
          ${scan.running ? `<button class="btn" data-action="mbus-scan-cancel"${scan.cancel ? " disabled" : ""}>${escapeHtml(
            scan.cancel ? t("mbus_scan_stopping", "Stopping…") : t("mbus_scan_stop", "Stop"))}</button>` : ""}
        </div>
        ${progress}
        ${mbus.enabled ? `<p class="hint">${escapeHtml(t("mbus_engine_holds_bus", "Turn polling off first — it is the bus master."))}</p>` : ""}
        ${summary}
        ${rows}
      </div>`;
  }

  // Read-only console. A writable terminal would mean sending arbitrary bytes
  // into somebody's metering hardware; watching the stream is what actually
  // answers "why is this address silent" and "is this even M-Bus".
  const MBUS_LINE_CLASS = {
    frame: "ok",
    telegram: "ok",
    not_mbus: "bad",
    bus_down: "bad",
    checksum: "warn",
    no_reply: "warn",
    info: "muted",
  };

  function mbusConsoleCard() {
    const con = state.mbusConsole || {};
    const lines = con.lines || [];
    // Reading number of the previous line, so a change of number can be drawn
    // as the boundary between one reading and the next. null until the first
    // stamped line: no rule above the top of the log.
    let prevSeq = null;
    const body = lines.length
      ? lines.map((l) => {
          // The shape outranks the line kind. A logged frame is kind "frame"
          // whatever it contains, so colouring by kind alone painted a reply
          // that is not M-Bus at all the same green as a good telegram.
          const cls = l.shape === "not_mbus" ? "bad" : (MBUS_LINE_CLASS[l.kind] || "muted");
          const shape = l.shape ? ` [${l.shape}]` : "";
          const sep = (l.seq && prevSeq !== null && l.seq !== prevSeq)
            ? `<div class="mbus-console-sep"></div>`
            : "";
          if (l.seq) prevSeq = l.seq;
          // Absent on a log written by an older build, which then renders
          // exactly as it did before - one continuous block, no gutter.
          const meta = l.ts
            ? `<span class="mbus-console-time">${escapeHtml(l.ts)}</span><span class="mbus-console-seq">#${escapeHtml(l.seq)}</span>`
            : "";
          return `${sep}<div class="mbus-console-line ${cls}">${meta}<span>${escapeHtml(l.text + shape)}</span></div>`;
        }).join("")
      : `<div class="mbus-console-line muted">${escapeHtml(t("mbus_console_empty", "Nothing logged yet. The stream fills once polling runs; turn on logtelegrams to see the raw frames."))}</div>`;
    // Only shown when the classifier actually saw foreign bytes — offered as
    // the likely reading of the stream, not asserted as a diagnosis.
    const foreign = lines.some((l) => l.kind === "not_mbus" || l.shape === "not_mbus");
    return `
      <div class="card mbus-console-card">
        <h2>${escapeHtml(t("mbus_console_title", "Bus console"))}</h2>
        <p class="hint">${escapeHtml(t("mbus_console_hint", "Read-only. Frame shapes: 68 LL LL 68 is a long frame, 10 a short one, E5 a bare acknowledgement."))}</p>
        <div class="row-actions">
          <button class="btn" data-action="mbus-console-refresh">${escapeHtml(t("mbus_console_refresh", "Refresh"))}</button>
        </div>
        ${foreign ? `<p class="hint">${escapeHtml(t("mbus_console_foreign", "Bytes are arriving that are not shaped like M-Bus frames. Electricity meters usually speak DLMS/COSEM, which this add-on does not decode."))}</p>` : ""}
        <div class="mbus-console">${body}</div>
      </div>`;
  }

  function mbusDeviceOption(dev, current) {
    const warnKeys = {
      esp_native_usb: "mbus_warn_esp",
      zigbee_coordinator: "mbus_warn_zigbee",
      wmbus_radio: "mbus_warn_radio",
      rtl_sdr: "mbus_warn_sdr",
      dvbt_tuner: "mbus_warn_dvbt",
    };
    const notes = [];
    if (dev.warning && warnKeys[dev.warning]) notes.push(t(warnKeys[dev.warning], dev.warning));
    if (dev.by_id_ambiguous) notes.push(t("mbus_path_ambiguous", "identical twin device — using the socket path"));
    if (dev.kind === "onboard") notes.push(t("mbus_onboard_port", "motherboard port"));
    const suffix = notes.length ? ` — ${notes.join("; ")}` : "";
    const selected = dev.path === current ? " selected" : "";
    return `<option value="${escapeHtml(dev.path)}"${selected}>${escapeHtml(dev.path + suffix)}</option>`;
  }

  function mbusPage() {
    const mbus = state.mbus || {};
    if (mbus.error) {
      return `<div class="card"><p>${escapeHtml(t("mbus_load_failed", "Could not load M-Bus data."))}</p></div>`;
    }
    const devices = asArray(mbus.devices);
    const usb = devices.filter((d) => d.kind === "usb");
    const onboard = devices.filter((d) => d.kind !== "usb");
    const ordered = usb.concat(onboard);
    const meters = asArray(mbus.meters);
    const probe = state.mbusProbe || null;
    const probeKeys = {
      bus_silent: "mbus_probe_silent",
      bus_alive_clean: "mbus_probe_alive",
      bus_alive_garbled: "mbus_probe_garbled",
      device_missing: "mbus_device_missing",
      denied: "mbus_probe_denied",
      busy_or_error: "mbus_device_busy",
    };

    // The page as the order you set a bus up in: port -> mode -> find
    // meters -> meters -> operation, each step a block with its state, joined
    // by a line like the Panel flow. Polling on = the add-on is the bus master
    // and the tools (scan, poll once, detect driver) are refused, so the mode
    // sits right after the port instead of at the bottom.
    const on = !!mbus.enabled;
    const hasPort = !!String(mbus.device || "").trim();
    const scan = state.mbusScan || {};
    const opened = state.mbusStepOpen || {};
    const isOpen = (k, dflt) => (k in opened ? !!opened[k] : dflt);
    const runState = String((mbus.runtime || {}).state || "unknown");
    const runMeta = on ? (MBUS_HEALTH[runState] || MBUS_HEALTH.unknown) : MBUS_HEALTH.disabled;
    const C = {done: "var(--mbus-step-done)", active: "var(--mbus-step-active)", locked: "var(--mbus-step-locked)", warn: "var(--mbus-step-warn)"};
    const step = (n, k, st, title, pill, body, dflt) => {
      const open = isOpen(k, dflt);
      return `<div class="mbus-step mbus-step-${st}" style="--c:${C[st]}">
        <div class="mbus-step-num">${st === "done" ? "✓" : n}</div>
        <div class="mbus-step-box">
          <button type="button" class="mbus-step-head" data-action="mbus-step-toggle" data-step="${k}" data-open="${open ? 1 : 0}">
            <span class="mbus-step-title">${n}. ${escapeHtml(title)}</span>
            ${pill ? `<span class="mbus-step-pill">${escapeHtml(pill)}</span>` : ""}
            <span class="mbus-step-chev">${open ? "▴" : "▾"}</span>
          </button>
          ${open ? `<div class="mbus-step-body">${body}</div>` : ""}
        </div>
      </div>`;
    };
    const rail = `<div class="mbus-rail"><span></span></div>`;
    const lockedNote = (txt, btn) => `<div class="mbus-lock-note">${escapeHtml(txt)}${btn || ""}</div>`;
    const toConfigBtn = ` <button class="btn" data-action="mbus-engine-set" data-on="0">${escapeHtml(t("mbus_to_config", "Switch to configuration"))}</button>`;

    // 1. Port
    const portBody = `
        <p class="hint">${escapeHtml(t("mbus_port_hint", "The add-on never scans ports — probing transmits frames and can disrupt a Zigbee coordinator."))}</p>
        <div class="mbus-port-grid">
          <label>${escapeHtml(t("mbus_device_label", "Device"))}
            <select id="mbus_device">
              <option value="">${escapeHtml(t("mbus_device_none", "— not selected —"))}</option>
              ${ordered.map((d) => mbusDeviceOption(d, mbus.device)).join("")}
            </select>
          </label>
          <label>${escapeHtml(t("mbus_alias_label", "Bus alias"))}
            <input type="text" id="mbus_bus_alias" value="${escapeHtml(mbus.bus_alias || "MAIN")}">
          </label>
          <label>${escapeHtml(t("mbus_baud_label", "Baud rate"))}
            <select id="mbus_baudrate">
              ${["300", "600", "1200", "2400", "4800", "9600"].map((b) =>
                `<option value="${b}"${String(mbus.baudrate) === b ? " selected" : ""}>${b}</option>`).join("")}
            </select>
          </label>
          <label>${escapeHtml(t("mbus_parity_note", "Parity is fixed at EVEN — the decoder forces it for M-Bus."))}
            <span class="mbus-readonly-field">EVEN</span>
          </label>
        </div>
        <p><label><input type="checkbox" id="mbus_donotprobe_all"${mbus.donotprobe_all ? " checked" : ""}>
          ${escapeHtml(t("mbus_donotprobe_label", "Do not probe other ports (donotprobe=all)"))}</label></p>
        <p class="hint">${escapeHtml(t("mbus_spec_note", "Written to the decoder as:"))}
          <code>${escapeHtml(`${mbus.bus_alias || "MAIN"}=${mbus.device || "…"}:mbus:${mbus.baudrate || "2400"}`)}</code></p>
        <div class="row-actions">
          <button class="btn primary" data-action="mbus-save-device">${escapeHtml(t("mbus_save_device", "Save port"))}</button>
          <button class="btn" data-action="mbus-probe"${on ? " disabled" : ""}>${escapeHtml(t("mbus_probe_button", "Check whether the bus is alive"))}</button>
        </div>
        ${probe ? `<p class="hint">${escapeHtml(t(probeKeys[probe.state] || "mbus_probe_unknown", probe.state))}
          ${probe.reply_hex ? `<code>${escapeHtml(probe.reply_hex.slice(0, 40))}</code>` : ""}</p>` : ""}
        <p class="hint">${escapeHtml(t("mbus_probe_hint", "The probe sends one broadcast frame (0xFE). With several meters the replies overlap and come back damaged — that is expected, not a fault."))}</p>`;
    const portPill = hasPort
      ? `${mbus.device} · ${mbus.baudrate || "2400"} · ${mbus.bus_alias || "MAIN"}`
      : t("mbus_pill_no_port", "not saved");

    // 2. Mode
    const modeBody = `
        <div class="mbus-mode">
          <div class="mbus-mode-tile${on ? "" : " current"}" style="--c:${C.active}">
            <strong>${escapeHtml(t("mbus_mode_config", "Configuration"))}</strong>
            <span>${escapeHtml(t("mbus_engine_off_body", "Keep it off while probing, scanning or using Poll once. Those actions are blocked while the engine is the bus master."))}</span>
            ${on ? `<button class="btn" data-action="mbus-engine-set" data-on="0">${escapeHtml(t("mbus_to_config", "Switch to configuration"))}</button>` : ""}
          </div>
          <div class="mbus-mode-tile${on ? " current" : ""}" style="--c:${C.done}">
            <strong>${escapeHtml(t("mbus_mode_work", "Operation"))}</strong>
            <span>${escapeHtml(t("mbus_engine_on_body", "After saving the port and at least one meter, turn the engine on. It polls meters continuously and publishes their readings."))}</span>
          </div>
        </div>
        <p class="hint">${escapeHtml(t("mbus_mode_note", "Switching reloads only the polling engine, no add-on restart: it stops or starts within a few seconds. Turn polling on in step 5."))}
          ${escapeHtml(t("mbus_engine_hint", "This controls only wired M-Bus. The radio path is never stopped."))}</p>`;

    // 3. Find meters
    const found = asArray(scan.found).length;
    const findPill = scan.running ? t("mbus_scan_running", "Scanning…")
      : scan.done ? t("mbus_pill_scan", "{n} answered", {n: found}) : "";
    const findBody = on
      ? lockedNote(t("mbus_locked_work", "Polling is on, so the add-on is the bus master. Switch to configuration to scan or poll."), toConfigBtn) + mbusScanCard(mbus)
      : mbusScanCard(mbus);

    // 4. Meters
    const metersBody = `
        <div class="mbus-card-head">
          <label class="mbus-default-poll">${escapeHtml(t("mbus_poll_label", "Default poll interval"))}
            <input type="text" id="mbus_poll_interval" value="${escapeHtml(mbus.poll_interval || "15m")}"
                   oninput="window.__mbusPollIntervalSet(this.value)">
          </label>
        </div>
        <p class="hint">${escapeHtml(t("mbus_meters_hint", "Address is p0..p250 (primary) or 8 hex characters (secondary). A meter answers on p0 until it is given an address; leave one there only while it is the only unconfigured meter on the bus."))}</p>
        <div class="table-wrap"><table class="table mbus-table">
          <tr><th>${escapeHtml(t("mbus_col_name", "Name"))}</th><th>${escapeHtml(t("mbus_col_address", "Address"))}</th>
              <th>${escapeHtml(t("mbus_col_driver", "Driver"))}</th><th>${escapeHtml(t("mbus_col_interval", "Interval"))}</th><th></th></tr>
          ${meters.map((m, index) => `
            <tr>
              <td><input type="text" class="mbus-m-name" data-i="${index}" value="${escapeHtml(m.id || "")}"
                    oninput="window.__mbusMeterSet(${index}, 'id', this.value)"></td>
              <td><input type="text" class="mbus-m-addr" data-i="${index}" value="${escapeHtml(m.address || "")}"
                    oninput="window.__mbusMeterSet(${index}, 'address', this.value)"
                    onchange="window.__mbusAddressCommit()"></td>
              <td>${mbusDriverField(index, m)}</td>
              <td><input type="text" class="mbus-m-poll" data-i="${index}" value="${escapeHtml(m.poll_interval || "")}"
                    placeholder="${escapeHtml(mbus.poll_interval || "15m")}"
                    oninput="window.__mbusMeterSet(${index}, 'poll_interval', this.value)"></td>
              <td><div class="actions"><button class="btn" data-action="mbus-poll-one" data-i="${index}"${
                    on || !/^p(?:\d|[1-9]\d|1\d\d|2[0-4]\d|250)$/.test(String(m.address || "")) ? " disabled" : ""}
                    title="${escapeHtml(on
                      ? t("mbus_engine_holds_bus", "Turn polling off first — it is the bus master.")
                      : (!/^p(?:\d|[1-9]\d|1\d\d|2[0-4]\d|250)$/.test(String(m.address || ""))
                          ? t("mbus_poll_primary_only", "Only a primary address (p0–p250) can be polled from here.")
                          : ""))}"
                  >${escapeHtml(t("mbus_poll_once", "Poll once"))}</button>
                <button class="btn" data-action="mbus-detect-driver" data-i="${index}"${
                    on || !/^p(?:\d|[1-9]\d|1\d\d|2[0-4]\d|250)$/.test(String(m.address || "")) ? " disabled" : ""}
                    title="${escapeHtml(t("mbus_detect_driver_hint", "Poll this address and ask the bundled wmbusmeters analyzer for a driver suggestion. Nothing is saved automatically."))}"
                  >${escapeHtml(t("mbus_detect_driver", "Detect driver"))}</button>
                <button class="btn danger" data-action="mbus-del-meter" data-i="${index}">${escapeHtml(t("remove", "Remove"))}</button></div></td>
            </tr>`).join("")}
        </table></div>
        <div class="row-actions">
          <button class="btn" data-action="mbus-add-meter">${escapeHtml(t("mbus_add_meter", "Add meter"))}</button>
          <button class="btn primary" data-action="mbus-save-meters">${escapeHtml(t("mbus_save_meters", "Save meters"))}</button>
        </div>
        <p class="hint">${escapeHtml(t("mbus_poll_once_diagnostic", "Poll once is diagnostic only: it shows the raw reply but does not decode it, publish it to MQTT/Home Assistant or add the meter to Pipeline."))}</p>`;

    // 5. Operation
    const canRun = hasPort && meters.length > 0;
    const runBody = on
      ? `${mbusHealthCard(mbus)}<div class="row-actions">${toConfigBtn}</div>`
      : `<p>${escapeHtml(t("mbus_run_body", "Turns polling on: the add-on polls the meters and publishes them to Home Assistant."))}</p>
         ${canRun ? "" : `<p class="hint">${escapeHtml(t("mbus_run_needs", "Needs a saved port (step 1) and at least one saved meter (step 4)."))}</p>`}
         <div class="row-actions"><button class="btn primary" data-action="mbus-engine-set" data-on="1"${canRun ? "" : " disabled"}>${escapeHtml(t("mbus_to_work", "Turn polling on"))}</button></div>`;
    const runPill = on ? t(runMeta.key, runState) : canRun ? t("mbus_pill_ready", "ready") : t("mbus_pill_waiting", "waiting for steps 1 and 4");
    const runSt = on ? (["ok"].includes(runState) ? "done" : "warn") : canRun ? "active" : "locked";

    return `<div class="mbus-page">
      <div class="card mbus-hero">
        <div>
          <h2>${escapeHtml(t("mbus_title", "M-Bus (wired)"))}</h2>
          <p>${escapeHtml(t("mbus_subtitle", "Through an M-Bus master converter on a serial port (USB / RS-232 / RS-485)."))}</p>
        </div>
        <span class="pill ${runMeta.cls}"><span class="dot"></span>${escapeHtml(t(runMeta.key, on ? runState : "Polling off"))}</span>
      </div>

      ${mbusAccessBanner(mbus)}

      <div class="mbus-steps">
        ${step(1, "port", hasPort ? "done" : "active", t("mbus_port_title", "Port"), portPill, portBody, !hasPort)}
        ${rail}
        ${step(2, "mode", on ? "done" : "active", t("mbus_step_mode", "Bus mode"),
          on ? t("mbus_mode_work", "Operation") : t("mbus_mode_config", "Configuration"), modeBody, true)}
        ${rail}
        ${step(3, "find", on ? "locked" : (scan.done && found ? "done" : "active"), t("mbus_scan_title", "Scan primary addresses"),
          findPill, findBody, !on)}
        ${rail}
        ${step(4, "meters", meters.length ? (on ? "done" : "active") : "active", t("mbus_meters_title", "Meters on the bus"),
          t("mbus_pill_meters", "{n} meter(s)", {n: meters.length}), metersBody, !on || !meters.length)}
        ${rail}
        ${step(5, "run", runSt, t("mbus_step_run", "Polling"), runPill, runBody, true)}
        ${on ? `${rail}<a class="mbus-step-end" href="#dashboard">${escapeHtml(t("mbus_flow_end", "Panel and Home Assistant"))} →<span>${escapeHtml(t("mbus_flow_end_body", "The wired meters show up in the Panel flow and in Meters."))}</span></a>` : ""}
      </div>

      <div class="mbus-tools">
        <button type="button" class="mbus-step-head" data-action="mbus-step-toggle" data-step="console" data-open="${isOpen("console", false) ? 1 : 0}">
          <span class="mbus-step-title">${escapeHtml(t("mbus_console_title", "Bus console"))}</span><span class="mbus-step-chev">${isOpen("console", false) ? "▴" : "▾"}</span>
        </button>
        ${isOpen("console", false) ? mbusConsoleCard(mbus) : ""}
      </div>

      <p class="mbus-untested"><strong>${escapeHtml(t("mbus_untested_title", "Not verified on a real bus."))}</strong>
        ${escapeHtml(t("mbus_untested_body", "The author has no wired M-Bus hardware. The protocol was tested against a simulator, your meters were not. If something does not work — or works and you want it to keep working — open an issue. That is the only way this gets fixed."))}
        <a href="https://github.com/Kustonium/homeassistant-wmbus-mqtt-bridge/issues" target="_blank" rel="noopener">${escapeHtml(t("mbus_untested_link", "Report an issue"))}</a>
      </p>
    </div>`;
  }

  // Board YAML generator. The boards and allowed values come from the
  // component's manifest (api/esp-yaml), the YAML itself is built by the
  // backend (esp_yaml.py); this page only holds the form and shows the result.
  async function loadEspYaml() {
    if (state.eyLoading || state.ey) return;
    state.eyLoading = true;
    try {
      const response = await fetch("api/esp-yaml", {cache: "no-store"});
      state.ey = response.ok ? await response.json() : {error: true};
    } catch (_) {
      state.ey = {error: true};
    } finally {
      state.eyLoading = false;
      render();
    }
  }

  function eyFormFor(preset) {
    const d = (preset && preset.defaults) || {};
    return {
      preset: preset ? preset.id : "",
      devicename: preset ? preset.devicename : "",
      friendly_name: preset ? preset.friendly_name : "",
      listen_mode: d.listen_mode || "",
      diagnostic_mode: d.diagnostic_mode || "",
      log_language: d.log_language || "",
      frequency: d.frequency || "",
      long_gfsk_packets: d.long_gfsk_packets || "",
      health: true,
    };
  }

  // Own (DIY) board: only the radio half is generated, built on the preset of
  // the same chip; the pins are typed in. Empty optional pins are left out,
  // empty module options keep the preset's value.
  function eyCustomFormFor(chip) {
    const custom = state.ey?.custom || {};
    const name = custom[chip] ? chip : Object.keys(custom)[0];
    const c = custom[name] || {};
    const tpl = asArray(state.ey?.presets).find(p => p.id === c.template);
    const form = {...eyFormFor(tpl), preset: "custom", radio_type: name || ""};
    form.devicename = `esphome-wmbus-${String(name || "").toLowerCase()}`;
    form.friendly_name = `wMBus Bridge ${name || ""}`;
    form.esp_type = "";
    form.esp_board = "";
    form.esp_board_text = "";
    for (const p of [...asArray(c.spi_pins), ...asArray(c.pins)]) form[p.name] = "";
    for (const k of Object.keys(c.module_options || {})) form[k] = "";
    return form;
  }

  // ESPHome's board list as [id, name, variant]. The typed text is matched to one
  // entry; the id in brackets keeps boards of the same name apart.
  function eyBoardLabel(b) {
    return `${b[1]} [${b[0]}]`;
  }

  function eyBoardOf(text) {
    const wanted = String(text || "").trim().toLowerCase();
    if (!wanted) return null;
    const boards = asArray(state.ey?.esp_boards);
    return boards.find(b => eyBoardLabel(b).toLowerCase() === wanted || b[0].toLowerCase() === wanted)
      || (list => (list.length === 1 ? list[0] : null))(boards.filter(b => b[1].toLowerCase() === wanted));
  }

  async function generateEspYaml() {
    if (state.eyBusy || !state.eyForm) return;
    if (state.eyForm.preset === "custom" && state.eyForm.esp_board_text && !state.eyForm.esp_board) {
      toast(t("ey_board_pick", "Pick your board from the list, or clear the field."), true);
      return;
    }
    state.eyBusy = true;
    render();
    try {
      const q = new URLSearchParams();
      for (const [k, v] of Object.entries(state.eyForm)) q.set(k, k === "health" ? (v ? "1" : "0") : String(v || ""));
      state.eySaved = null;
      const response = await fetch(`api/esp-yaml/generate?${q.toString()}`, {cache: "no-store"});
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result.ok === false) throw new Error(result.message || `HTTP ${response.status}`);
      // Saving sends the choices this result came from, not the form.
      state.eyResult = {...result, choices: Object.fromEntries(q)};
    } catch (error) {
      state.eyResult = null;
      toast(error.message, true);
    } finally {
      state.eyBusy = false;
      render();
    }
  }

  // "Save to ESPHome" (option esp_yaml_save_enabled, off by default).
  function eySave() {
    return (state.data || {}).esp_yaml_save || {};
  }

  // Why saving cannot work on this machine, "" when it can.
  function eySaveProblem(why = eySave().state) {
    if (why === "no_access") return t("ey_save_no_access", "The add-on has no access to the Home Assistant folder. Restart the add-on; in Docker saving is not available, use Copy.");
    if (why === "no_esphome") return t("ey_save_no_esphome", "No ESPHome folder found in Home Assistant, so saving will not work here. If your ESPHome runs elsewhere, use Copy or Download. If you have just installed it in Home Assistant, start it once.");
    return "";
  }

  function eySaveLink() {
    return `<button class="btn sm" type="button" data-action="goto-yaml-save">⚙️ ${escapeHtml(t("ey_save_goto", "Open the option in Settings"))}</button>`;
  }

  // Under the Boards tab: the way to a new board, and to the option while it is
  // off. Only where saving can work: without an ESPHome folder in Home Assistant
  // (ESPHome elsewhere, or none) the option is not advertised.
  function boardYamlHint() {
    const off = !eySave().enabled && eySave().state === "ok";
    return `<div class="notice${off ? " warn" : ""}" style="margin-top:12px;">
        ${escapeHtml(t("bs_new_board", "Adding a new board? The Board YAML tab builds its ESPHome configuration."))}
        ${off ? escapeHtml(t("ey_save_off", "It can also save the file straight to ESPHome, without copying. This is off by default.")) : ""}
        <div class="actions" style="margin-top:8px;">
          <a class="btn sm" href="#esp-yaml">${escapeHtml(t("ey_title", "Board YAML"))}</a>
          ${off ? eySaveLink() : ""}
        </div></div>`;
  }

  async function saveEspYaml() {
    const r = state.eyResult;
    if (state.eyBusy || !r || !r.choices) return;
    state.eyBusy = true;
    render();
    let saved;
    try {
      const response = await fetch("api/esp-yaml/save", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify(r.choices),
      });
      saved = await response.json().catch(() => ({}));
      if (!response.ok || saved.ok !== true) saved = {message: `HTTP ${response.status}`, ...saved, ok: false};
    } catch (error) {
      saved = {ok: false, message: error.message};
    }
    state.eyBusy = false;
    // The form may have changed meanwhile: that result is no longer shown.
    if (state.eyResult === r) state.eySaved = saved;
    render();
  }

  function eySavedHtml() {
    const s = state.eySaved;
    if (!s) return "";
    if (s.ok) {
      const missing = asArray(s.missing_secrets);
      return `<div class="notice good" style="margin:8px 0;">✅ ${escapeHtml(t("ey_saved", "Saved in the Home Assistant configuration folder as {file}. If you use ESPHome in Home Assistant, open it and press Install on this board.", {file: `esphome/${s.filename}`}))}</div>
        ${missing.length ? `<div class="notice warn" style="margin:8px 0;">⚠️ ${escapeHtml(t("ey_saved_missing", "Before installing, add these entries in ESPHome under Secrets:"))} ${missing.map(m => `<code>${escapeHtml(m)}</code>`).join(" ")}</div>` : ""}`;
    }
    const text = {
      exists: () => t("ey_save_exists", "{file} is already in ESPHome. Nothing was changed.", {file: s.filename || ""}),
      disabled: () => t("ey_save_disabled", "Saving is turned off in Settings."),
      no_access: () => eySaveProblem("no_access"),
      no_esphome: () => eySaveProblem("no_esphome"),
      write: () => `${t("ey_save_failed", "Could not write the file. Use Copy.")} ${s.detail || ""}`,
    }[s.code];
    return `<div class="notice warn" style="margin:8px 0;">⚠️ ${escapeHtml(text ? text() : (s.message || t("ey_save_failed", "Could not write the file. Use Copy.")))}
        ${s.code === "exists" && s.suggest ? `<div class="actions" style="margin-top:8px;"><button class="btn sm" data-action="ey-rename" data-name="${escapeHtml(s.suggest)}">${escapeHtml(t("ey_save_use_name", "Use the name {name}", {name: s.suggest}))}</button></div>` : ""}</div>`;
  }

  // Own board: what the generator says about the pins. Advice, never a refusal.
  function eyPinCheckHtml(r) {
    if (r.preset !== "custom") return "";
    if (!r.pin_check) {
      return `<div class="notice" style="margin:8px 0;">${escapeHtml(t("ey_pins_unchecked", "The pins were not checked: choose the ESP32 type above."))}</div>`;
    }
    const esp = r.pin_check.esp;
    const list = asArray(r.pin_check.warnings);
    if (!list.length) {
      return `<div class="notice good" style="margin:8px 0;">✅ ${escapeHtml(t("ey_pins_ok", "{esp} can use these pins. Whether the wires go where you typed, only you can check.", {esp}))}</div>`;
    }
    const why = {
      missing: () => t("ey_pin_missing", "{esp} has no such pin", {esp}),
      flash: () => t("ey_pin_flash", "used by the flash memory, the board will not start"),
      input: () => t("ey_pin_input", "can only be an input, and the radio needs an output here"),
      boot: () => t("ey_pin_boot", "read when the board starts; if it does not start or cannot be flashed, move this wire"),
      usb: () => t("ey_pin_usb", "USB data line; flashing and the log over the chip's own USB will stop working"),
      uart: () => t("ey_pin_uart", "used for flashing and the log over USB"),
      psram: () => t("ey_pin_psram", "taken on modules with extra memory (PSRAM); free on others"),
    };
    const row = w => `<li><code>${escapeHtml(w.key)}</code> GPIO${Number(w.gpio)}: ${escapeHtml(why[w.code] ? why[w.code]() : w.code)}</li>`;
    const part = (items, title) => items.length ? `<div>${escapeHtml(title)}</div><ul style="margin:4px 0 8px;padding-left:20px;">${items.map(row).join("")}</ul>` : "";
    return `<div class="notice warn" style="margin:8px 0;">
        ${part(list.filter(w => w.bad), `⛔ ${t("ey_pins_bad", "This will not work on {esp}:", {esp})}`)}
        ${part(list.filter(w => !w.bad), `⚠️ ${t("ey_pins_care", "This can work, but be careful:")}`)}
      </div>`;
  }

  function espYamlPage() {
    const x = state.ey || {};
    if (x.error || !Array.isArray(x.presets) || !x.presets.length) {
      return `<div class="card"><p>${escapeHtml(t("ey_load_failed", "Could not load the board presets."))}</p></div>`;
    }
    if (!state.eyForm) {
      // #esp-yaml?preset=…&listen_mode=…&frequency=… fills the form, so another
      // tab can hand over a board and a frequency without retyping.
      const q = new URLSearchParams((location.hash.split("?")[1]) || "");
      const chip = String(q.get("chip") || "").toUpperCase();
      const want = x.presets.find(p => p.id === q.get("preset"))
        || (chip && x.presets.find(p => String(p.radio_type || "").toUpperCase() === chip)) || x.presets[0];
      state.eyForm = eyFormFor(want);
      for (const k of ["listen_mode", "frequency", "long_gfsk_packets"]) if (q.get(k)) state.eyForm[k] = q.get(k);
    }
    const f = state.eyForm;
    const opts = x.options || {};
    const sel = (field, choices, cur) => `<select id="ey-${field}" data-ey-field="${field}">${choices.map(c =>
      `<option value="${escapeHtml(String(c))}"${String(c) === String(cur) ? " selected" : ""}>${escapeHtml(String(c))}</option>`).join("")}</select>`;
    const custom = x.custom || {};
    const hasCustom = Object.keys(custom).length > 0;
    const espBoards = asArray(x.esp_boards);
    const n = espBoards.length;
    // The last entry opens ESPHome's board list, so its name has to say so.
    const customLabel = n
      ? t("ey_custom_list", "Other ESP32 board + radio module - pick from the list ({n})", {n})
      : t("ey_custom", "Own board (DIY) - any ESP32 with a radio module");
    const presetOptions = x.presets.map(p =>
      `<option value="${escapeHtml(p.id)}"${p.id === f.preset ? " selected" : ""}>${escapeHtml(p.label)}</option>`).join("");
    const presetSel = `<select id="ey-preset" data-ey-field="preset">${!hasCustom ? presetOptions
      : `<optgroup label="${escapeHtml(t("ey_group_ready", "Ready sets (radio and pins set)"))}">${presetOptions}</optgroup>
         <optgroup label="${escapeHtml(t("ey_group_other", "My board is not here"))}"><option value="custom"${f.preset === "custom" ? " selected" : ""}>${escapeHtml(customLabel)}</option></optgroup>`}</select>${hasCustom && n && f.preset !== "custom"
      ? `<p class="hint">${escapeHtml(t("ey_board_missing", "Your board is not here? Choose the last entry: it opens a list of {n} ESP32 boards from ESPHome.", {n}))}</p>` : ""}`;
    const field = (id, label, input) => `<div class="field"><label for="ey-${id}">${escapeHtml(label)}</label>${input}</div>`;
    const isCustom = f.preset === "custom" && hasCustom;
    const chip = isCustom ? (custom[f.radio_type] || {}) : {};
    const pinInput = p => field(p.name, `${p.name} - ${p.required ? t("ey_pin_required", "required") : t("ey_pin_optional", "optional, leave empty if not wired")}`,
      `<input id="ey-${p.name}" data-ey-field="${p.name}" maxlength="8" placeholder="${escapeHtml(p.example || "")}" value="${escapeHtml(f[p.name] || "")}">`);
    const moduleSel = (name, meta) => `<select id="ey-${name}" data-ey-field="${name}"><option value="">${escapeHtml(t("ey_default", "default: {value}", {value: String(meta.default)}))}</option>${asArray(meta.choices).map(c =>
      `<option value="${escapeHtml(String(c))}"${String(c) === String(f[name]) ? " selected" : ""}>${escapeHtml(String(c))}</option>`).join("")}</select>`;
    const espBoard = isCustom && f.esp_board ? espBoards.find(b => b[0] === f.esp_board) : null;
    const espName = v => (asArray(x.esp_types).find(e => e.id === v) || {}).name || v;
    // A whole configuration needs a name; the radio part alone does not.
    const whole = !isCustom || Boolean(espBoard);
    const boardField = isCustom && espBoards.length ? `
        <div style="margin:10px 0;">
          ${field("esp_board_text", `${t("ey_esp_board", "Your ESP32 board")} - ${t("ey_esp_board_hint", "type a part of the name and pick it from the list ({n} boards)", {n: espBoards.length})}`,
            `<input id="ey-esp_board_text" data-ey-field="esp_board_text" list="ey-esp-boards" autocomplete="off" maxlength="220" placeholder="DevKitC, XIAO, LOLIN…" value="${escapeHtml(f.esp_board_text || "")}">
             <datalist id="ey-esp-boards">${espBoards.map(b => `<option value="${escapeHtml(eyBoardLabel(b))}">${escapeHtml(espName(b[2]))}</option>`).join("")}</datalist>`)}
          <p class="hint">${espBoard
            ? escapeHtml(t("ey_esp_board_ok", "{esp}. You get a whole configuration. The board is known to ESPHome but was not tested with this receiver.", {esp: espName(espBoard[2])}))
            : escapeHtml(f.esp_board_text
              ? t("ey_board_pick", "Pick your board from the list, or clear the field.")
              : t("ey_esp_board_none", "Not on the list, or already have a configuration? Leave it empty and you get only the radio part."))}</p>
          <p class="hint">${escapeHtml(t("ey_esp_board_source", "Board list: ESPHome Device Builder, The ESPHome Authors, Apache 2.0."))}
            ${escapeHtml(t("ey_esp_board_radio", "Radio built into the board (Heltec, LilyGO, XIAO)? Look for a ready set in the Board field first: the list does not know the radio pins."))}</p>
        </div>` : "";
    const customFields = isCustom ? `${boardField}
        ${espBoard ? "" : `<ol class="hint">
          <li>${escapeHtml(t("ey_custom_step1", "In ESPHome create a new device for your ESP32 (New device). It gives you the base: board, Wi-Fi, API and OTA."))}</li>
          <li>${escapeHtml(t("ey_custom_step2", "Type in the pins your radio module is wired to, generate and paste the result at the end of that YAML."))}</li>
          <li>${escapeHtml(t("ey_custom_step3", "Press Validate in ESPHome. It checks the pins against your ESP32 before anything is installed."))}</li>
        </ol>`}
        <div class="form-grid">
          ${espBoard ? "" : field("esp_type", `${t("ey_esp_type", "ESP32 type")} - ${t("ey_esp_type_hint", "to check the pins")}`,
            `<select id="ey-esp_type" data-ey-field="esp_type"><option value="">${escapeHtml(t("ey_esp_type_none", "other / do not check"))}</option>${asArray(x.esp_types).map(e =>
              `<option value="${escapeHtml(e.id)}"${e.id === f.esp_type ? " selected" : ""}>${escapeHtml(e.name)}</option>`).join("")}</select>`)}
          ${field("radio_type", t("ey_radio_type", "Radio chip"), sel("radio_type", Object.keys(custom), f.radio_type))}
          ${asArray(chip.spi_pins).map(pinInput).join("")}
          ${asArray(chip.pins).map(pinInput).join("")}
          ${Object.entries(chip.module_options || {}).map(([name, meta]) => field(name, name, moduleSel(name, meta))).join("")}
        </div>` : "";
    const r = state.eyResult;
    const save = eySave();
    const canSave = Boolean(save.enabled) && save.state === "ok" && r && !r.snippet;
    const result = r ? `<div class="card">
        <p class="hint">${escapeHtml(t("ey_secrets", "Your ESPHome secrets.yaml needs these entries:"))}
          ${(r.secrets || []).map(s => `<code>${escapeHtml(s)}</code>`).join(" ")}</p>
        <div class="actions" style="margin:8px 0;">
          ${canSave ? `<button class="btn primary" data-action="ey-save"${state.eyBusy ? " disabled" : ""}>💾 ${escapeHtml(t("ey_save", "Save to ESPHome"))}</button>` : ""}
          <button class="btn${canSave ? "" : " primary"}" data-action="ey-copy">${escapeHtml(t("ey_copy", "Copy"))}</button>
          <button class="btn" data-action="ey-download">${escapeHtml(t("ey_download", "Download"))} <code>${escapeHtml(r.filename || "")}</code></button>
        </div>
        ${eySavedHtml()}
        ${eyPinCheckHtml(r)}
        <textarea readonly spellcheck="false" rows="28" style="width:100%;font-family:var(--mono, monospace);font-size:12px;">${escapeHtml(r.yaml || "")}</textarea>
      </div>` : "";
    return `<div class="card"><h2>${escapeHtml(t("ey_title", "Board YAML"))}</h2>
        <p class="hint">${escapeHtml(t("ey_intro", "Builds an ESPHome configuration for a new receiver board from the component's own board presets. Copy it into ESPHome in Home Assistant, check it and install it."))}</p>
        ${!save.enabled && save.state === "ok" ? `<div class="notice warn" style="margin:10px 0;">💾 ${escapeHtml(t("ey_save_off", "It can also save the file straight to ESPHome, without copying. This is off by default."))}
          <div class="actions" style="margin-top:8px;">${eySaveLink()}</div></div>` : ""}
        ${save.enabled && eySaveProblem() ? `<div class="notice warn" style="margin:10px 0;">⚠️ ${escapeHtml(eySaveProblem())}</div>` : ""}
        <p class="hint">${escapeHtml(t("ey_pinned", "The YAML uses component version {tag}, the one these presets come from.", {tag: x.tag || "?"}))}</p>
        <div style="margin:10px 0;">${field("preset", t("ey_board", "Board"), presetSel)}</div>
        <div class="form-grid">
          ${!whole ? "" : `${field("devicename", `${t("ey_devicename", "Device name (ESPHome)")} - ${t("ey_devicename_hint", "lowercase letters, digits and -")}`,
            `<input id="ey-devicename" data-ey-field="devicename" maxlength="31" pattern="[a-z0-9][a-z0-9-]*" value="${escapeHtml(f.devicename || "")}">`)}
          ${field("friendly_name", t("ey_friendly_name", "Display name"),
            `<input id="ey-friendly_name" data-ey-field="friendly_name" maxlength="120" value="${escapeHtml(f.friendly_name || "")}">`)}`}
          ${opts.listen_mode ? field("listen_mode", t("ey_listen_mode", "Listen mode"), sel("listen_mode", opts.listen_mode.choices || [], f.listen_mode)) : ""}
          ${opts.diagnostic_mode ? field("diagnostic_mode", t("ey_diagnostic_mode", "Diagnostics"), sel("diagnostic_mode", opts.diagnostic_mode.choices || [], f.diagnostic_mode)) : ""}
          ${opts.log_language ? field("log_language", t("ey_log_language", "Board log language"), sel("log_language", opts.log_language.choices || [], f.log_language)) : ""}
          ${opts.frequency ? field("frequency", `${t("ey_frequency", "Frequency (MHz)")} - ${t("ey_frequency_hint", "empty = default of the mode: 868.95, S1 868.30")}`,
            `<input id="ey-frequency" data-ey-field="frequency" inputmode="decimal" maxlength="10" placeholder="868.95" value="${escapeHtml(f.frequency || "")}">`) : ""}
          ${opts.long_gfsk_packets && asArray(opts.long_gfsk_packets.chips).includes(String(isCustom ? f.radio_type : (x.presets.find(p => p.id === f.preset) || {}).radio_type || "").toUpperCase())
            ? field("long_gfsk_packets", `${t("ey_long_gfsk", "Long frames (long_gfsk_packets)")} - ${t("ey_long_gfsk_hint", "only for meters sending more than ~150 bytes, e.g. a three-phase electricity meter")}`,
              `<select id="ey-long_gfsk_packets" data-ey-field="long_gfsk_packets"><option value="">${escapeHtml(t("ey_default", "default: {value}", {value: String(opts.long_gfsk_packets.default)}))}</option>${["false", "true"].map(c =>
                `<option value="${c}"${c === String(f.long_gfsk_packets) ? " selected" : ""}>${c}</option>`).join("")}</select>`) : ""}
        </div>${customFields}
        <label style="display:flex;gap:8px;align-items:center;margin:10px 0;">
          <input type="checkbox" data-ey-field="health"${f.health ? " checked" : ""}> ${escapeHtml(t("ey_health", "Add restart reason, uptime and free memory"))}
        </label>
        <div class="actions">
          <button class="btn primary" data-action="ey-generate"${state.eyBusy ? " disabled" : ""}>${escapeHtml(t("ey_generate", "Generate"))}</button>
        </div>
      </div>${result}`;
  }

  // Spectrum analyzer (#spectrum): a board with spectrum_scanner: true sweeps
  // a range on request; the backend (spectrum.py) keeps 15 minutes of its
  // frames, finds the transmitters and writes the YAML. This page draws.
  async function loadSpectrum(force = false) {
    if (state.saLoading) return;
    if (state.sa && !force) return;
    state.saLoading = true;
    try {
      const q = state.saBoard ? `?board=${encodeURIComponent(state.saBoard)}` : "";
      const response = await fetch(`api/spectrum${q}`, {cache: "no-store"});
      state.sa = response.ok ? await response.json() : {error: true};
      if (state.sa && state.sa.board) state.saBoard = state.sa.board;
      saWfSync();
    } catch (_) {
      state.sa = {error: true};
    } finally {
      state.saLoading = false;
      state.saAt = Date.now();
      render();
    }
  }

  const SA_RANGES = [
    {id: "band", f0: 868000, f1: 869000, step: 10},
    {id: "t1", f0: 868700, f1: 869200, step: 5},
    {id: "s1", f0: 868050, f1: 868550, step: 5},
  ];
  const SA_DURATIONS = [60, 300, 900];

  function saFmtMHz(khz, digits = 3) {
    return (Number(khz) / 1000).toFixed(digits);
  }

  // Waterfall buffer, kept in the browser between polls: the page load gives
  // the newest rows (spectrum.WF_ROWS), the live poll every SA_LIVE_MS adds the
  // frames that came since (four a second from current firmware), so the
  // waterfall scrolls and the "now" line moves without reloading 15 minutes of
  // data. Rows are dBm per point, oldest first; ids are the add-on's frame ids.
  const SA_WF_ROWS = 300;
  const SA_LIVE_MS = 400;
  const SA_FULL_MS = 5000;

  function saDecode(b64) {
    try {
      const bin = atob(String(b64 || ""));
      const out = new Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i) - 160;
      return out;
    } catch (_) {
      return [];
    }
  }

  function saWfSync() {
    const x = state.sa || {};
    const scan = x.scan || {};
    if (!scan.n) {
      state.saWf = null;
      return;
    }
    const key = `${x.board}/${scan.f0_khz}/${scan.step_khz}/${scan.n}`;
    const ids = asArray(scan.row_ids);
    const rows = asArray(scan.rows);
    let wf = state.saWf;
    // New board, new settings, or the add-on restarted (ids start again).
    if (!wf || wf.key !== key || (scan.last_id || 0) < wf.lastId) {
      wf = state.saWf = {key, n: scan.n, rows: [], ids: [], lastId: 0, floor: -120};
    }
    rows.forEach((b64, i) => {
      const id = ids[i] || 0;
      if (id > wf.lastId) {
        const r = saDecode(b64);
        if (r.length === scan.n) { wf.rows.push(r); wf.ids.push(id); wf.lastId = id; }
      }
    });
    saWfTrim(wf);
    // Colour scale: the noise floor (median of what is on screen).
    const all = wf.rows.flat().sort((a, b) => a - b);
    if (all.length) wf.floor = all[Math.floor(all.length / 2)];
  }

  function saWfTrim(wf) {
    if (wf.rows.length > SA_WF_ROWS) {
      wf.rows.splice(0, wf.rows.length - SA_WF_ROWS);
      wf.ids.splice(0, wf.ids.length - SA_WF_ROWS);
    }
  }

  // The "now" line: per point the highest level of the last second of rows.
  function saLiveLevels() {
    const wf = state.saWf;
    if (!wf || !wf.rows.length) return [];
    const last = wf.rows.slice(-4);
    return last[0].map((_, i) => Math.max(...last.map(r => r[i])));
  }

  async function saLiveTick() {
    const x = state.sa;
    const wf = state.saWf;
    if (!x || !x.board || !wf || state.saLiveBusy) return;
    const st = ((x.scan || {}).state) || {};
    if (st.state !== "scanning") return;
    state.saLiveBusy = true;
    try {
      const q = `?board=${encodeURIComponent(x.board)}&after=${wf.lastId}`;
      const response = await fetch(`api/spectrum/live${q}`, {cache: "no-store"});
      if (!response.ok) return;
      const live = await response.json();
      if (state.saWf !== wf || state.route !== "spectrum") return;
      const grid = asArray(live.grid);
      const liveState = (live.state || {}).state;
      // Other settings, or the scan ended: the page reloads in full.
      if ((grid.length && `${x.board}/${grid.join("/")}` !== wf.key) || (liveState && liveState !== "scanning")) {
        loadSpectrum(true);
        return;
      }
      let added = 0;
      asArray(live.rows).forEach(row => {
        if ((row.id || 0) <= wf.lastId) return;
        const r = saDecode(row.max);
        if (r.length !== wf.n) return;
        wf.rows.push(r); wf.ids.push(row.id); wf.lastId = row.id; added++;
      });
      if (live.state && x.scan) x.scan.state = live.state;
      if (added) {
        saWfTrim(wf);
        saDrawWaterfall();
        saDrawLive();
      }
    } catch (_) {
      // next tick tries again
    } finally {
      state.saLiveBusy = false;
    }
  }

  function spectrumPage() {
    const x = state.sa || {};
    if (x.error) {
      return `<div class="card"><p>${escapeHtml(t("sa_load_failed", "Could not load the spectrum analyzer."))}</p></div>`;
    }
    const colors = flowColors();
    const boards = asArray(x.boards);
    const titleCard = `<div class="card"><h2>${escapeHtml(t("sa_title", "Spectrum analyzer"))}</h2>
      <p class="hint">${escapeHtml(t("sa_intro", "A board with an SX1262, LR1121 or CC1101 radio can sweep the 868 MHz band and show which frequencies are busy. It finds meters that send off their channel, which a normal receiver never hears."))}</p></div>`;
    const usable = boards.filter(b => b.available);
    if (!usable.length) {
      const chipNote = (radio) => {
        const r = String(radio || "").toUpperCase();
        if (r === "SX1276") return t("sa_chip_no", "not possible with this radio");
        if (r === "CC1101") return t("sa_chip_newer", "possible with ESP component 1.45 or newer: scanner not turned on");
        if (r === "SX1262" || r === "LR1121") return t("sa_chip_off", "possible: scanner not turned on");
        return t("sa_chip_unknown", "radio not known yet");
      };
      const list = boards.length ? `<table class="table"><tbody>${boards.map(b => `<tr>
          <td><span class="mt-dot board-dot" style="background:${colors.get(b.name) || FLOW_STATE.unknown}"></span>${escapeHtml(b.name)}</td>
          <td>${escapeHtml(b.radio || "—")}</td><td class="hint">${escapeHtml(chipNote(b.radio))}</td></tr>`).join("")}</tbody></table>` : "";
      return `<div class="sa-page">${titleCard}<div class="card">
        <p><span class="pill muted">${escapeHtml(t("sa_inactive", "Inactive"))}</span></p>
        <p class="hint">${escapeHtml(t("sa_inactive_hint", "No board has the scanner turned on. Add it to the YAML of an SX1262, LR1121 or CC1101 board and install it:"))}</p>
        <pre class="code">wmbus_radio:
  spectrum_scanner: true</pre>
        <p class="hint">${escapeHtml(t("sa_inactive_note", "While it scans, that board receives no frames; the other boards receive as usual. After the scan it goes back to normal reception by itself."))}</p>
        ${list}</div></div>`;
    }
    const board = x.board || usable[0].name;
    const scan = x.scan || {};
    const st = scan.state || {};
    const scanning = st.state === "scanning";
    const range = SA_RANGES.find(r => r.id === state.saRange) || SA_RANGES[0];
    const dur = SA_DURATIONS.includes(state.saDuration) ? state.saDuration : 300;
    const rangeLabel = (r) => ({band: t("sa_range_band", "Whole band 868.0–869.0"), t1: t("sa_range_t1", "T1/C1 868.70–869.20"),
      s1: t("sa_range_s1", "S1/T2 868.05–868.55")})[r.id];
    const btn = (act, label, on, extra = "") => `<button class="btn sm${on ? " primary" : ""}" data-action="${act}" ${extra}${on ? " disabled" : ""}>${escapeHtml(label)}</button>`;
    const stateLine = scanning
      ? `<span class="pill warn">${escapeHtml(t("sa_scanning", "Scanning, {s} s left", {s: st.left_s ?? "?"}))}</span>`
      : `<span class="pill ok">${escapeHtml(t("sa_idle", "Receiving normally"))}</span>`;
    const controls = `<div class="card">
      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
        ${usable.map(b => `<button class="btn sm${b.name === board ? " primary" : ""}" data-action="sa-board" data-board="${escapeHtml(b.name)}"><span class="mt-dot board-dot" style="background:${colors.get(b.name) || FLOW_STATE.unknown}"></span>${escapeHtml(b.name)}${b.radio ? ` · ${escapeHtml(b.radio)}` : ""}</button>`).join("")}
        <span style="margin-left:auto;">${stateLine}</span>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px;">
        ${SA_RANGES.map(r => btn("sa-range", rangeLabel(r), r.id === range.id, `data-range="${r.id}"`)).join("")}
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;align-items:center;">
        ${SA_DURATIONS.map(d => btn("sa-duration", t("sa_minutes", "{n} min", {n: d / 60}), d === dur, `data-duration="${d}"`)).join("")}
        <span style="flex:1"></span>
        ${scanning ? `<button class="btn" data-action="sa-stop">${escapeHtml(t("sa_stop", "Stop"))}</button>`
          : `<button class="btn primary" data-action="sa-start"${state.saBusy ? " disabled" : ""}>${escapeHtml(t("sa_start", "Start scan"))}</button>`}
      </div>
      <p class="hint" style="margin:8px 0 0;">${escapeHtml(t("sa_warn", "While it scans, {board} receives no frames. It goes back to normal reception by itself when the time is up.", {board}))}</p>
      ${st.error ? `<p class="hint" style="color:var(--bad);">${escapeHtml(t("sa_error", "The board refused: {msg}", {msg: st.error}))}</p>` : ""}
    </div>`;
    if (!scan.n) {
      return `<div class="sa-page">${titleCard}${controls}<div class="card"><p class="hint">${escapeHtml(t("sa_no_data", "No scan in the last 15 minutes. Pick a range and a time and press Start scan."))}</p></div></div>`;
    }
    const chart = `<div class="card">
      <h3>${escapeHtml(t("sa_spectrum", "Spectrum"))}</h3>
      <div style="display:flex;gap:14px;flex-wrap:wrap;font-size:12px;" class="hint">
        <span><span class="sa-key" style="background:var(--warn)"></span> ${escapeHtml(t("sa_live", "now (last second)"))}</span>
        <span><span class="sa-key" style="background:var(--accent)"></span> ${escapeHtml(t("sa_max", "maximum (any transmitter seen)"))}</span>
        <span><span class="sa-key" style="background:var(--muted)"></span> ${escapeHtml(t("sa_avg", "average (noise)"))}</span>
        <span><span class="sa-key" style="background:var(--good);opacity:.25"></span> ${escapeHtml(t("sa_channel_band", "channel ±{k} kHz (meter tolerance)", {k: x.ok_khz}))}</span>
        <span>${escapeHtml(t("sa_frames", "{n} s of data", {n: scan.seconds ?? scan.frames}))}</span>
      </div>
      ${saChartSvg(x, scan)}
      <h3 style="margin-top:14px;">${escapeHtml(t("sa_waterfall", "Waterfall (newest on top)"))}</h3>
      <canvas id="sa-wf" width="${scan.n}" height="${SA_WF_ROWS}" style="width:100%;height:${SA_WF_ROWS}px;image-rendering:pixelated;border-radius:4px;background:var(--surface-deep);"></canvas>
    </div>`;
    const peaks = asArray(scan.peaks);
    const statusPill = (s) => ({ok: ["ok", t("sa_st_ok", "in tolerance")], edge: ["warn", t("sa_st_edge", "at the limit")],
      off: ["bad", t("sa_st_off", "off the channel")], few: ["muted", t("sa_st_few", "too little data")]})[s] || ["muted", s];
    const rows = peaks.map((p, i) => {
      const [cls, label] = statusPill(p.status);
      const sel = state.saSel === i;
      // Near 868.30 the scan cannot tell an S1 meter from a T1 meter far off
      // 868.95: the backend offers the YAML there as well.
      const action = !p.yaml
        ? `<span class="hint">${escapeHtml(p.status === "few" ? t("sa_scan_longer", "scan longer") : t("sa_nothing", "nothing to change"))}</span>`
        : `${p.status === "ok" ? `<span class="hint">${escapeHtml(t("sa_s1_or_t1", "S1 meter (listen_mode: s1), or a T1 meter far off"))}</span> ` : ""}<button class="btn sm" data-action="sa-yaml" data-i="${i}">YAML</button>`;
      const sign = p.offset_khz > 0 ? "+" : "";
      const main = `<tr data-action="sa-sel" data-i="${i}" style="cursor:pointer;${sel ? "background:var(--surface-active);" : ""}">
        <td><strong>${escapeHtml(saFmtMHz(p.f_khz))}</strong> MHz</td>
        <td>${saMeterCell(p)}</td>
        <td>${escapeHtml(p.channel)} (${escapeHtml(saFmtMHz(p.channel_khz, 2))})</td>
        <td>${escapeHtml(`${sign}${Math.round(p.offset_khz)} kHz · ${sign}${p.ppm} ppm`)}</td>
        <td>${escapeHtml(String(p.flashes))}</td>
        <td>${escapeHtml(`${p.max_dbm} dBm`)}</td>
        <td><span class="pill ${cls}">${escapeHtml(label)}</span></td>
        <td>${action}</td></tr>`;
      return main;
    }).join("");
    // The YAML of the chosen row, under the table (a wide table scrolls).
    const yp = peaks[state.saYaml];
    const yamlPanel = yp && yp.yaml ? `<div style="margin-top:10px;">
        <h3>${escapeHtml(t("sa_yaml_for", "YAML for {f} MHz", {f: saFmtMHz(yp.f_khz)}))}</h3>
        <pre class="code">${escapeHtml(yp.yaml)}</pre>
        <div class="actions" style="margin:6px 0;">
          <button class="btn sm primary" data-action="sa-copy" data-i="${state.saYaml}">${escapeHtml(t("sa_copy", "Copy"))}</button>
          <a class="btn sm" href="${escapeHtml(`#esp-yaml?chip=${encodeURIComponent((usable.find(b => b.name === board) || {}).radio || "")}&listen_mode=t1&frequency=${encodeURIComponent(yp.yaml_frequency)}`)}">${escapeHtml(t("sa_open_generator", "Open in Board YAML"))}</a>
        </div>
        <p class="hint">${escapeHtml(t("sa_yaml_warn", "A board set to this frequency stops hearing the usual meters on 868.95. Best use a second board for this meter. long_gfsk_packets stays a comment: the scan does not see how long the frames are."))}</p>
      </div>` : "";
    const table = `<div class="card">
      <h3>${escapeHtml(t("sa_found", "Transmitters found"))}</h3>
      ${peaks.length ? `<div class="table-wrap"><table class="table"><thead><tr>
        <th>${escapeHtml(t("sa_col_freq", "Frequency"))}</th><th>${escapeHtml(t("sa_col_meter", "Meter"))}</th><th>${escapeHtml(t("sa_col_channel", "Nearest channel"))}</th>
        <th>${escapeHtml(t("sa_col_offset", "Offset"))}</th><th>${escapeHtml(t("sa_col_flashes", "Seen (s)"))}</th>
        <th>${escapeHtml(t("sa_col_power", "Max"))}</th><th>${escapeHtml(t("sa_col_status", "Status"))}</th><th></th>
      </tr></thead><tbody>${rows}</tbody></table></div>${yamlPanel}`
        : `<p class="hint">${escapeHtml(t("sa_no_peaks", "Nothing above the noise yet. Meters send every few seconds to minutes; give it time."))}</p>`}
      <p class="hint">${escapeHtml(t("sa_found_hint", "A transmitter = points at least 15 dB above the noise. Within ±{ok} kHz of the channel a meter is in tolerance, up to ±{edge} kHz at the receiver's limit, further out a normal board does not hear it. One burst is caught at one spot only, so a transmitter is judged from {n} bursts on.", {ok: x.ok_khz, edge: x.edge_khz, n: x.min_flashes}))}</p>
    </div>`;
    return `<div class="sa-page">${titleCard}${controls}${chart}${table}</div>`;
  }

  // Which meter a transmitter probably is: named by the backend from frames
  // other boards received in the same seconds (spectrum.name_peak).
  function saMeterCell(p) {
    if (p.meter) {
      return `<strong>${escapeHtml(p.meter.id)}</strong><div class="hint">${escapeHtml(t("sa_meter_hits", "{h} of {f} flashes", {h: p.meter.hits, f: p.meter.flashes}))}</div>`;
    }
    const c = asArray(p.meter_candidates);
    if (c.length) {
      return `<span class="hint" title="${escapeHtml(t("sa_meter_unsure", "too few matching flashes to be sure"))}">? ${escapeHtml(c.map(m => `${m.id} (${m.hits})`).join(", "))}</span>`;
    }
    return `<span class="hint" title="${escapeHtml(t("sa_meter_none", "no other board received a frame at these seconds"))}">—</span>`;
  }

  function saChartSvg(x, scan) {
    const W = 800, H = 240, L = 44, R = 8, T = 8, B = 26;
    const n = scan.n, f0 = scan.f0_khz, step = scan.step_khz, f1 = f0 + step * (n - 1);
    const vals = asArray(scan.max).concat(asArray(scan.avg));
    const lo = Math.floor(Math.min(...vals) / 10) * 10 - 5;
    const hi = Math.ceil(Math.max(...vals) / 10) * 10 + 5;
    const fx = (khz) => L + (W - L - R) * (khz - f0) / Math.max(1, f1 - f0);
    // Clamped: a live row newer than the page may rise above the max-hold.
    const fy = (dbm) => Math.max(T, Math.min(H - B, T + (H - T - B) * (hi - dbm) / Math.max(1, hi - lo)));
    const line = (arr) => asArray(arr).map((v, i) => `${fx(f0 + step * i).toFixed(1)},${fy(v).toFixed(1)}`).join(" ");
    state.saLine = line;
    const bands = asArray(x.channels).filter(c => c.khz + x.edge_khz >= f0 && c.khz - x.edge_khz <= f1).map(c => `
      <rect x="${fx(Math.max(f0, c.khz - x.ok_khz))}" y="${T}" width="${Math.max(0, fx(Math.min(f1, c.khz + x.ok_khz)) - fx(Math.max(f0, c.khz - x.ok_khz)))}" height="${H - T - B}" style="fill:var(--good)" opacity="0.12"/>
      <line x1="${fx(c.khz)}" x2="${fx(c.khz)}" y1="${T}" y2="${H - B}" style="stroke:var(--good)" stroke-dasharray="3 3"/>
      <text x="${fx(c.khz) + 3}" y="${T + 11}" font-size="11" style="fill:var(--good)">${escapeHtml(c.name)}</text>`).join("");
    const grid = [];
    for (let d = Math.ceil(lo / 10) * 10; d <= hi; d += 10) {
      grid.push(`<line x1="${L}" x2="${W - R}" y1="${fy(d)}" y2="${fy(d)}" style="stroke:var(--line)" stroke-width="0.5"/><text x="${L - 4}" y="${fy(d) + 4}" font-size="10" text-anchor="end" style="fill:var(--muted)">${d}</text>`);
    }
    const tickStep = (f1 - f0) > 600 ? 100 : 50;
    for (let k = Math.ceil(f0 / tickStep) * tickStep; k <= f1; k += tickStep) {
      // The first and last labels sit at the plot edge: anchor them inwards.
      const anchor = fx(k) > W - R - 20 ? "end" : fx(k) < L + 20 ? "start" : "middle";
      grid.push(`<text x="${fx(k)}" y="${H - 8}" font-size="10" text-anchor="${anchor}" style="fill:var(--muted)">${saFmtMHz(k, 2)}</text>`);
    }
    // Meter numbers of named transmitters only ("?" guesses stay in the table).
    // Close transmitters would print over each other, so each label takes the
    // first lane at the top that is free at its x, with a thin line down to
    // its transmitter.
    const lanes = [];
    const labels = asArray(scan.peaks).filter(p => p.meter && p.meter.id)
      .sort((a, b) => a.f_khz - b.f_khz).map(p => {
        const id = String(p.meter.id);
        const px = fx(p.f_khz);
        const w = id.length * 7 + 4;
        const x0 = Math.min(W - R - w, Math.max(L, px - w / 2));
        let lane = lanes.findIndex(end => end + 6 <= x0);
        if (lane < 0) { lane = lanes.length; lanes.push(0); }
        lanes[lane] = x0 + w;
        const y = T + 11 + lane * 13;
        const top = Math.max(y + 3, fy(p.max_dbm) - 3);
        return `<line x1="${px}" x2="${px}" y1="${y + 3}" y2="${top}" style="stroke:var(--muted)" stroke-width="0.6" stroke-dasharray="2 2"/>`
          + `<text x="${x0 + w / 2}" y="${y}" font-size="11" text-anchor="middle" style="fill:var(--text);stroke:var(--surface-deep);stroke-width:3px;paint-order:stroke">${escapeHtml(id)}</text>`;
      }).join("");
    const sel = asArray(scan.peaks)[state.saSel];
    const selMark = sel ? `<line x1="${fx(sel.f_khz)}" x2="${fx(sel.f_khz)}" y1="${T}" y2="${H - B}" style="stroke:var(--warn)" stroke-width="2"/>` : "";
    return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block;margin-top:6px;" role="img" aria-label="${escapeHtml(t("sa_spectrum", "Spectrum"))}">
      ${grid.join("")}${bands}
      <text x="4" y="${T + 10}" font-size="10" style="fill:var(--muted)">dBm</text>
      <polyline points="${line(scan.avg)}" fill="none" style="stroke:var(--muted)" stroke-width="1.2"/>
      <polyline points="${line(scan.max)}" fill="none" style="stroke:var(--accent)" stroke-width="1.2" opacity="0.6"/>
      <polyline id="sa-live" points="${line(saLiveLevels())}" fill="none" style="stroke:var(--warn)" stroke-width="1.8" stroke-linejoin="round"/>${selMark}${labels}
    </svg>`;
  }

  // Waterfall: one row per frame (250 ms from current firmware), newest on
  // top; colour from the noise (dark) to noise + 40 dB (bright). Drawn whole
  // from state.saWf each time: 300 x 201 points is cheap, and the canvas keeps
  // its size, so the page re-render does not clear it.
  function saDrawWaterfall() {
    const c = document.getElementById("sa-wf");
    const wf = state.saWf;
    if (!c || !wf || !wf.rows.length || c.width !== wf.n) return;
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(wf.n, c.height);
    const floor = wf.floor;
    const stops = [[8, 10, 40], [0, 160, 200], [250, 220, 40], [235, 60, 50]];
    const ramp = (v) => {
      const f = Math.max(0, Math.min(1, (v - floor) / 40));
      // dark blue -> cyan -> yellow -> red
      const p = f * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(p)), k = p - i;
      return stops[i].map((a, j) => Math.round(a + (stops[i + 1][j] - a) * k));
    };
    const rows = wf.rows;
    for (let y = 0; y < Math.min(c.height, rows.length); y++) {
      const row = rows[rows.length - 1 - y];
      for (let xx = 0; xx < wf.n; xx++) {
        const [r, g, b] = ramp(row[xx]);
        const o = (y * wf.n + xx) * 4;
        img.data[o] = r; img.data[o + 1] = g; img.data[o + 2] = b; img.data[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  function saDrawLive() {
    const el = document.getElementById("sa-live");
    if (el && state.saLine) el.setAttribute("points", state.saLine(saLiveLevels()));
  }

  function renderRoute() {
    if (state.loading && !state.data) {
      return `
        <div class="boot">
          <div class="boot-mark"></div>
          <div><strong>wMBus MQTT Bridge</strong><span>${escapeHtml(t("webui_loading", "Loading dashboard..."))}</span></div>
        </div>
      `;
    }
    ensureLiveLogPolling();
    switch (state.route) {
      case "meters":
        return shell(metersPage());
      case "discover":
        ensureDriverMatchIds();
        return shell(discoverPage());
      case "search":
        return shell(searchPage());
      case "mbus":
        // Gate the route, not just the nav entry: #/mbus typed by hand must
        // not open a page the user has not enabled.
        if (!mbusTabVisible()) return shell(dashboard());
        if (!state.mbus) {
          loadMbus();
          return shell(`<div class="card"><p>${escapeHtml(t("webui_loading", "Loading..."))}</p></div>`);
        }
        // First open fills the console once; after that it refreshes on demand,
        // so a long log is not re-fetched on every re-render.
        if (!state.mbusConsole) {
          state.mbusConsole = {lines: []};
          loadMbusConsole();
        }
        return shell(mbusPage());
      case "drivers":
        if (!driversTabVisible()) return shell(dashboard());
        if (!state.xdrv) {
          loadDrivers();
          return shell(`<div class="card"><p>${escapeHtml(t("webui_loading", "Loading..."))}</p></div>`);
        }
        return shell(driversPage());
      case "logs":
        return shell(logsPage());
      case "esp-logs":
        return shell(espLogsPage());
      case "radio-env":
        if (!state.re) {
          loadRadioEnv();
          return shell(`<div class="card"><p>${escapeHtml(t("webui_loading", "Loading..."))}</p></div>`);
        }
        // Hourly data: one refresh a minute is plenty.
        if (!state.reLoading && Date.now() - (state.reAt || 0) > 60000) loadRadioEnv(true);
        return shell(radioEnvPage());
      case "spectrum":
        if (!state.sa) {
          loadSpectrum();
          return shell(`<div class="card"><p>${escapeHtml(t("webui_loading", "Loading..."))}</p></div>`);
        }
        return shell(spectrumPage());
      case "diagnostics":
        return shell(espDiagPage());
      case "esp-yaml":
        if (!state.ey) {
          loadEspYaml();
          return shell(`<div class="card"><p>${escapeHtml(t("webui_loading", "Loading..."))}</p></div>`);
        }
        return shell(espYamlPage());
      case "settings":
        return shell(settingsPage());
      case "about":
        return shell(aboutPage());
      default:
        return shell(dashboard());
    }
  }

  // A second horizontal scrollbar above every wide table: the table's own one
  // sits under its last row, so with many rows one had to scroll down to the
  // end to move sideways. The bar is added to the HTML here (one place for
  // every table-wrap); syncTopScrollbars sizes it, shows it only when the
  // table is wider than its box, and keeps both scroll positions together.
  function withTopScrollbars(html) {
    return html.replace(/<div class="table-wrap/g,
      '<div class="table-scroll-top" aria-hidden="true"><div></div></div><div class="table-wrap');
  }

  // Where a pinned top scrollbar must stop: under the filter bar when the
  // page has one (it is sticky itself), else under the top bar, which is
  // sticky only above 980 px.
  function stickyScrollOffset() {
    const fb = document.querySelector(".filter-sticky");
    if (fb) return (parseFloat(getComputedStyle(fb).top) || 0) + fb.offsetHeight;
    return window.matchMedia("(max-width: 980px)").matches ? 0 : 64;
  }

  function syncTopScrollbars() {
    document.documentElement.style.setProperty("--scroll-top-offset", `${stickyScrollOffset()}px`);
    document.querySelectorAll(".table-scroll-top").forEach((top) => {
      const wrap = top.nextElementSibling;
      if (!wrap || !wrap.classList.contains("table-wrap")) return;
      const over = wrap.scrollWidth > wrap.clientWidth + 1;
      top.style.display = over ? "block" : "none";
      if (!over) return;
      top.firstElementChild.style.width = `${wrap.scrollWidth}px`;
      if (!top.__synced) {
        top.__synced = true;
        top.scrollLeft = wrap.scrollLeft;
        top.addEventListener("scroll", () => {
          const w = top.nextElementSibling;
          if (w && w.scrollLeft !== top.scrollLeft) w.scrollLeft = top.scrollLeft;
        });
      }
      if (!wrap.__synced) {
        wrap.__synced = true;
        wrap.addEventListener("scroll", () => {
          const t = wrap.previousElementSibling;
          if (t && t.classList.contains("table-scroll-top") && t.scrollLeft !== wrap.scrollLeft) {
            t.scrollLeft = wrap.scrollLeft;
          }
        });
      }
    });
  }
  window.addEventListener("resize", () => syncTopScrollbars());

  function render() {
    // Any render brings the page up to date, so nothing is held any more.
    liveRenderDeferred = false;
    showLivePaused(false);
    const newHtml = withTopScrollbars(renderRoute());
    if (typeof morphdom !== "undefined") {
      // morphdom patches only the DOM nodes that actually changed —
      // no flicker, no scroll reset, no lost input focus.
      const tmp = document.createElement("div");
      tmp.id = "app";
      tmp.innerHTML = newHtml;
      morphdom(app, tmp, {
        // Never replace the app root itself — only its children.
        onBeforeElUpdated(from, to) {
          // Preserve a field the user is actively editing — but ONLY real form
          // inputs. The old guard skipped ANY focused element, which froze a
          // focused <button> (e.g. a pipeline tile clicked to open its workspace)
          // and all of its subtree: the tile then showed stale data (wrong rate,
          // a "pulse stopped" warning that never cleared) while the rest of the
          // page updated. Restrict the skip to editable controls.
          if (from === document.activeElement &&
              /^(INPUT|TEXTAREA|SELECT)$/.test(from.tagName)) return false;
          // A file input's chosen file lives only in the node: a patch sets its
          // value to "" and the choice is gone (Drivers tab, live updates).
          if (from.tagName === "INPUT" && from.type === "file") return false;
          // The top scrollbar is sized and scrolled by syncTopScrollbars; a patch
          // would clear its width and snap it back to the left edge.
          if (from.classList && from.classList.contains("table-scroll-top")) return false;
          // Skip identical nodes (morphdom checks attrs, this adds textContent check).
          if (from.isEqualNode(to)) return false;
          return true;
        },
      });
    } else {
      // Fallback when morphdom.min.js failed to load.
      app.innerHTML = newHtml;
    }
    syncTopScrollbars();
    if (state.route === "spectrum") saDrawWaterfall();
    if (state.route === "discover" && window.__discoverFilterByValue) {
      window.__discoverFilterByValue();
    }
  }

  document.addEventListener("click", async (event) => {
    const target = event.target.closest("[data-action]");
    if (!target) return;
    const action = target.dataset.action;

    if (action === "ey-generate") {
      await generateEspYaml();
      return;
    }
    if (action === "ey-save") {
      await saveEspYaml();
      return;
    }
    if (action === "ey-rename") {
      if (!state.eyForm || !target.dataset.name) return;
      state.eyForm.devicename = target.dataset.name;
      await generateEspYaml();
      return;
    }
    if (action === "goto-yaml-save") {
      location.hash = "#settings";
      // The hashchange handler draws the page first.
      window.setTimeout(() => {
        const box = document.getElementById("cfg-esp-yaml-save");
        if (box) box.scrollIntoView({behavior: "smooth", block: "center"});
      }, 150);
      return;
    }
    if (action === "ey-copy") {
      if (state.eyResult && await copyToClipboard(state.eyResult.yaml || "")) toast(t("ey_copied", "YAML copied."));
      return;
    }
    if (action === "ey-download") {
      if (!state.eyResult) return;
      const blob = new Blob([state.eyResult.yaml || ""], {type: "text/yaml;charset=utf-8"});
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = state.eyResult.filename || "board.yaml";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      return;
    }

    if (action === "language") {
      const lang = target.dataset.lang || "";
      if (liveSource) {
        liveSource.close();
        liveSource = null;
      }
      if (lang) await fetchData(lang);
      return;
    }

    if (action === "media-filter") {
      state.mediaFilter = target.dataset.filter || "all";
      render();
      return;
    }

    if (action === "logs-tab") {
      state.logsTab = target.dataset.tab === "wmbusmeters" ? "wmbusmeters" : "events";
      render();
      return;
    }
    if (action === "live-log-node") {
      state.liveLogNode = target.dataset.value || "all";
      render();
      return;
    }
    if (action === "live-log-level") {
      state.liveLogLevel = state.liveLogLevel === "warn" ? "all" : "warn";
      render();
      return;
    }
    if (action === "esp-diag-toggle") {
      state.espDiagOpen = !state.espDiagOpen;
      render();
      return;
    }
    if (action === "candidate-sort") {
      const key = target.dataset.key || "id";
      const cur = state.candidateSort;
      // A second click on the same column reverses it; a new column starts
      // ascending for the ID and descending (newest, most, strongest) otherwise.
      state.candidateSort = cur.key === key
        ? {key, dir: -cur.dir}
        : {key, dir: key === "id" ? 1 : -1};
      saveCandidateSort(state.candidateSort);
      render();
      return;
    }
    if (action === "candidate-more") {
      const id = target.dataset.id || "";
      if (state.expandedActions.has(id)) state.expandedActions.delete(id);
      else state.expandedActions.add(id);
      render();
      return;
    }
    if (action === "log-line-toggle") {
      // Releasing the mouse after selecting text is a click too. The opened JSON
      // is there to be read and copied, so only the rest of the row toggles.
      if (logSelectionActive() || event.target.closest(".live-log-json")) return;
      const key = target.dataset.key || "";
      if (state.expandedLogLines.has(key)) state.expandedLogLines.delete(key);
      else state.expandedLogLines.add(key);
      render();
      return;
    }
    if (action === "reception-toggle") {
      const id = target.dataset.id || "";
      if (state.expandedReception.has(id)) state.expandedReception.delete(id);
      else state.expandedReception.add(id);
      render();
      return;
    }

    // ── Wired M-Bus ─────────────────────────────────────────
    if (action === "mbus-save-device") {
      const value = (id) => document.getElementById(id)?.value ?? "";
      try {
        const result = await postApi("mbus/device", {
          device: value("mbus_device"),
          bus_alias: value("mbus_bus_alias"),
          baudrate: value("mbus_baudrate"),
          poll_interval: value("mbus_poll_interval"),
          donotprobe_all: document.getElementById("mbus_donotprobe_all")?.checked ? "true" : "false",
        });
        toast(t("saved", "Saved"));
        await loadMbus(true);
        // Applying a wired change no longer needs an add-on restart. bridge.sh
        // runs stop_mbus_instance/start_mbus_instance inside its restart-on-exit
        // loop, so the soft pipeline reload the radio path already uses makes
        // the engine re-read wmbusmeters.conf and the meter files; mbus_opt()
        // re-reads options.json on every call, so the new values are picked up.
        // Only while the engine runs: with polling off there is nothing to
        // reload, and a reload briefly interrupts radio decoding for nothing.
        if (state.mbus?.enabled) triggerSoftReload();
      } catch (error) {
        toast(error.message, true);
      }
      return;
    }

    if (action === "mbus-probe") {
      // Transmits on the bus, so it runs only against the port the user
      // picked — never against the listed ones.
      state.mbusProbe = null;
      try {
        const result = await postApi("mbus/probe", {
          device: document.getElementById("mbus_device")?.value || "",
        });
        state.mbusProbe = {state: result.state, reply_hex: result.reply_hex || ""};
      } catch (error) {
        state.mbusProbe = {state: "error", reply_hex: ""};
        toast(error.message, true);
      }
      render();
      return;
    }

    if (action === "mbus-scan") {
      // One click sweeps the whole requested range. The request stays capped at
      // MBUS_SCAN_MAX addresses - a sweep of 0..250 would otherwise hold one
      // HTTP request for minutes - so the walk happens here, chunk by chunk,
      // accumulating rows and reporting where it is. ThreadingHTTPServer gives
      // each request its own thread, so the rest of the tab keeps refreshing.
      const from = Math.max(0, Math.min(250, Number(document.getElementById("mbus_scan_first")?.value ?? 0)));
      const to   = Math.max(0, Math.min(250, Number(document.getElementById("mbus_scan_last")?.value ?? 31)));
      const lo = Math.min(from, to), hi = Math.max(from, to);
      const results = [];
      state.mbusScan = {running: true, results: [], found: [], from: lo, to: hi,
                        at: lo, nextFirst: from, nextLast: to,
                        bridgeStart: Number(state.data?.model?.bridge_start_epoch || 0)};
      render();
      let cursor = lo, failed = "";
      while (cursor <= hi) {
        // Checked between chunks, not during one: a chunk already on the wire
        // has to finish - the replies are still coming back.
        if (state.mbusScan?.cancel) break;
        let result;
        try {
          result = await postApi("mbus/scan", {first: cursor, last: hi});
        } catch (error) {
          failed = error.message;
          break;
        }
        results.push(...asArray(result.results));
        const swept = Number(result.last);
        state.mbusScan = {
          ...state.mbusScan,
          running: true, results, found: results.filter((r) => r.answered),
          first: lo, last: swept, at: swept,
        };
        render();
        if (!Number.isFinite(swept) || swept >= hi) break;
        cursor = swept + 1;
      }
      const cancelled = Boolean(state.mbusScan?.cancel);
      state.mbusScan = {
        ...state.mbusScan,
        running: false, done: true, cancel: false, cancelled,
        results, found: results.filter((r) => r.answered),
        first: lo, last: results.length ? results[results.length - 1].address : lo,
      };
      if (failed) toast(failed, true);
      render();
      return;
    }

    if (action === "mbus-scan-cancel") {
      // Only sets the flag; the loop above stops after the chunk in flight.
      if (state.mbusScan) state.mbusScan.cancel = true;
      render();
      return;
    }

    if (action === "mbus-scan-add") {
      const addr = Number(target.dataset.addr);
      state.mbus = state.mbus || {};
      state.mbus.meters = asArray(state.mbus.meters)
        .concat([{id: `mbus_p${addr}`, address: `p${addr}`, type: "auto"}]);
      render();
      return;
    }

    if (action === "mbus-poll-one") {
      const index = Number(target.dataset.i);
      const address = asArray(state.mbus?.meters)[index]?.address || "";
      try {
        const result = await postApi("mbus/poll-one", {address});
        // The raw reply, not a decoded value: decoding is the decoder's job and
        // a second implementation of it is exactly what this project avoids.
        const shown = result.reply_hex
          ? `${result.state} · ${result.reply_hex.slice(0, 60)}`
          : result.state;
        toast(`${address}: ${shown}`);
        await loadMbusConsole();
      } catch (error) {
        toast(error.message, true);
      }
      return;
    }

    if (action === "mbus-detect-driver") {
      const index = Number(target.dataset.i);
      // Preserve every unsaved row before toast/render updates the page. Only
      // the suggested driver is changed; the user still decides whether to
      // persist it with Save meters.
      state.mbus.meters = mbusMetersFromForm();
      const address = state.mbus.meters[index]?.address || "";
      try {
        const result = await postApi("mbus/detect-driver", {address});
        if (result.detected && result.driver) {
          state.mbus.meters[index].type = result.driver;
          toast(t("mbus_detect_driver_found", "Suggested driver: {driver}. Review it, then click Save meters.", {driver: result.driver}));
        } else {
          toast(t("mbus_detect_driver_none", "No reliable driver suggestion. Keep auto or choose the driver from the meter documentation."), true);
        }
      } catch (error) {
        toast(error.message, true);
      }
      return;
    }

    if (action === "mbus-console-refresh") {
      await loadMbusConsole();
      return;
    }

    if (action === "mbus-add-meter") {
      state.mbus = state.mbus || {};
      state.mbus.meters = asArray(state.mbus.meters).concat([{id: "", address: "", type: "auto"}]);
      render();
      return;
    }

    if (action === "mbus-del-meter") {
      const index = Number(target.dataset.i);
      state.mbus.meters = asArray(state.mbus.meters).filter((_, i) => i !== index);
      render();
      return;
    }

    if (action === "mbus-save-meters") {
      const meters = mbusMetersFromForm();
      try {
        const result = await postApi("mbus/meters", {meters: JSON.stringify(meters)});
        // "Default poll interval" is rendered in this card but is stored with
        // the device options, so until now the only button that saved it was
        // "Save port" in a different card - the field next to Save meters
        // silently discarded whatever was typed into it. Same device payload
        // the Engine card posts, and mbus_enabled is left out of it, so the
        // engine switch is not touched. Second request rather than a widened
        // /api/mbus/meters: the interval is not a property of a meter.
        await postApi("mbus/device", {
          device: state.mbus?.device || "",
          bus_alias: state.mbus?.bus_alias || "MAIN",
          baudrate: String(state.mbus?.baudrate || "2400"),
          poll_interval: state.mbus?.poll_interval || "15m",
          donotprobe_all: state.mbus?.donotprobe_all ? "true" : "false",
        });
        toast(t("saved", "Saved"));
        await loadMbus(true);
        if (state.mbus?.enabled) triggerSoftReload();
      } catch (error) {
        toast(error.message, true);
      }
      return;
    }

    if (action === "xdrv-matches-refresh") {
      state.xdrvMatches = null;
      await loadDriverMatches(true);
      return;
    }

    if (action === "xdrv-upload") {
      const input = document.getElementById("xdrv_file");
      const file = input && input.files && input.files[0];
      if (!file) {
        toast(t("xdrv_pick_file", "Choose a .xmq file first."), true);
        return;
      }
      const maxBytes = Number(state.xdrv?.max_bytes || 65536);
      if (file.size > maxBytes) {
        toast(xdrvReason("too_large"), true);
        return;
      }
      const notNda = Boolean(state.xdrvNotNda);
      state.xdrvBusy = true;
      render();
      try {
        const content = await file.text();
        const result = await postDrivers("upload", {content, nda: notNda ? "false" : "true"});
        toast(t("xdrv_uploaded", "Driver {name} accepted.", {name: result.name || ""}));
        if (input) input.value = "";
        state.xdrvNotNda = false;
        state.xdrvMatches = null;
        state.xdrvMatchIds = null;
        await loadDrivers(true);
        triggerSoftReload(t("xdrv_reloading", "Starting the external instance with the new drivers..."));
      } catch (error) {
        toast(error.message, true);
      } finally {
        state.xdrvBusy = false;
        render();
      }
      return;
    }

    if (action === "xdrv-delete") {
      const name = target.dataset.name || "";
      if (!name || !window.confirm(t("xdrv_delete_confirm", "Remove driver {name}? Meters set to it will be skipped.", {name}))) return;
      state.xdrvBusy = true;
      render();
      try {
        await postDrivers("delete", {name});
        toast(t("xdrv_deleted", "Driver {name} removed.", {name}));
        state.xdrvMatches = null;
        state.xdrvMatchIds = null;
        await loadDrivers(true);
        triggerSoftReload();
      } catch (error) {
        toast(error.message, true);
      } finally {
        state.xdrvBusy = false;
        render();
      }
      return;
    }

    // M-Bus steps: open/close a step; switch between configuration (polling
    // off) and operation (polling on).
    if (action === "mbus-step-toggle") {
      const k = target.dataset.step || "";
      state.mbusStepOpen = {...(state.mbusStepOpen || {}), [k]: target.dataset.open !== "1"};
      render();
      return;
    }

    if (action === "mbus-save-engine" || action === "mbus-engine-set") {
      const on = action === "mbus-engine-set"
        ? target.dataset.on === "1"
        : !!document.getElementById("mbus_enabled")?.checked;
      try {
        const result = await postApi("mbus/device", {
          device: state.mbus?.device || "",
          bus_alias: state.mbus?.bus_alias || "MAIN",
          baudrate: String(state.mbus?.baudrate || "2400"),
          poll_interval: state.mbus?.poll_interval || "15m",
          donotprobe_all: state.mbus?.donotprobe_all ? "true" : "false",
          mbus_enabled: on ? "true" : "false",
        });
        toast(t("saved", "Saved"));
        await loadMbus(true);
        // Unconditionally: this is the switch itself. start_mbus_instance()
        // consults mbus_enabled on every loop pass, so the reload starts the
        // engine or leaves it stopped, whichever the switch now says.
        triggerSoftReload();
      } catch (error) {
        toast(error.message, true);
      }
      return;
    }

    if (action === "open-add") {
      const id     = target.dataset.id || "";
      const driver = target.dataset.driver || "auto";
      // Auto-suggest meter name based on media class + last 4 chars of ID (#3)
      const cand   = asArray((state.data || {}).candidates).find(c => c.id === id) || {};
      const mc     = mediaClass(cand.type || "", driver);
      const last4  = id.slice(-4).toUpperCase();
      const suggestedName = {
        water:       `Cold_Water_${last4}`,
        warm_water:  `Warm_Water_${last4}`,
        electricity: `Electricity_${last4}`,
        heat:        `Heat_${last4}`,
      }[mc] || (driver && driver !== "auto" ? `${driver}_${last4}` : `meter_${id}`);
      const enc = (target.dataset.enc || "").toLowerCase();
      state.modal = {
        id, driver, name: suggestedName,
        aesRequired: ["encrypted", "aes_required", "aes"].includes(enc),
      };
      // Lazy-load the driver catalog the first time the modal opens; the
      // <datalist> re-renders once the list arrives. Free text stays valid.
      if (state.drivers === null) {
        fetch("assets/drivers.json", {cache: "no-store"})
          .then(r => (r.ok ? r.json() : []))
          .then(list => {
            state.drivers = Array.isArray(list) ? list : [];
            if (state.modal) render();
          })
          .catch(() => { state.drivers = []; });
      }
      render();
      return;
    }

    if (action === "close-modal") {
      if (event.target.classList.contains("modal-backdrop") || target.dataset.action === "close-modal") {
        state.modal = null;
        render();
      }
      return;
    }

    if (action === "toggle-meter-fields") {
      const id = target.dataset.id || "";
      if (!id) return;
      if (state.expandedMeterFields.has(id)) state.expandedMeterFields.delete(id);
      else state.expandedMeterFields.add(id);
      render();
      return;
    }

    if (action === "factory-reset") {
      // Two-step confirm — this is destructive and irreversible.
      if (!window.confirm(t("reset_confirm", "Remove ALL meters and reset the add-on to its post-install state? Entities, the ignored list and statistics are wiped. This cannot be undone."))) return;
      try {
        await postApi("factory-reset", {});
      } catch (error) {
        toast(error.message, true);
        return;
      }
      // The bridge clears discovery + wipes state and soft-reloads the pipeline
      // on its next tick; reuse the soft-reload overlay so the UI waits it out.
      triggerSoftReload(t("reset_started", "Removing meters and resetting — entities and state are being cleared…"));
      return;
    }

    if (action === "run-discovery-doctor") {
      state.doctorModal = {loading: true};
      render();
      try {
        const data = await postApi("discovery-doctor", {});
        state.doctorModal = {data};
      } catch (error) {
        state.doctorModal = {error: error.message};
      }
      render();
      return;
    }

    if (action === "close-doctor-modal") {
      state.doctorModal = null;
      render();
      return;
    }

    if (action === "doctor-force-discovery") {
      state.doctorModal = null;
      triggerSoftReload(t("doctor_rediscover_started", "Re-discovery started — configs republish with the next telegrams."));
      return;
    }

    if (action === "toggle-meter-field") {
      const id = target.dataset.id || "";
      const fieldName = target.dataset.name || "";
      const driver = target.dataset.driver || "auto";
      if (!id || !fieldName) return;
      // A wired meter has no entry in options.meters, so update-meter would
      // answer "not found in options." and the click would do nothing. Its
      // patterns live in mbus_meters and are addressed by name.
      const wired = wiredMeterEntry(id);
      const saved = wired || ((state.data && state.data.options && state.data.options.meters) || [])
        .find(m => m && normalizeMeterId(m.meter_id) === normalizeMeterId(id));
      const next = toggleExcludedName((saved && saved.exclude_fields) || "", fieldName);
      // update-meter overwrites the driver with whatever it receives, so take it
      // from the saved options entry rather than from the table row: a row
      // without a driver would otherwise silently rewrite the meter to "auto".
      const savedDriver = saved
        ? (saved.type === "other" && saved.type_other ? saved.type_other : saved.type)
        : "";
      const effectiveDriver = savedDriver || driver;
      // Disable while the round trip is in flight: the row repaints on every
      // live render, and a second click would compute from a stale value.
      target.disabled = true;
      (async () => {
        try {
          if (wired) {
            await postApi("mbus/meter-fields", {name: String(wired.id || ""), exclude_fields: next});
          } else {
            await postApi("update-meter", {meter_id: id, driver: effectiveDriver, exclude_fields: next});
          }
          triggerSoftReload(`${t("fields_saved", "Field selection saved.")} ${t("reloading_pipeline", "Applying meter changes…")}`);
        } catch (error) {
          toast(error.message, true);
          render();
        }
      })();
      return;
    }

    if (action === "set-meter-value-field") {
      const id = target.dataset.id || "";
      const fieldName = target.dataset.name || "";
      if (!id) return;
      const saved = ((state.data && state.data.options && state.data.options.meters) || [])
        .find(m => m && normalizeMeterId(m.meter_id) === normalizeMeterId(id));
      if (!saved) return;
      // As for toggle-meter-field: update-meter rewrites the driver, so send
      // the saved one.
      const savedDriver = saved.type === "other" && saved.type_other ? saved.type_other : saved.type;
      const effectiveDriver = savedDriver || target.dataset.driver || "auto";
      target.disabled = true;
      (async () => {
        try {
          await postApi("update-meter", {meter_id: id, driver: effectiveDriver, value_field: fieldName});
          triggerSoftReload(t("fields_shown_saved", "Shown value saved. It changes with the meter's next telegram."));
        } catch (error) {
          toast(error.message, true);
          render();
        }
      })();
      return;
    }

    if (action === "set-meter-no-expire") {
      const id = target.dataset.id || "";
      if (!id) return;
      const saved = ((state.data && state.data.options && state.data.options.meters) || [])
        .find(m => m && normalizeMeterId(m.meter_id) === normalizeMeterId(id));
      if (!saved) return;
      // As for toggle-meter-field: update-meter rewrites the driver, so send
      // the saved one.
      const savedDriver = saved.type === "other" && saved.type_other ? saved.type_other : saved.type;
      const effectiveDriver = savedDriver || target.dataset.driver || "auto";
      const on = !!target.checked;
      target.disabled = true;
      (async () => {
        try {
          await postApi("update-meter", {meter_id: id, driver: effectiveDriver, no_expire: on ? "1" : "0"});
          triggerSoftReload(t("fields_keep_values_saved", "Saved. Home Assistant gets it with the meter's next telegram."));
        } catch (error) {
          toast(error.message, true);
          render();
        }
      })();
      return;
    }

    if (action === "sa-board") {
      state.saBoard = target.dataset.board || "";
      state.saSel = null;
      state.saYaml = null;
      await loadSpectrum(true);
      return;
    }
    if (action === "sa-range") {
      state.saRange = target.dataset.range;
      render();
      return;
    }
    if (action === "sa-duration") {
      state.saDuration = Number(target.dataset.duration);
      render();
      return;
    }
    if (action === "sa-sel") {
      if (event.target.closest("button, a")) return;
      const i = Number(target.dataset.i);
      state.saSel = state.saSel === i ? null : i;
      render();
      return;
    }
    if (action === "sa-yaml") {
      const i = Number(target.dataset.i);
      state.saYaml = state.saYaml === i ? null : i;
      render();
      return;
    }
    if (action === "sa-copy") {
      const p = asArray(state.sa?.scan?.peaks)[Number(target.dataset.i)];
      if (p && p.yaml && await copyToClipboard(p.yaml)) toast(t("ey_copied", "YAML copied."));
      return;
    }
    if (action === "sa-start" || action === "sa-stop") {
      const board = state.sa?.board;
      if (!board || state.saBusy) return;
      const r = SA_RANGES.find(x => x.id === state.saRange) || SA_RANGES[0];
      const d = SA_DURATIONS.includes(state.saDuration) ? state.saDuration : 300;
      state.saBusy = true;
      render();
      try {
        await postApi("spectrum/cmd", action === "sa-stop" ? {board, action: "stop"}
          : {board, action: "start", f_start_khz: r.f0, f_stop_khz: r.f1, step_khz: r.step, duration_s: d});
        toast(t("sa_sent", "Command sent to {board}.", {board}));
      } catch (error) {
        toast(error.message, true);
      } finally {
        state.saBusy = false;
        await loadSpectrum(true);
      }
      return;
    }

    if (action === "re-band") {
      const band = target.dataset.band || "all";
      if (band === (state.reBand || "all")) return;
      state.reBand = band;
      state.re = null;
      loadRadioEnv(true);
      render();
      return;
    }

    if (action === "board-remove") {
      const board = target.dataset.board || "";
      if (!board || !window.confirm(t("bs_remove_confirm", "Remove board {board}? Its messages kept on the MQTT broker and its entities in Home Assistant are deleted. Meters and other boards stay. If the board sends again, it comes back by itself.", {board}))) return;
      try {
        await postApi("remove-board", {board});
        toast(t("bs_removed", "Board {board} removed.", {board}));
        await fetchData(currentLang());
      } catch (error) {
        toast(error.message, true);
      }
      return;
    }

    if (action === "board-set") {
      event.preventDefault && event.preventDefault();
      const board = target.dataset.board || "";
      const key = target.dataset.key || "";
      const value = target.dataset.value || "";
      if (!board || !key || !value) return;
      state.bsPending = state.bsPending || {};
      (async () => {
        try {
          await postApi("esp-setting", {board, key, value});
          state.bsPending[board] = {key, value, at: Date.now()};
          toast(t("bs_pending", "Sent. The board stores it and restarts (about 10 s)."));
        } catch (error) {
          toast(error.message, true);
        }
        render();
      })();
      return;
    }

    if (action === "load-driver-fields") {
      loadDriverFields(target.dataset.driver || "");
      return;
    }

    if (action === "append-field-preset") {
      const text = target.dataset.text || "";
      const kind = target.dataset.kind === "calc" ? "calc" : "static";
      const edit = target.dataset.scope === "edit";
      const holder = edit ? state.editModal : state.modal;
      if (!text || !holder) return;
      const key = kind === "calc" ? "calculatedFields" : "staticFields";
      const current = String(holder[key] || "").trim();
      // Entries are semicolon separated, so a second click extends the list
      // instead of replacing what is already there - but the same field name
      // twice is a mess the user would have to clean up by hand, so a chip for
      // a name that is already in the box only moves the caret there.
      const name = text.split("=")[0];
      const present = current.split(";").some(e => e.trim().split("=")[0].trim() === name);
      if (!present) holder[key] = current ? `${current}; ${text}` : text;
      render();
      // After the re-render, put the caret where the value goes - that is the
      // whole point of the chip: the user types only their own text.
      const id = `${edit ? "edit-meter-" : "meter-"}${kind === "calc" ? "calculated" : "static"}-fields`;
      // setTimeout, not requestAnimationFrame: rAF does not fire while the tab
      // is not compositing (a background tab, or a hidden pane), and then the
      // caret would silently never move.
      setTimeout(() => {
        const input = document.getElementById(id);
        if (!input) return;
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
      }, 0);
      return;
    }

    if (action === "toggle-driver-field") {
      const name = target.dataset.name || "";
      if (!name) return;
      if (target.dataset.scope === "edit") {
        if (state.editModal) {
          state.editModal.excludeFields = toggleExcludedName(state.editModal.excludeFields, name);
        }
      } else if (state.modal) {
        state.modal.excludeFields = toggleExcludedName(state.modal.excludeFields, name);
      }
      render();
      return;
    }

    if (action === "open-edit-driver") {
      const id = target.dataset.id || "";
      if (!id) return;
      // Prefill the pattern from the saved options entry — the whole options
      // payload is already in state, so no extra request is needed.
      const savedMeter = ((state.data && state.data.options && state.data.options.meters) || [])
        .find(m => m && normalizeMeterId(m.meter_id) === normalizeMeterId(id));
      state.editModal = {
        id,
        driver: target.dataset.driver || "auto",
        // The saved label, so the field opens showing what is in use rather
        // than empty - an empty box reads as "no name set" and invites the
        // user to retype something they already have.
        name: (savedMeter && savedMeter.id) || "",
        excludeFields: (savedMeter && savedMeter.exclude_fields) || "",
        calculatedFields: (savedMeter && savedMeter.calculated_fields) || "",
        staticFields: (savedMeter && savedMeter.static_fields) || "",
      };
      if (state.drivers === null) {
        fetch("assets/drivers.json", {cache: "no-store"})
          .then(r => (r.ok ? r.json() : []))
          .then(list => {
            state.drivers = Array.isArray(list) ? list : [];
            if (state.editModal) render();
          })
          .catch(() => { state.drivers = []; });
      }
      render();
      return;
    }

    if (action === "close-edit-modal") {
      state.editModal = null;
      render();
      return;
    }

    if (action === "save-config") {
      try {
        const res = await postApi("save-config", configPayload());
        state.configEdits = {};
        await fetchData(currentLang());
        // res.message is English, for the event log; the screen has its own texts.
        toast(res.restart === false
          ? t("cfg_saved_live", "Options saved. No restart needed for this change.")
          : t("cfg_saved", "Options saved. Restart the add-on to apply."));
      } catch (error) {
        toast(error.message, true);
      }
      render();
      return;
    }

    if (action === "compare-driver") {
      const id = target.dataset.id || "";
      const cm = state.editModal || state.modal;
      if (!id || !cm) return;
      const driver = cm.driver || "auto";
      const key = String(cm.key || "").trim();
      cm.compare = {loading: true};
      render();
      // Read the payload directly (not via postApi) to map the error code to a
      // localised message; the backend returns {ok:false, error:<code>}.
      try {
        const resp = await fetch("api/compare-driver", {
          method: "POST",
          headers: {"Content-Type": "application/json"},
          body: JSON.stringify({meter_id: id, driver, key}),
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || data.ok === false) {
          const map = {
            no_raw_telegram: t("compare_no_raw", "No recent telegram stored for this meter — wait for the next reception, then retry."),
            decode_failed: t("compare_failed", "Decode failed."),
            invalid_driver: t("compare_failed", "Decode failed."),
            invalid_key: t("compare_invalid_key", "AES key must be empty or exactly 32 hex characters."),
            invalid_meter_id: t("compare_failed", "Decode failed."),
          };
          cm.compare = {error: map[data.error] || data.error || t("compare_failed", "Decode failed.")};
        } else {
          cm.compare = {data};
        }
      } catch (error) {
        cm.compare = {error: error.message};
      }
      render();
      return;
    }

    if (action === "save-edit-driver") {
      const id = target.dataset.id || "";
      // State is the source of truth — the DOM inputs get rebuilt (and would
      // reset) on every live render while the modal is open.
      const em = state.editModal || {};
      const driver = String(em.driver || "").trim();
      const key = String(em.key || "").trim();
      if (!id || !driver) return;
      // Safety net behind the disabled Save button: a partial key never
      // leaves the modal (the backend would reject it anyway).
      if (key && key.length !== 32) return;
      try {
        // exclude_fields is always sent, empty included — that is how the
        // pattern gets cleared. The key is only sent when set, because an
        // empty key means "keep the configured one".
        const updatePayload = {
          meter_id: id,
          driver,
          // Always sent: an empty value is how the label goes back to the
          // generated meter_<id> form.
          meter_name: String(em.name || "").trim(),
          exclude_fields: String(em.excludeFields || "").trim(),
          // Always sent, empty included: that is how a formula gets removed.
          calculated_fields: String(em.calculatedFields || "").trim(),
          static_fields: String(em.staticFields || "").trim(),
        };
        if (key) updatePayload.key = key;
        await postApi("update-meter", updatePayload);
        state.editModal = null;
        triggerSoftReload(`${t("meter_saved_msg", "Meter saved.")} ${t("reloading_pipeline", "Applying meter changes…")}`);
      } catch (error) {
        toast(error.message, true);
      }
      return;
    }

    if (action === "export-report") {
      const id = target.dataset.id || "";
      if (!id) return;
      state.reportModal = {id, loading: true};
      render();
      try {
        const resp = await fetch(`api/candidate-report?meter_id=${encodeURIComponent(id)}`, {cache: "no-store"});
        const data = await resp.json().catch(() => ({}));
        if (resp.ok && data.ok) {
          // Anonymised by default: what is shown is what Copy and Ask copy.
          state.reportModal = {id, report: data.report || "", reportAnon: data.report_anon || "",
                               anon: !!data.report_anon, keyUsed: !!data.key_used,
                               undecoded: !!data.undecoded, mvt: data.mvt || ""};
        } else {
          const msg = data.error === "no_raw_telegram"
            ? t("export_report_no_raw", "No raw telegram stored for this meter yet.")
            : (data.error || `HTTP ${resp.status}`);
          state.reportModal = {id, error: msg};
        }
      } catch (error) {
        state.reportModal = {id, error: error.message};
      }
      render();
      return;
    }

    if (action === "close-report-modal") {
      state.reportModal = null;
      render();
      return;
    }

    if (action === "toggle-report-anon") {
      if (state.reportModal) state.reportModal.anon = !state.reportModal.anon;
      render();
      return;
    }

    if (action === "ask-author-report") {
      // A new Q&A discussion in the add-on's repository with the report as its
      // body. The user sees it in their own GitHub session and posts it from
      // their own account; nothing is sent from the add-on. A report too long
      // for a URL goes to the clipboard and the page opens with an empty body.
      // A meter no driver knows goes to the "Unknown meters" category, titled
      // with its model and followed by what that work needs.
      const rm = state.reportModal || {};
      const report = reportModalText(rm);
      if (!report) return;
      const text = rm.undecoded ? report + UNKNOWN_METER_CHECKLIST : report;
      const title = rm.undecoded
        ? `Unknown meter ${rm.mvt || (rm.anon ? "99999999" : rm.id)}`
        : `Meter ${rm.anon ? "99999999" : rm.id} – decoding question`;
      const category = rm.undecoded ? "nowe-liczniki-unknown-meters" : "q-a";
      const base = "https://github.com/Kustonium/homeassistant-wmbus-mqtt-bridge/discussions/new"
        + `?category=${category}&title=${encodeURIComponent(title)}`;
      const body = `&body=${encodeURIComponent(text)}`;
      if ((base + body).length <= 7000) {
        window.open(base + body, "_blank", "noopener,noreferrer");
      } else {
        await copyToClipboard(text);
        toast(t("export_report_ask_copied", "Report copied - paste it into the new discussion."));
        window.open(base, "_blank", "noopener,noreferrer");
      }
      return;
    }

    if (action === "copy-report") {
      const text = reportModalText(state.reportModal || {});
      if (!text) return;
      if (await copyToClipboard(text)) toast(t("export_report_copied", "Copied to clipboard."));
      return;
    }

    if (action === "remove-meter") {
      const id = target.dataset.id || "";
      if (!id || !window.confirm(t("webui_remove_confirm", "Remove meter {id}? Its entities disappear from Home Assistant.", {id}))) return;
      try {
        await postApi("remove-meter", {meter_id: id});
        triggerSoftReload(`${t("webui_meter_removed", "Meter removed.")} ${t("reloading_pipeline", "Applying meter changes…")}`);
      } catch (error) {
        toast(error.message, true);
      }
      return;
    }

    // Bulk removal in the configured-meters panel: per-row checkboxes feed a
    // selection Set in state; the toolbar button removes them all at once.
    if (action === "toggle-select-meter") {
      const id = target.dataset.id || "";
      if (!id) return;
      if (state.selectedRemoval.has(id)) state.selectedRemoval.delete(id);
      else state.selectedRemoval.add(id);
      render();
      return;
    }

    if (action === "select-all-meters") {
      const ids = Array.from(
        document.querySelectorAll('#discover-configured-tbody input[data-action="toggle-select-meter"]')
      ).map(b => b.dataset.id).filter(Boolean);
      const allSel = ids.length > 0 && ids.every(i => state.selectedRemoval.has(i));
      ids.forEach(i => allSel ? state.selectedRemoval.delete(i) : state.selectedRemoval.add(i));
      render();
      return;
    }

    if (action === "remove-selected-meters") {
      const ids = Array.from(state.selectedRemoval);
      if (!ids.length) return;
      if (!window.confirm(t("remove_selected_confirm", "Remove {n} selected meter(s) from the configuration? Their entities disappear from Home Assistant.", {n: ids.length}))) return;
      try {
        for (const id of ids) {
          await postApi("remove-meter", {meter_id: id});
        }
        state.selectedRemoval.clear();
        triggerSoftReload(`${t("webui_meter_removed", "Meter removed.")} ${t("reloading_pipeline", "Applying meter changes…")}`);
      } catch (error) {
        toast(error.message, true);
      }
      return;
    }

    // Panel flow node that leads to another tab (Received, M-Bus, Drivers).
    if (action === "flow-go") {
      window.location.hash = target.dataset.href;
      return;
    }

    // Meter tile on the Panel: a tap pins the highlight of the boards that
    // hear it (phones have no hover); a second tap on the same tile frees it.
    if (action === "flow-pin") {
      if (event.target.closest("a")) return;
      const id = target.dataset.meter || "";
      if (state.flowPinned && state.flowFocus && state.flowFocus.kind === "meter" && state.flowFocus.id === id) {
        state.flowPinned = false;
        state.flowFocus = null;
      } else {
        state.flowPinned = true;
        state.flowFocus = {kind: "meter", id, boards: (target.dataset.boards || "").split(",").filter(Boolean)};
      }
      applyFlowFocus();
      return;
    }

    // Pipeline node click → open drill-down workspace.
    if (action === "open-workspace") {
      const ws = target.dataset.ws || null;
      state.workspace = (state.workspace === ws) ? null : ws;  // toggle off if same node clicked
      render();
      return;
    }

    if (action === "close-workspace") {
      state.workspace = null;
      render();
      return;
    }

    if (action === "ignore" || action === "unignore") {
      try {
        const result = await postApi(action, {id: target.dataset.id || ""});
        toast(result.message || t("webui_updated_ok", "Updated."));
        await fetchData(currentLang());
      } catch (error) {
        toast(error.message, true);
      }
      return;
    }

    if (action === "cancel-preview") {
      const id = target.dataset.id || "";
      if (!id) return;
      try {
        await postApi("cancel-preview", {id});
        toast(t("preview_removed", "Preview removed."));
        await fetchData(currentLang());
      } catch (error) {
        toast(error.message, true);
      }
      return;
    }

    if (action === "restart" || action === "save-restart") {
      if (action === "save-restart") {
        if (!window.confirm(t("save_restart_confirm", "Save the changed options and restart the add-on?"))) return;
        try {
          await postApi("save-config", configPayload());
          state.configEdits = {};
        } catch (error) {
          // Nothing restarts when the options were not saved.
          toast(error.message, true);
          render();
          return;
        }
      } else if (!window.confirm(t("webui_restart_confirm", "Restart the Home Assistant add-on?"))) {
        return;
      }
      // Docker standalone: /api/restart-bridge SIGTERMs PID 1 (the entrypoint
      // traps it and exits), so the same restarting overlay + recovery poll
      // applies — the container comes back under a restart policy. Without
      // one the poll times out and reports failure, which is the truth.
      // Send restart request. A 502/network error is expected — the add-on goes down.
      // Treat any response (or connection drop) as "restarting", then poll until back.
      try {
        await postApi("restart-bridge", {});
      } catch (_) {
        // 502 / network error is expected when the add-on shuts down — not a real error.
      }
      // Enter restarting state: show overlay, close SSE stream, poll for recovery.
      state.restarting = true;
      state.liveConnected = false;
      if (liveSource) { liveSource.close(); liveSource = null; }
      render();
      (async () => {
        const start = Date.now();
        const MAX_WAIT = 90_000; // 90 s timeout
        while (Date.now() - start < MAX_WAIT) {
          await new Promise(r => setTimeout(r, 3000));
          try {
            const resp = await fetch("api/status", {cache: "no-store"});
            if (resp.ok) {
              state.restarting = false;
              await fetchData(currentLang());
              toast(t("restart_done", "Add-on restarted successfully."));
              return;
            }
          } catch (_) { /* still down — keep polling */ }
        }
        // Timeout — give up and let user refresh manually.
        state.restarting = false;
        state.error = t("restart_timeout", "Add-on did not come back in 90 s — refresh the page manually.");
        render();
      })();
    }
  });

  document.addEventListener("submit", async (event) => {
    if (event.target.id === "add-meter-form") {
      event.preventDefault();
      const form = new FormData(event.target);
      const payload = Object.fromEntries(form.entries());
      payload.meter_id = normalizeMeterId(payload.meter_id);
      try {
        await postApi("add-meter", payload);
        state.modal = null;
        // Soft pipeline reload so the new meter starts decoding without
        // a full container restart. bridge.sh's watcher picks up the
        // flag within 2 s, restarts the decode pipeline (~2-3 s), and
        // the new meter is live without touching the container.
        triggerSoftReload(`${t("webui_meter_added", "Meter added.")} ${t("reloading_pipeline", "Applying meter changes…")}`);
      } catch (error) {
        toast(error.message, true);
      }
    }

    if (event.target.id === "search-form") {
      event.preventDefault();
      const submitter = event.submitter;
      const form = new FormData(event.target);
      form.set("action", submitter?.value || "start");
      try {
        const result = await postApi("search-control", Object.fromEntries(form.entries()));
        const restartText = result.restart_ok ? ` ${result.restart_message || ""}` : "";
        toast(`${result.message || "Search updated."}${restartText}`);
        await fetchData(currentLang());
      } catch (error) {
        toast(error.message, true);
      }
    }
  });

  // Board YAML form: every field is kept in state, so a live re-render of the
  // page cannot reset it. A new board resets the form to that board's values,
  // and any change drops the previous result, which no longer matches.
  function eyFieldChanged(event) {
    const el = event.target.closest && event.target.closest("[data-ey-field]");
    if (!el || !state.eyForm) return;
    const key = el.dataset.eyField;
    if (key === "preset" && el.value === "custom") {
      state.eyForm = eyCustomFormFor("");
    } else if (key === "preset") {
      const preset = asArray(state.ey?.presets).find(p => p.id === el.value);
      state.eyForm = eyFormFor(preset);
    } else if (key === "radio_type") {
      state.eyForm = {...eyCustomFormFor(el.value), health: state.eyForm.health, esp_type: state.eyForm.esp_type || "",
        esp_board: state.eyForm.esp_board || "", esp_board_text: state.eyForm.esp_board_text || ""};
    } else {
      state.eyForm[key] = el.type === "checkbox" ? el.checked : el.value;
      if (key === "esp_board_text") state.eyForm.esp_board = (eyBoardOf(el.value) || [""])[0];
    }
    state.eyResult = null;
    state.eySaved = null;
    if (event.type === "change") render();
  }
  document.addEventListener("change", eyFieldChanged);
  document.addEventListener("input", eyFieldChanged);

  window.addEventListener("hashchange", async () => {
    state.route = currentRoute();
    if (state.route === "mbus" && state.mbus) {
      await loadMbus(true);
      return;
    }
    // The Drivers tab shows state that changes elsewhere (a meter switched in
    // the add or edit dialog, the external instance started by the reload):
    // fetched again on every visit, not kept from the first one.
    if (state.route === "radio-env" && state.re) {
      await loadRadioEnv(true);
      return;
    }
    if (state.route === "spectrum" && state.sa) {
      await loadSpectrum(true);
      return;
    }
    // #esp-yaml?… from another tab: build the form again from the hash.
    if (state.route === "esp-yaml" && location.hash.includes("?")) {
      state.eyForm = null;
      state.eyResult = null;
    }
    if (state.route === "drivers") {
      state.xdrvMatches = null;
      if (state.xdrv) {
        await loadDrivers(true);
        return;
      }
    }
    render();
  });

  // While the spectrum tab is open: the new rows every SA_LIVE_MS during a
  // scan (saLiveTick), the whole page (peaks, max-hold, table) every SA_FULL_MS.
  window.setInterval(() => {
    if (document.hidden || state.route !== "spectrum" || !state.sa || state.saLoading || state.saBusy) return;
    // A scan just started and nothing came yet: look every second.
    const waiting = ((state.sa.scan || {}).state || {}).state === "scanning" && !state.saWf;
    if (Date.now() - (state.saAt || 0) >= (waiting ? 1000 : SA_FULL_MS)) loadSpectrum(true);
    else saLiveTick();
  }, SA_LIVE_MS);

  // While the Drivers tab is open: its list and the instance state every 30 s
  // (the instance starts a few seconds after a reload). The trial decodes are
  // not repeated here; "Check again" does that.
  window.setInterval(() => {
    if (!document.hidden && state.route === "drivers" && state.xdrv && !state.xdrvBusy) {
      loadDrivers(true);
    }
  }, 30000);

  fetchData();
  window.setInterval(() => {
    if (!document.hidden && !state.liveConnected) fetchData(currentLang());
  }, 15000);
  // USB passthrough can change while the page is already open. Poll only the
  // M-Bus tab and merge only discovery/runtime data, so no full-page reload or
  // loss of unsaved form input is required.
  window.setInterval(() => {
    if (!document.hidden) refreshMbusDevices();
  }, 5000);
})();
