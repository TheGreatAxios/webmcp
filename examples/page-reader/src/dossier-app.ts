import {
  ACOUSTIC_DETECTIONS,
  CTD_CASTS,
  INITIAL_FIELD_NOTES,
  INITIAL_WATCH_SUMMARY,
  INSTRUMENTS,
  STATION_META,
  type AcousticClass,
  type DepthZone,
  type DossierTab,
  type FieldNoteEntry,
} from "./dossier-data";

interface DossierState {
  tab: DossierTab;
  depthZone: DepthZone;
  maxDepthM: number;
  hypoxicOnly: boolean;
  acousticClass: AcousticClass;
  verifiedOnly: boolean;
  watchSummary: string;
  notes: FieldNoteEntry[];
  draftAuthor: string;
  draftCategory: FieldNoteEntry["category"];
  draftText: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatUtcNow(): string {
  const now = new Date();
  const hh = String(now.getUTCHours()).padStart(2, "0");
  const mm = String(now.getUTCMinutes()).padStart(2, "0");
  return `${hh}:${mm} UTC`;
}

export function mountDossierApp(container: HTMLElement, onChange: () => void): void {
  const state: DossierState = {
    tab: "overview",
    depthZone: "all",
    maxDepthM: 1400,
    hypoxicOnly: false,
    acousticClass: "all",
    verifiedOnly: false,
    watchSummary: INITIAL_WATCH_SUMMARY,
    notes: INITIAL_FIELD_NOTES.map((n) => ({ ...n })),
    draftAuthor: "Dr. M. Alvarez",
    draftCategory: "Hydrography",
    draftText: "",
  };

  function getFilteredCasts() {
    return CTD_CASTS.filter((row) => {
      if (state.depthZone !== "all" && row.zone !== state.depthZone) return false;
      if (row.depthM > state.maxDepthM) return false;
      if (state.hypoxicOnly && row.oxygenMlL >= 1.4) return false;
      return true;
    });
  }

  function getFilteredAcoustics() {
    return ACOUSTIC_DETECTIONS.filter((item) => {
      if (state.acousticClass !== "all" && item.signalClass !== state.acousticClass) return false;
      if (state.verifiedOnly && item.confidence !== "Verified") return false;
      return true;
    });
  }

  function renderOverviewPanel(): string {
    return `
      <section class="dossier-section" aria-labelledby="station-parameters">
        <div class="section-header">
          <h2 id="station-parameters">Station Parameters</h2>
          <span class="section-kicker">Cast 04-A · 29 Nov 2026</span>
        </div>
        <dl class="meta-grid">
          ${STATION_META.map(
            (item) => `
            <div class="meta-cell">
              <dt>${escapeHtml(item.label)}</dt>
              <dd>${escapeHtml(item.value)}</dd>
            </div>
          `,
          ).join("")}
        </dl>
      </section>

      <section class="dossier-section" aria-labelledby="hydrographic-summary">
        <div class="section-header">
          <h2 id="hydrographic-summary">Hydrographic Summary</h2>
          <span class="section-kicker">Water Column Profile</span>
        </div>
        <div class="editorial-columns">
          <div class="prose">
            <p>
              Pelagic Station 04 sits directly over the main axis of Monterey Submarine Canyon at
              1,420 m bottom depth. Upper-column profiles from Cast 04-A record a well-mixed
              California Current surface layer (14.82 °C, 33.41 PSU) overlying a steep seasonal
              thermocline between 38 m and 74 m. Peak fluorescence occurs at 25 m (3.42 µg/L Chl-a),
              aligned with the base of the surface mixed layer.
            </p>
            <p>
              Below 200 m, a saline, low-oxygen intrusion (34.09 PSU at 250 m) marks the poleward
              California Undercurrent. Dissolved oxygen falls below the 0.45 mL/L hypoxic threshold
              across a 280 m band centered at 650 m before recovering gradually into North Pacific
              Deep Water near the canyon floor.
            </p>
          </div>
          <blockquote class="field-quote">
            <p>
              “The 250 m salinity core is 0.14 PSU higher than the ten-year November climatology,
              and internal-tide shear near 1,380 m points to active nepheloid resuspension along
              the canyon floor.”
            </p>
            <footer>— Dr. M. Alvarez, Chief Scientist · 06:30 UTC Watch Briefing</footer>
          </blockquote>
        </div>
      </section>

      <section class="dossier-section" aria-labelledby="instrument-array">
        <div class="section-header">
          <h2 id="instrument-array">Instrument Array</h2>
          <span class="section-kicker">Deployed Telemetry</span>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Instrument</th>
                <th>Model</th>
                <th>Channel</th>
                <th>Calibrated</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${INSTRUMENTS.map(
                (inst) => `
                <tr>
                  <td class="cell-strong">${escapeHtml(inst.instrument)}</td>
                  <td>${escapeHtml(inst.model)}</td>
                  <td>${escapeHtml(inst.channel)}</td>
                  <td class="mono">${escapeHtml(inst.lastCalibrated)}</td>
                  <td>
                    <span class="status-tag" data-state="${inst.status === "Nominal" ? "nominal" : "caution"}">${escapeHtml(inst.status)}</span>
                  </td>
                </tr>
              `,
              ).join("")}
            </tbody>
          </table>
        </div>
      </section>
    `;
  }

  function renderCastsPanel(): string {
    const rows = getFilteredCasts();
    const meanTemp =
      rows.length > 0 ? (rows.reduce((sum, r) => sum + r.tempC, 0) / rows.length).toFixed(2) : "—";
    const minO2 =
      rows.length > 0 ? Math.min(...rows.map((r) => r.oxygenMlL)).toFixed(2) : "—";
    const maxSalinity =
      rows.length > 0 ? Math.max(...rows.map((r) => r.salinityPsu)).toFixed(2) : "—";

    return `
      <section class="dossier-section" aria-labelledby="ctd-cast-profile">
        <div class="section-header">
          <h2 id="ctd-cast-profile">Conductivity, Temperature &amp; Depth Casts</h2>
          <span class="section-kicker">SBE 911plus · Downcast 04-A</span>
        </div>

        <form class="filter-bar" id="casts-filter-form" aria-label="CTD Cast Filters">
          <div class="filter-group">
            <label for="depth-zone-select">Pelagic Zone</label>
            <select id="depth-zone-select" name="depthZone">
              <option value="all" ${state.depthZone === "all" ? "selected" : ""}>All zones (0–1,400 m)</option>
              <option value="epipelagic" ${state.depthZone === "epipelagic" ? "selected" : ""}>Epipelagic (0–200 m)</option>
              <option value="mesopelagic" ${state.depthZone === "mesopelagic" ? "selected" : ""}>Mesopelagic (200–1,000 m)</option>
              <option value="bathypelagic" ${state.depthZone === "bathypelagic" ? "selected" : ""}>Bathypelagic (&gt;1,000 m)</option>
            </select>
          </div>

          <div class="filter-group">
            <label for="max-depth-input">Max Depth (m)</label>
            <div class="range-row">
              <input
                id="max-depth-input"
                name="maxDepthM"
                type="range"
                min="60"
                max="1400"
                step="20"
                value="${state.maxDepthM}"
              />
              <span class="mono range-value">${state.maxDepthM} m</span>
            </div>
          </div>

          <div class="filter-group filter-check">
            <label class="checkbox-label">
              <input
                id="hypoxic-only-check"
                name="hypoxicOnly"
                type="checkbox"
                ${state.hypoxicOnly ? "checked" : ""}
              />
              <span>Hypoxic strata only (O₂ &lt; 1.4 mL/L)</span>
            </label>
          </div>
        </form>

        <dl class="summary-strip" aria-label="Filtered Cast Statistics">
          <div class="summary-metric">
            <dt>Visible Bottles</dt>
            <dd class="mono">${rows.length} of ${CTD_CASTS.length}</dd>
          </div>
          <div class="summary-metric">
            <dt>Mean Temp</dt>
            <dd class="mono">${meanTemp}${rows.length > 0 ? " °C" : ""}</dd>
          </div>
          <div class="summary-metric">
            <dt>Min Dissolved O₂</dt>
            <dd class="mono">${minO2}${rows.length > 0 ? " mL/L" : ""}</dd>
          </div>
          <div class="summary-metric">
            <dt>Peak Salinity</dt>
            <dd class="mono">${maxSalinity}${rows.length > 0 ? " PSU" : ""}</dd>
          </div>
        </dl>

        ${
          rows.length === 0
            ? `<p class="empty-note">No CTD cast strata match the current depth and oxygen filters.</p>`
            : `<div class="table-wrap">
                <table class="data-table">
                  <caption>Downcast 04-A hydrographic profile at 36°46.8'N, 122°01.4'W</caption>
                  <thead>
                    <tr>
                      <th class="num">Depth (m)</th>
                      <th class="num">Temp (°C)</th>
                      <th class="num">Salinity (PSU)</th>
                      <th class="num">σₜ (kg/m³)</th>
                      <th class="num">O₂ (mL/L)</th>
                      <th class="num">Chl-a (µg/L)</th>
                      <th>Water Mass</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${rows
                      .map(
                        (r) => `
                      <tr>
                        <td class="num mono cell-strong">${r.depthM}</td>
                        <td class="num mono">${r.tempC.toFixed(2)}</td>
                        <td class="num mono">${r.salinityPsu.toFixed(2)}</td>
                        <td class="num mono">${r.sigmaT.toFixed(2)}</td>
                        <td class="num mono ${r.oxygenMlL < 0.5 ? "cell-alert" : ""}">${r.oxygenMlL.toFixed(2)}</td>
                        <td class="num mono">${r.chlorophyllUgL.toFixed(2)}</td>
                        <td>${escapeHtml(r.waterMass)}</td>
                      </tr>
                    `,
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
        }
      </section>
    `;
  }

  function renderAcousticsPanel(): string {
    const items = getFilteredAcoustics();
    return `
      <section class="dossier-section" aria-labelledby="acoustic-detections">
        <div class="section-header">
          <h2 id="acoustic-detections">Acoustic Detections Log</h2>
          <span class="section-kicker">C57 Array · 04:00–07:00 UTC</span>
        </div>

        <form class="filter-bar" id="acoustics-filter-form" aria-label="Acoustic Detection Filters">
          <div class="filter-group">
            <label for="acoustic-class-select">Signal Class</label>
            <select id="acoustic-class-select" name="acousticClass">
              <option value="all" ${state.acousticClass === "all" ? "selected" : ""}>All signal classes</option>
              <option value="cetacean" ${state.acousticClass === "cetacean" ? "selected" : ""}>Cetacean vocalizations</option>
              <option value="scattering-layer" ${state.acousticClass === "scattering-layer" ? "selected" : ""}>Deep scattering layer</option>
              <option value="benthic" ${state.acousticClass === "benthic" ? "selected" : ""}>Benthic &amp; internal tide</option>
            </select>
          </div>

          <div class="filter-group filter-check">
            <label class="checkbox-label">
              <input
                id="verified-only-check"
                name="verifiedOnly"
                type="checkbox"
                ${state.verifiedOnly ? "checked" : ""}
              />
              <span>Analyst-verified detections only</span>
            </label>
          </div>
        </form>

        ${
          items.length === 0
            ? `<p class="empty-note">No acoustic detections match the selected class and verification filter.</p>`
            : `<div class="table-wrap">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>UTC</th>
                      <th>Source</th>
                      <th>Band</th>
                      <th>Depth</th>
                      <th class="num">SNR (dB)</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${items
                      .map(
                        (d) => `
                      <tr>
                        <td class="mono cell-strong">${escapeHtml(d.id)}</td>
                        <td class="mono">${escapeHtml(d.utcTime)}</td>
                        <td>
                          <div class="cell-strong">${escapeHtml(d.source)}</div>
                          <div class="cell-sub">${escapeHtml(d.notes)}</div>
                        </td>
                        <td class="mono">${escapeHtml(d.frequencyBand)}</td>
                        <td class="mono">${escapeHtml(d.depthM)}</td>
                        <td class="num mono">${d.snrDb.toFixed(1)}</td>
                        <td>
                          <span class="status-tag" data-state="${d.confidence.toLowerCase()}">${escapeHtml(d.confidence)}</span>
                        </td>
                      </tr>
                    `,
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
        }
      </section>
    `;
  }

  function renderNotesPanel(): string {
    return `
      <section class="dossier-section" aria-labelledby="watch-summary-heading">
        <div class="section-header">
          <h2 id="watch-summary-heading">Editable Watch Summary</h2>
          <span class="section-kicker">Synced to Live Dossier</span>
        </div>
        <div class="watch-summary-box">
          <label for="watch-summary-textarea">Station 04 Synthesis</label>
          <textarea
            id="watch-summary-textarea"
            name="watchSummary"
            rows="3"
          >${escapeHtml(state.watchSummary)}</textarea>
        </div>
      </section>

      <section class="dossier-section" aria-labelledby="watch-log-heading">
        <div class="section-header">
          <h2 id="watch-log-heading">Watch-Stander Log (${state.notes.length})</h2>
          <span class="section-kicker">Chronological Entries</span>
        </div>
        <ol class="notes-list">
          ${state.notes
            .map(
              (note) => `
            <li class="note-item">
              <div class="note-meta">
                <span class="mono note-id">${escapeHtml(note.id)}</span>
                <span class="mono">${escapeHtml(note.utcTime)}</span>
                <span class="note-author">${escapeHtml(note.author)}</span>
                <span class="note-category">${escapeHtml(note.category)}</span>
              </div>
              <p class="note-body">${escapeHtml(note.text)}</p>
            </li>
          `,
            )
            .join("")}
        </ol>
      </section>

      <section class="dossier-section" aria-labelledby="append-note-heading">
        <div class="section-header">
          <h2 id="append-note-heading">Append Field Observation</h2>
          <span class="section-kicker">Live Entry</span>
        </div>
        <form class="note-form" id="append-note-form">
          <div class="form-row">
            <div class="filter-group">
              <label for="note-author-input">Observer</label>
              <input
                id="note-author-input"
                name="author"
                type="text"
                value="${escapeHtml(state.draftAuthor)}"
                required
              />
            </div>
            <div class="filter-group">
              <label for="note-category-select">Category</label>
              <select id="note-category-select" name="category">
                <option value="Hydrography" ${state.draftCategory === "Hydrography" ? "selected" : ""}>Hydrography</option>
                <option value="Acoustics" ${state.draftCategory === "Acoustics" ? "selected" : ""}>Acoustics</option>
                <option value="Deck Ops" ${state.draftCategory === "Deck Ops" ? "selected" : ""}>Deck Ops</option>
                <option value="Sampling" ${state.draftCategory === "Sampling" ? "selected" : ""}>Sampling</option>
              </select>
            </div>
          </div>
          <div class="filter-group">
            <label for="note-text-input">Observation</label>
            <textarea
              id="note-text-input"
              name="text"
              rows="2"
              placeholder="Record bottle trip, sensor drift, or current shear observation..."
              required
            >${escapeHtml(state.draftText)}</textarea>
          </div>
          <div class="form-actions">
            <button type="submit" class="btn-primary">Log Entry</button>
          </div>
        </form>
      </section>
    `;
  }

  function render(): void {
    const activePanelHtml =
      state.tab === "overview"
        ? renderOverviewPanel()
        : state.tab === "casts"
          ? renderCastsPanel()
          : state.tab === "acoustics"
            ? renderAcousticsPanel()
            : renderNotesPanel();

    const tabs: Array<{ id: DossierTab; label: string }> = [
      { id: "overview", label: "Overview" },
      { id: "casts", label: "CTD Casts" },
      { id: "acoustics", label: "Acoustic Detections" },
      { id: "notes", label: "Field Notes" },
    ];

    container.innerHTML = `
      <article class="dossier-page">
        <header class="masthead">
          <div class="masthead-top">
            <span class="catalog-id mono">MBARI-PS2611 // STN-04</span>
            <span class="catalog-coords mono">36°46.8'N · 122°01.4'W · 1,420 m</span>
          </div>
          <h1 id="pelagic-station-04">Pelagic Station 04 — Monterey Canyon Hydrographic Log</h1>
          <p class="masthead-lede">
            Live cruise dossier for R/V <em>Point Sur</em> Leg II: downcast hydrography, mesopelagic
            oxygen minimum profiling, deep-tow acoustic detections, and watch-stander field notes.
          </p>
        </header>

        <nav class="tab-bar" role="tablist" aria-label="Dossier Sections">
          ${tabs
            .map(
              (t) => `
            <button
              type="button"
              role="tab"
              class="tab-btn"
              data-tab="${t.id}"
              aria-selected="${state.tab === t.id ? "true" : "false"}"
            >${t.label}</button>
          `,
            )
            .join("")}
        </nav>

        <main class="dossier-main">
          ${activePanelHtml}
        </main>
      </article>
    `;

    wireEvents();
    onChange();
  }

  function wireEvents(): void {
    container.querySelectorAll<HTMLButtonElement>("[data-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const next = btn.dataset.tab as DossierTab | undefined;
        if (next && next !== state.tab) {
          state.tab = next;
          render();
        }
      });
    });

    const depthZoneSelect = container.querySelector<HTMLSelectElement>("#depth-zone-select");
    depthZoneSelect?.addEventListener("change", () => {
      state.depthZone = depthZoneSelect.value as DepthZone;
      render();
    });

    const maxDepthInput = container.querySelector<HTMLInputElement>("#max-depth-input");
    maxDepthInput?.addEventListener("input", () => {
      state.maxDepthM = Number(maxDepthInput.value);
      render();
    });

    const hypoxicCheck = container.querySelector<HTMLInputElement>("#hypoxic-only-check");
    hypoxicCheck?.addEventListener("change", () => {
      state.hypoxicOnly = hypoxicCheck.checked;
      render();
    });

    const acousticSelect = container.querySelector<HTMLSelectElement>("#acoustic-class-select");
    acousticSelect?.addEventListener("change", () => {
      state.acousticClass = acousticSelect.value as AcousticClass;
      render();
    });

    const verifiedCheck = container.querySelector<HTMLInputElement>("#verified-only-check");
    verifiedCheck?.addEventListener("change", () => {
      state.verifiedOnly = verifiedCheck.checked;
      render();
    });

    const summaryTextarea = container.querySelector<HTMLTextAreaElement>("#watch-summary-textarea");
    summaryTextarea?.addEventListener("input", () => {
      state.watchSummary = summaryTextarea.value;
      onChange();
    });

    const authorInput = container.querySelector<HTMLInputElement>("#note-author-input");
    authorInput?.addEventListener("input", () => {
      state.draftAuthor = authorInput.value;
      onChange();
    });

    const categorySelect = container.querySelector<HTMLSelectElement>("#note-category-select");
    categorySelect?.addEventListener("change", () => {
      state.draftCategory = categorySelect.value as FieldNoteEntry["category"];
      onChange();
    });

    const noteTextInput = container.querySelector<HTMLTextAreaElement>("#note-text-input");
    noteTextInput?.addEventListener("input", () => {
      state.draftText = noteTextInput.value;
      onChange();
    });

    const appendForm = container.querySelector<HTMLFormElement>("#append-note-form");
    appendForm?.addEventListener("submit", (e) => {
      e.preventDefault();
      const text = state.draftText.trim();
      const author = state.draftAuthor.trim() || "Watch Officer";
      if (!text) return;
      const nextNum = String(state.notes.length + 1).padStart(2, "0");
      state.notes.push({
        id: `FN-${nextNum}`,
        utcTime: formatUtcNow(),
        author,
        category: state.draftCategory,
        text,
      });
      state.draftText = "";
      render();
    });
  }

  render();
}
