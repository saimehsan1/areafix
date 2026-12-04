/**
 * AreaFix — Main Application Controller
 * Pages:
 *  - Issues List with Status + Reporter Agent Neighbourhood Summary (#issues)
 *  - Report Form + Live 4-Agent Pipeline (#report)
 *  - Issue Detail with Status Timeline, Reminders & Urdu Update (#issue/<id>)
 *  - Summary & Agent Activity (#agents)
 */

(function () {
  const STORAGE_KEY = "areafix_issues_v1";
  const {
    STATUS_FLOW,
    CATEGORY_META,
    URGENCY_META,
    TrackerAgent,
    ReporterAgent,
    runFullPipeline
  } = window.AreaFixAgents;
  const { SAMPLE_PHOTOS, createSeedIssues } = window.AreaFixSeed;

  let issues = [];
  let activeView = "issues";
  let selectedIssueId = null;
  let lastCreatedIssueId = null;

  // Report form photo state
  let stagedPhoto = {
    dataUrl: null,
    name: null,
    visualCue: "",
    inferredHint: ""
  };

  // Filter state
  const filters = {
    search: "",
    category: "all",
    department: "all",
    status: "all"
  };

  // -------------------------------
  // Storage Helpers
  // -------------------------------
  function loadIssues() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (e) {
      // Fallback to seed if storage corrupted or unavailable
    }
    const seeded = createSeedIssues();
    saveIssues(seeded);
    return seeded;
  }

  function saveIssues(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch (e) {
      // Ignore quota errors on very large images
    }
  }

  // -------------------------------
  // Formatting & Safety Helpers
  // -------------------------------
  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatRelativeTime(iso) {
    const ms = Date.now() - new Date(iso).getTime();
    const mins = Math.max(1, Math.round(ms / 60000));
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.round(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.round(hrs / 24);
    return `${days}d ago`;
  }

  function formatDateTime(iso) {
    try {
      return new Date(iso).toLocaleString([], {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      });
    } catch (e) {
      return iso;
    }
  }

  function statusClass(status) {
    return `badge-status-${status.replace(/\s+/g, "-")}`;
  }

  function showToast(msg) {
    const container = document.getElementById("toastContainer");
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, 3400);
  }

  // -------------------------------
  // Navigation & Routing
  // -------------------------------
  function navigateTo(view, issueId) {
    activeView = view;
    selectedIssueId = issueId || null;

    if (view === "detail" && issueId) {
      window.location.hash = `#issue/${encodeURIComponent(issueId)}`;
    } else {
      window.location.hash = `#${view}`;
    }

    renderActiveView();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function syncFromHash() {
    const hash = window.location.hash || "#issues";
    if (hash.startsWith("#issue/")) {
      const id = decodeURIComponent(hash.slice(7));
      if (issues.some((i) => i.id === id)) {
        activeView = "detail";
        selectedIssueId = id;
      } else {
        activeView = "issues";
      }
    } else if (hash === "#report") {
      activeView = "report";
    } else if (hash === "#agents") {
      activeView = "agents";
    } else {
      activeView = "issues";
    }
    renderActiveView();
  }

  function renderActiveView() {
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    const target = document.getElementById(`view-${activeView}`);
    if (target) target.classList.add("active");

    const navTarget = activeView === "detail" ? "issues" : activeView;
    document.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-nav") === navTarget);
    });

    const countEl = document.getElementById("desktopIssuesCount");
    if (countEl) countEl.textContent = String(issues.length);

    if (activeView === "issues") {
      renderNeighbourhoodSummary();
      renderIssuesList();
    } else if (activeView === "detail") {
      renderIssueDetail();
    } else if (activeView === "agents") {
      renderAgentsSummaryPage();
    }
  }

  // -------------------------------
  // Render: Neighbourhood Summary (Reporter Agent)
  // -------------------------------
  function renderNeighbourhoodSummary() {
    const summary = ReporterAgent.generateNeighbourhoodSummary(issues);
    const card = document.getElementById("neighbourhoodSummaryCard");
    card.innerHTML = `
      <div class="summary-top">
        <div>
          <span class="summary-kicker">◈ Reporter Agent · Neighbourhood Digest</span>
          <p class="summary-urdu" dir="rtl">${escapeHtml(summary.urduSummary)}</p>
          <p class="summary-english">${escapeHtml(summary.englishSummary)}</p>
        </div>
      </div>
      <div class="summary-stats">
        <div class="stat-tile">
          <div class="stat-tile-val">${summary.active}</div>
          <div class="stat-tile-label">Active / Open</div>
        </div>
        <div class="stat-tile">
          <div class="stat-tile-val">${summary.resolved}</div>
          <div class="stat-tile-label">Resolved</div>
        </div>
        <div class="stat-tile">
          <div class="stat-tile-val">${summary.overdueCount}</div>
          <div class="stat-tile-label">Past SLA</div>
        </div>
        <div class="stat-tile">
          <div class="stat-tile-val">${summary.totalReminders}</div>
          <div class="stat-tile-label">Reminders Sent</div>
        </div>
      </div>
      <div class="summary-footer">
        <div class="summary-pills">
          <span class="summary-pill">⚡ Bijli: ${summary.byCat.Bijli}</span>
          <span class="summary-pill">💧 Pani: ${summary.byCat.Pani}</span>
          <span class="summary-pill">🕳️ Sewerage: ${summary.byCat.Sewerage}</span>
          <span class="summary-pill">🧹 Safai: ${summary.byCat.Safai}</span>
        </div>
        <span>WAPDA (${summary.byDept.WAPDA}) · WASA (${summary.byDept.WASA}) · Municipal (${summary.byDept.Municipal})</span>
      </div>
    `;
  }

  // -------------------------------
  // Render: Issues List
  // -------------------------------
  function getFilteredIssues() {
    const q = filters.search.trim().toLowerCase();
    return issues.filter((issue) => {
      if (filters.category !== "all" && issue.triage.category !== filters.category) return false;
      if (filters.department !== "all" && issue.triage.department !== filters.department) return false;

      if (filters.status === "overdue") {
        if (!TrackerAgent.isOverdue(issue)) return false;
      } else if (filters.status !== "all" && issue.tracker.currentStatus !== filters.status) {
        return false;
      }

      if (q) {
        const hay = [
          issue.rawText,
          issue.intake.extractedLocation,
          issue.intake.problemTitle,
          issue.triage.category,
          issue.triage.department,
          issue.tracker.ticketId,
          issue.reporter.urduUpdate
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderMiniStepper(currentStatus) {
    const idx = STATUS_FLOW.indexOf(currentStatus);
    return `
      <div class="mini-stepper" title="Timeline: ${escapeHtml(currentStatus)}">
        ${STATUS_FLOW.map((stage, i) => {
          let cls = "mini-step";
          if (currentStatus === "Resolved") cls += " resolved";
          else if (i < idx) cls += " done";
          else if (i === idx) cls += " current";
          return `<span class="${cls}"></span>`;
        }).join("")}
      </div>
    `;
  }

  function renderIssuesList() {
    const container = document.getElementById("issuesList");
    const list = getFilteredIssues();

    if (list.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <p><strong>No matching civic issues found.</strong></p>
          <p>Try clearing filters or submit a new neighbourhood report.</p>
          <button type="button" class="btn-primary" id="emptyReportBtn">+ Report Issue</button>
        </div>
      `;
      const btn = document.getElementById("emptyReportBtn");
      if (btn) btn.addEventListener("click", () => navigateTo("report"));
      return;
    }

    container.innerHTML = list
      .map((issue) => {
        const overdue = TrackerAgent.isOverdue(issue);
        const catMeta = CATEGORY_META[issue.triage.category] || CATEGORY_META.Safai;
        const reminders = issue.tracker.remindersSent || 0;

        return `
          <article class="issue-card" data-issue-id="${escapeHtml(issue.id)}" tabindex="0" role="button" aria-label="Open issue ${escapeHtml(issue.tracker.ticketId)}">
            <div class="issue-card-top">
              <div class="issue-badges">
                <span class="badge badge-cat-${escapeHtml(issue.triage.category)}">${catMeta.icon} ${escapeHtml(issue.triage.category)} (${catMeta.urdu})</span>
                <span class="badge badge-dept">${escapeHtml(issue.triage.department)}</span>
                <span class="badge badge-urg-${escapeHtml(issue.triage.urgency)}">${escapeHtml(issue.triage.urgency)}</span>
                <span class="badge ${statusClass(issue.tracker.currentStatus)}">${escapeHtml(issue.tracker.currentStatus)}</span>
                ${
                  overdue || reminders > 0
                    ? `<span class="badge badge-reminder">🔔 ${reminders > 0 ? `${reminders} Reminder${reminders > 1 ? "s" : ""}` : "Past SLA"}</span>`
                    : ""
                }
              </div>
              <span class="issue-ticket">${escapeHtml(issue.tracker.ticketId)}</span>
            </div>

            <div class="issue-card-body">
              ${
                issue.photoDataUrl
                  ? `<img class="issue-thumb" src="${issue.photoDataUrl}" alt="Issue photo" />`
                  : ""
              }
              <div class="issue-main">
                <h2 class="issue-title">${escapeHtml(issue.intake.problemTitle)}</h2>
                <div class="issue-location">📍 ${escapeHtml(issue.intake.extractedLocation)}</div>
                <p class="issue-raw" dir="auto">${escapeHtml(issue.rawText)}</p>
              </div>
            </div>

            <div class="issue-urdu-snippet" dir="rtl">
              ${escapeHtml(issue.reporter.urduUpdate)}
            </div>

            <div class="issue-card-footer">
              <span>Reported ${formatRelativeTime(issue.createdAt)} · ${escapeHtml(issue.intake.languageDetected)}</span>
              ${renderMiniStepper(issue.tracker.currentStatus)}
            </div>
          </article>
        `;
      })
      .join("");

    container.querySelectorAll(".issue-card").forEach((card) => {
      const open = () => navigateTo("detail", card.getAttribute("data-issue-id"));
      card.addEventListener("click", open);
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          open();
        }
      });
    });
  }

  // -------------------------------
  // Render: Issue Detail with Timeline
  // -------------------------------
  function renderIssueDetail() {
    const container = document.getElementById("issueDetailContainer");
    const issue = issues.find((i) => i.id === selectedIssueId);

    if (!issue) {
      container.innerHTML = `
        <div class="empty-state">
          <p>Issue not found.</p>
          <button type="button" class="btn-primary" id="backFromMissing">← Back to Issues</button>
        </div>
      `;
      document.getElementById("backFromMissing").addEventListener("click", () => navigateTo("issues"));
      return;
    }

    const catMeta = CATEGORY_META[issue.triage.category] || CATEGORY_META.Safai;
    const statusIdx = STATUS_FLOW.indexOf(issue.tracker.currentStatus);
    const nextStatus = statusIdx < STATUS_FLOW.length - 1 ? STATUS_FLOW[statusIdx + 1] : null;
    const overdue = TrackerAgent.isOverdue(issue);

    container.innerHTML = `
      <div class="detail-topbar">
        <button type="button" class="btn-ghost" id="detailBackBtn">← All Issues</button>
        <div class="issue-badges">
          <span class="issue-ticket">${escapeHtml(issue.tracker.ticketId)}</span>
          <span class="badge ${statusClass(issue.tracker.currentStatus)}">${escapeHtml(issue.tracker.currentStatus)}</span>
          ${overdue ? `<span class="badge badge-reminder">Past ${issue.triage.slaHours}h SLA</span>` : ""}
        </div>
      </div>

      <div class="detail-grid">
        <!-- Left Column: Report + Timeline -->
        <div class="agent-cards-stack">
          <section class="card detail-hero">
            <div class="issue-badges">
              <span class="badge badge-cat-${escapeHtml(issue.triage.category)}">${catMeta.icon} ${escapeHtml(issue.triage.category)} (${catMeta.urdu})</span>
              <span class="badge badge-dept">${escapeHtml(issue.triage.department)}</span>
              <span class="badge badge-urg-${escapeHtml(issue.triage.urgency)}">${escapeHtml(issue.triage.urgency)} (${escapeHtml(issue.triage.urgencyUrdu)})</span>
            </div>

            <h1 id="detailHeading" style="margin:0;font-size:1.35rem;">${escapeHtml(issue.intake.problemTitle)}</h1>
            <div class="issue-location" style="margin:0;">📍 ${escapeHtml(issue.intake.extractedLocation)}</div>

            <div style="background:var(--surface-muted);padding:12px;border-radius:10px;">
              <div style="font-size:0.75rem;font-weight:700;color:var(--text-soft);text-transform:uppercase;margin-bottom:4px;">
                Original Citizen Report (${escapeHtml(issue.reporterName)} · ${formatDateTime(issue.createdAt)})
              </div>
              <p style="margin:0;font-size:0.95rem;" dir="auto">${escapeHtml(issue.rawText)}</p>
            </div>

            ${
              issue.photoDataUrl
                ? `<img class="detail-photo" src="${issue.photoDataUrl}" alt="Submitted civic issue evidence" />`
                : ""
            }
          </section>

          <!-- Agent 3: Tracker Agent Timeline -->
          <section class="card">
            <div class="agent-panel-head">
              <h3>3. Tracker Agent — Status Timeline &amp; Reminders</h3>
              <span class="badge badge-neutral">Reminders: ${issue.tracker.remindersSent || 0}</span>
            </div>

            <div class="timeline-bar" aria-label="Status progress">
              ${STATUS_FLOW.map((stage, idx) => {
                let cls = "t-stage";
                if (idx < statusIdx) cls += " completed";
                else if (idx === statusIdx) cls += " current";
                return `<div class="${cls}">${escapeHtml(stage)}</div>`;
              }).join("")}
            </div>

            <div class="action-bar">
              ${
                nextStatus
                  ? `<button type="button" class="btn-primary btn-sm" id="advanceStatusBtn">Move to "${escapeHtml(nextStatus)}" →</button>`
                  : `<span class="badge badge-status-Resolved">✓ Issue Resolved</span>`
              }
              ${
                issue.tracker.currentStatus !== "Resolved"
                  ? `<button type="button" class="btn-warning btn-sm" id="sendReminderBtn">🔔 Send ${escapeHtml(issue.triage.department)} Reminder</button>`
                  : ""
              }
            </div>

            <ul class="timeline-events">
              ${issue.tracker.events
                .slice()
                .reverse()
                .map(
                  (ev) => `
                  <li class="timeline-event ${ev.type === "reminder" ? "reminder-ev" : ""}">
                    <div class="timeline-event-head">
                      <span class="timeline-event-title">${ev.type === "reminder" ? "🔔 " : ""}${escapeHtml(ev.status)} · ${escapeHtml(ev.actor)}</span>
                      <span class="timeline-event-time">${formatDateTime(ev.timestamp)}</span>
                    </div>
                    <p class="timeline-event-note">${escapeHtml(ev.note)}</p>
                  </li>
                `
                )
                .join("")}
            </ul>
          </section>
        </div>

        <!-- Right Column: Reporter Urdu Update + Intake + Triage -->
        <div class="agent-cards-stack">
          <!-- Agent 4: Reporter Agent -->
          <section class="card">
            <div class="agent-panel-head">
              <h3>4. Reporter Agent — Urdu Status Update</h3>
              <button type="button" class="btn-ghost btn-sm" id="copyUrduBtn">Copy Urdu</button>
            </div>
            <div class="urdu-update-box">
              <p class="urdu-text" style="margin:0;" dir="rtl">${escapeHtml(issue.reporter.urduUpdate)}</p>
              <p style="margin:10px 0 0;font-size:0.82rem;color:var(--text-muted);border-top:1px dashed var(--primary-border);padding-top:8px;">
                <strong>Roman Urdu:</strong> ${escapeHtml(issue.reporter.romanUpdate)}
              </p>
            </div>
          </section>

          <!-- Agent 1: Intake Agent -->
          <section class="card">
            <div class="agent-panel-head">
              <h3>1. Intake Agent — Extraction</h3>
              <span class="badge badge-neutral">${Math.round(issue.intake.confidence * 100)}% conf.</span>
            </div>
            <dl class="kv-list">
              <div class="kv-item">
                <dt>Extracted Location</dt>
                <dd dir="auto">${escapeHtml(issue.intake.extractedLocation)}</dd>
              </div>
              <div class="kv-item">
                <dt>Language / Script</dt>
                <dd>${escapeHtml(issue.intake.languageDetected)}</dd>
              </div>
              <div class="kv-item" style="grid-column:1/-1;">
                <dt>Extracted Problem</dt>
                <dd dir="auto">${escapeHtml(issue.intake.problemSummary)}</dd>
              </div>
            </dl>
          </section>

          <!-- Agent 2: Triage Agent -->
          <section class="card">
            <div class="agent-panel-head">
              <h3>2. Triage Agent — Routing</h3>
              <span class="badge badge-neutral">SLA ${issue.triage.slaHours}h</span>
            </div>
            <dl class="kv-list">
              <div class="kv-item">
                <dt>Category</dt>
                <dd>${catMeta.icon} ${escapeHtml(issue.triage.category)} (${catMeta.urdu})</dd>
              </div>
              <div class="kv-item">
                <dt>Assigned Department</dt>
                <dd>${escapeHtml(issue.triage.department)} — ${escapeHtml(issue.triage.departmentUrdu)}</dd>
              </div>
              <div class="kv-item">
                <dt>Urgency</dt>
                <dd>${escapeHtml(issue.triage.urgency)} (${escapeHtml(issue.triage.urgencyUrdu)})</dd>
              </div>
              <div class="kv-item">
                <dt>Age Elapsed</dt>
                <dd>${Math.round(TrackerAgent.getAgeHours(issue))}h</dd>
              </div>
              <div class="kv-item" style="grid-column:1/-1;">
                <dt>Triage Reasoning</dt>
                <dd style="font-weight:500;">${escapeHtml(issue.triage.reasoning)}</dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    `;

    document.getElementById("detailBackBtn").addEventListener("click", () => navigateTo("issues"));

    const advBtn = document.getElementById("advanceStatusBtn");
    if (advBtn && nextStatus) {
      advBtn.addEventListener("click", () => {
        TrackerAgent.advanceStatus(issue, nextStatus);
        issue.reporter = ReporterAgent.generateUrduUpdate(issue);
        saveIssues(issues);
        renderIssueDetail();
        showToast(`Status updated to ${nextStatus} & Urdu update refreshed.`);
      });
    }

    const remBtn = document.getElementById("sendReminderBtn");
    if (remBtn) {
      remBtn.addEventListener("click", () => {
        const res = TrackerAgent.sendReminder(issue, true);
        if (res.sent) {
          issue.reporter = ReporterAgent.generateUrduUpdate(issue);
          saveIssues(issues);
          renderIssueDetail();
          showToast(`Reminder #${res.count} sent to ${issue.triage.department}.`);
        }
      });
    }

    document.getElementById("copyUrduBtn").addEventListener("click", async () => {
      const text = `${issue.reporter.urduUpdate}\n(${issue.tracker.ticketId})`;
      try {
        await navigator.clipboard.writeText(text);
        showToast("Urdu status update copied to clipboard.");
      } catch (e) {
        showToast("Copy ready: " + issue.tracker.ticketId);
      }
    });
  }

  // -------------------------------
  // Render: Summary & Agents Page
  // -------------------------------
  function renderAgentsSummaryPage() {
    const summary = ReporterAgent.generateNeighbourhoodSummary(issues);
    const overdueList = issues.filter((i) => TrackerAgent.isOverdue(i));
    const container = document.getElementById("agentsSummaryPage");

    // Intake Agent metrics
    const totalReports = issues.length;
    const avgConfidence = totalReports
      ? Math.round(
          (issues.reduce(
            (sum, i) => sum + (i.intake && typeof i.intake.confidence === "number" ? i.intake.confidence : 0),
            0
          ) /
            totalReports) *
            100
        )
      : 0;
    const extractedLocationCount = issues.filter(
      (i) => i.intake && i.intake.extractedLocation && !i.intake.extractedLocation.includes("not specified")
    ).length;
    const photoCount = issues.filter((i) => Boolean((i.intake && i.intake.photoAttached) || i.photoDataUrl)).length;

    const langCounts = {};
    for (const item of issues) {
      const lang = (item.intake && item.intake.languageDetected) || "Unknown";
      langCounts[lang] = (langCounts[lang] || 0) + 1;
    }
    const languageBreakdown =
      Object.keys(langCounts).length > 0
        ? Object.entries(langCounts)
            .sort((a, b) => b[1] - a[1])
            .map(([lang, count]) => `${lang} (${count})`)
            .join(" · ")
        : "No reports yet";

    const recentIssues = issues
      .slice()
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 3);

    // Triage Agent metrics
    const urgencyCounts = { Critical: 0, High: 0, Medium: 0, Low: 0 };
    let totalSlaHours = 0;
    for (const item of issues) {
      const urg = item.triage && item.triage.urgency;
      if (urg && urgencyCounts[urg] !== undefined) urgencyCounts[urg]++;
      totalSlaHours += (item.triage && item.triage.slaHours) || 0;
    }
    const avgSlaHours = totalReports ? Number((totalSlaHours / totalReports).toFixed(1)) : 0;
    const urgentCount = summary.criticalOrHigh;

    const topPriorityIssues = issues
      .slice()
      .sort((a, b) => {
        const aResolved = a.tracker.currentStatus === "Resolved" ? 1 : 0;
        const bResolved = b.tracker.currentStatus === "Resolved" ? 1 : 0;
        if (aResolved !== bResolved) return aResolved - bResolved;
        const aRank = (URGENCY_META[a.triage.urgency] && URGENCY_META[a.triage.urgency].rank) || 0;
        const bRank = (URGENCY_META[b.triage.urgency] && URGENCY_META[b.triage.urgency].rank) || 0;
        if (bRank !== aRank) return bRank - aRank;
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      })
      .slice(0, 3);

    container.innerHTML = `
      <section class="summary-banner">
        <div class="summary-kicker">◈ Reporter Agent · Live Neighbourhood Bulletin</div>
        <p class="summary-urdu" dir="rtl">${escapeHtml(summary.urduSummary)}</p>
        <p class="summary-english">${escapeHtml(summary.englishSummary)}</p>
        <div class="action-bar">
          <button type="button" class="btn-secondary btn-sm" id="copyDigestBtn">Copy Urdu Digest</button>
          <button type="button" class="btn-warning btn-sm" id="runAgentScanBtn">🔔 Run Tracker Reminder Check</button>
        </div>
      </section>

      <div class="agents-overview-grid">
        <section class="card">
          <div class="agent-panel-head">
            <h3>1. Intake Agent — Extraction</h3>
            <span class="badge badge-neutral">Avg ${avgConfidence}% conf.</span>
          </div>
          <dl class="kv-list">
            <div class="kv-item">
              <dt>Parsed Reports</dt>
              <dd>${totalReports} report(s)</dd>
            </div>
            <div class="kv-item">
              <dt>Extracted Locations</dt>
              <dd>${extractedLocationCount} of ${totalReports}</dd>
            </div>
            <div class="kv-item">
              <dt>Attached Photos</dt>
              <dd>${photoCount} photo(s)</dd>
            </div>
            <div class="kv-item">
              <dt>Language Breakdown</dt>
              <dd>${escapeHtml(languageBreakdown)}</dd>
            </div>
          </dl>
          <div class="agent-subhead">Recent Parsed Issues</div>
          ${
            recentIssues.length === 0
              ? `<p style="color:var(--text-muted);margin:8px 0 0;">No parsed reports available.</p>`
              : `<ul class="agent-card-list">
                  ${recentIssues
                    .map(
                      (i) => `
                    <li>
                      <a href="#issue/${escapeHtml(i.id)}" class="agent-issue-link" data-id="${escapeHtml(i.id)}">
                        ${escapeHtml(i.tracker.ticketId)}
                      </a> — ${escapeHtml(i.intake.extractedLocation)} (${escapeHtml(i.intake.languageDetected)})
                    </li>
                  `
                    )
                    .join("")}
                </ul>`
          }
        </section>

        <section class="card">
          <div class="agent-panel-head">
            <h3>2. Triage Agent — Routing &amp; Urgency</h3>
            <span class="badge ${urgentCount > 0 ? "badge-urg-High" : "badge-neutral"}">${urgentCount} urgent</span>
          </div>
          <dl class="kv-list">
            <div class="kv-item">
              <dt>Category Breakdown</dt>
              <dd>⚡ Bijli (${summary.byCat.Bijli}) · 💧 Pani (${summary.byCat.Pani}) · 🕳️ Sewerage (${summary.byCat.Sewerage}) · 🧹 Safai (${summary.byCat.Safai})</dd>
            </div>
            <div class="kv-item">
              <dt>Department Routing</dt>
              <dd>WAPDA (${summary.byDept.WAPDA}) · WASA (${summary.byDept.WASA}) · Municipal (${summary.byDept.Municipal})</dd>
            </div>
            <div class="kv-item">
              <dt>Urgency Mix</dt>
              <dd>Critical (${urgencyCounts.Critical}) · High (${urgencyCounts.High}) · Medium (${urgencyCounts.Medium}) · Low (${urgencyCounts.Low})</dd>
            </div>
            <div class="kv-item">
              <dt>Average SLA Target</dt>
              <dd>${avgSlaHours}h</dd>
            </div>
          </dl>
          <div class="agent-subhead">Top-Priority Routed Issues</div>
          ${
            topPriorityIssues.length === 0
              ? `<p style="color:var(--text-muted);margin:8px 0 0;">No routed issues available.</p>`
              : `<ul class="agent-card-list">
                  ${topPriorityIssues
                    .map(
                      (i) => `
                    <li>
                      <a href="#issue/${escapeHtml(i.id)}" class="agent-issue-link" data-id="${escapeHtml(i.id)}">
                        ${escapeHtml(i.tracker.ticketId)}
                      </a> — ${escapeHtml(i.triage.urgency)} · ${escapeHtml(i.triage.department)} (${escapeHtml(i.triage.category)}, ${i.triage.slaHours}h SLA)
                    </li>
                  `
                    )
                    .join("")}
                </ul>`
          }
        </section>

        <section class="card">
          <div class="agent-panel-head">
            <h3>3. Tracker Agent — Unresolved Past SLA</h3>
            <span class="badge ${overdueList.length > 0 ? "badge-reminder" : "badge-neutral"}">${overdueList.length} past SLA</span>
          </div>
          ${
            overdueList.length === 0
              ? `<p style="color:var(--text-muted);margin:8px 0 0;">All unresolved issues are currently within SLA.</p>`
              : `<ul class="agent-card-list">
                  ${overdueList
                    .map(
                      (i) => `
                    <li>
                      <a href="#issue/${escapeHtml(i.id)}" class="agent-issue-link overdue-link" data-id="${escapeHtml(i.id)}">
                        ${escapeHtml(i.tracker.ticketId)}
                      </a> — ${escapeHtml(i.intake.extractedLocation)} (${escapeHtml(i.triage.department)}, ${Math.round(
                        TrackerAgent.getAgeHours(i)
                      )}h elapsed, ${i.tracker.remindersSent} reminder(s))
                    </li>
                  `
                    )
                    .join("")}
                </ul>`
          }
        </section>

        <section class="card">
          <div class="agent-panel-head">
            <h3>4. Reporter Agent — Department Workload</h3>
            <span class="badge badge-neutral">${summary.active} active</span>
          </div>
          <dl class="kv-list">
            <div class="kv-item">
              <dt>WAPDA (Bijli)</dt>
              <dd>${summary.byDept.WAPDA} issue(s)</dd>
            </div>
            <div class="kv-item">
              <dt>WASA (Pani + Sewerage)</dt>
              <dd>${summary.byDept.WASA} issue(s)</dd>
            </div>
            <div class="kv-item">
              <dt>Municipal (Safai)</dt>
              <dd>${summary.byDept.Municipal} issue(s)</dd>
            </div>
            <div class="kv-item">
              <dt>Total Reminders Sent</dt>
              <dd>${summary.totalReminders}</dd>
            </div>
          </dl>
        </section>
      </div>
    `;

    document.getElementById("copyDigestBtn").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(summary.urduSummary);
        showToast("Neighbourhood Urdu summary copied.");
      } catch (e) {
        showToast("Summary ready to share.");
      }
    });

    document.getElementById("runAgentScanBtn").addEventListener("click", () => {
      runReminderScan();
      renderAgentsSummaryPage();
    });

    container.querySelectorAll(".agent-issue-link").forEach((a) => {
      a.addEventListener("click", (e) => {
        e.preventDefault();
        navigateTo("detail", a.getAttribute("data-id"));
      });
    });
  }

  // -------------------------------
  // Report Form & Photo Handling
  // -------------------------------
  function setPhotoPreview(dataUrl, name, visualCue, inferredHint) {
    stagedPhoto = {
      dataUrl,
      name: name || "site-photo.jpg",
      visualCue: visualCue || "",
      inferredHint: inferredHint || ""
    };
    document.getElementById("previewImage").src = dataUrl;
    document.getElementById("previewMetaText").textContent = stagedPhoto.name;
    document.getElementById("uploadEmpty").classList.add("hidden");
    document.getElementById("uploadPreview").classList.remove("hidden");
  }

  function clearPhotoPreview() {
    stagedPhoto = { dataUrl: null, name: null, visualCue: "", inferredHint: "" };
    document.getElementById("photoInput").value = "";
    document.getElementById("previewImage").src = "";
    document.getElementById("uploadPreview").classList.add("hidden");
    document.getElementById("uploadEmpty").classList.remove("hidden");
  }

  function handleImageFile(file) {
    if (!file || !file.type.startsWith("image/")) {
      showToast("Please select a valid image file (JPG, PNG, WebP).");
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target.result;
      // Inspect filename clues so photo-only reports also triage cleanly
      const lower = file.name.toLowerCase();
      let hint = "";
      if (/bijli|spark|pole|wire|trans/.test(lower)) hint = "Electrical transformer or pole fault";
      else if (/gutter|sewer|drain/.test(lower)) hint = "Sewerage overflow / open manhole";
      else if (/water|pipe|leak|pani/.test(lower)) hint = "Water supply pipeline leak";
      else if (/trash|garbage|kachra|waste/.test(lower)) hint = "Uncollected garbage / sanitation pile";
      setPhotoPreview(dataUrl, file.name, `${Math.round(file.size / 1024)} KB`, hint);
    };
    reader.readAsDataURL(file);
  }

  function resetPipelineUI() {
    document.getElementById("pipelineStatusBadge").textContent = "Ready";
    document.getElementById("pipelineDoneActions").classList.add("hidden");
    ["intake", "triage", "tracker", "reporter"].forEach((key) => {
      const step = document.querySelector(`.agent-step[data-agent="${key}"]`);
      const out = document.getElementById(`stepOut-${key}`);
      if (step) step.classList.remove("running", "done");
      if (out) {
        out.classList.add("hidden");
        out.innerHTML = "";
      }
    });
  }

  function runAnimatedPipeline(rawInput) {
    const submitBtn = document.getElementById("submitReportBtn");
    submitBtn.disabled = true;
    resetPipelineUI();
    document.getElementById("pipelineStatusBadge").textContent = "Running...";

    const issue = runFullPipeline(rawInput, issues.length);

    const stepSequence = [
      {
        key: "intake",
        delay: 180,
        html: `<strong>Location:</strong> ${escapeHtml(issue.intake.extractedLocation)}<br/><strong>Problem:</strong> ${escapeHtml(issue.intake.problemTitle)}`
      },
      {
        key: "triage",
        delay: 460,
        html: `<strong>Category:</strong> ${escapeHtml(issue.triage.category)} (${issue.triage.categoryUrdu}) · <strong>Dept:</strong> ${escapeHtml(issue.triage.department)} · <strong>Urgency:</strong> ${escapeHtml(issue.triage.urgency)}`
      },
      {
        key: "tracker",
        delay: 740,
        html: `<strong>Ticket:</strong> ${escapeHtml(issue.tracker.ticketId)} · <strong>Status:</strong> ${escapeHtml(issue.tracker.currentStatus)} (SLA ${issue.triage.slaHours}h)`
      },
      {
        key: "reporter",
        delay: 1020,
        html: `<div class="urdu-text" style="font-size:0.9rem;" dir="rtl">${escapeHtml(issue.reporter.urduUpdate)}</div>`
      }
    ];

    stepSequence.forEach((s, idx) => {
      setTimeout(() => {
        const stepEl = document.querySelector(`.agent-step[data-agent="${s.key}"]`);
        const outEl = document.getElementById(`stepOut-${s.key}`);
        if (stepEl) stepEl.classList.add("running");

        setTimeout(() => {
          if (stepEl) {
            stepEl.classList.remove("running");
            stepEl.classList.add("done");
          }
          if (outEl) {
            outEl.innerHTML = s.html;
            outEl.classList.remove("hidden");
          }

          if (idx === stepSequence.length - 1) {
            issues.unshift(issue);
            saveIssues(issues);
            lastCreatedIssueId = issue.id;
            document.getElementById("pipelineStatusBadge").textContent = "Complete";
            document.getElementById("pipelineDoneActions").classList.remove("hidden");
            document.getElementById("desktopIssuesCount").textContent = String(issues.length);
            submitBtn.disabled = false;
            showToast(`Ticket ${issue.tracker.ticketId} created by 4 AreaFix agents!`);
          }
        }, 180);
      }, s.delay);
    });
  }

  function runReminderScan() {
    const triggered = TrackerAgent.checkAllReminders(issues);
    if (triggered.length > 0) {
      for (const item of triggered) {
        const issue = issues.find((i) => i.tracker.ticketId === item.ticketId);
        if (issue) issue.reporter = ReporterAgent.generateUrduUpdate(issue);
      }
      saveIssues(issues);
      if (activeView === "issues") {
        renderNeighbourhoodSummary();
        renderIssuesList();
      } else if (activeView === "detail") {
        renderIssueDetail();
      }
      showToast(`Tracker Agent sent ${triggered.length} reminder(s) for overdue issues.`);
    } else {
      showToast("Tracker Agent checked all issues: no new SLA reminders due right now.");
    }
  }

  // -------------------------------
  // Initialization & Event Wiring
  // -------------------------------
  function init() {
    issues = loadIssues();

    // Navigation buttons
    document.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.addEventListener("click", () => {
        navigateTo(btn.getAttribute("data-nav"));
      });
    });

    document.getElementById("brandHomeLink").addEventListener("click", (e) => {
      e.preventDefault();
      navigateTo("issues");
    });

    document.getElementById("newReportQuickBtn").addEventListener("click", () => navigateTo("report"));

    document.getElementById("scanRemindersBtn").addEventListener("click", runReminderScan);

    document.getElementById("resetDemoBtn").addEventListener("click", () => {
      issues = createSeedIssues();
      saveIssues(issues);
      clearPhotoPreview();
      resetPipelineUI();
      renderActiveView();
      showToast("Demo reset to 5 sample neighbourhood issues.");
    });

    // Filters
    document.getElementById("searchInput").addEventListener("input", (e) => {
      filters.search = e.target.value;
      renderIssuesList();
    });
    document.getElementById("categoryFilter").addEventListener("change", (e) => {
      filters.category = e.target.value;
      renderIssuesList();
    });
    document.getElementById("departmentFilter").addEventListener("change", (e) => {
      filters.department = e.target.value;
      renderIssuesList();
    });
    document.querySelectorAll(".status-chips .chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        document.querySelectorAll(".status-chips .chip").forEach((c) => c.classList.remove("active"));
        chip.classList.add("active");
        filters.status = chip.getAttribute("data-status");
        renderIssuesList();
      });
    });

    // Sample report presets
    const SAMPLE_INPUTS = {
      bijli: {
        text: "DHA Phase 5 Khayaban-e-Badar street 4 mein transformer se dhuwan nikal raha hai aur bijli band hai",
        loc: "DHA Phase 5, Street 4"
      },
      sewerage: {
        text: "گلشنِ اقبال بلاک 7 گلی نمبر 2 میں سیوریج کا گٹر ابل رہا ہے اور گندا پانی گھروں کے باہر کھڑا ہے",
        loc: ""
      },
      pani: {
        text: "Satellite Town Block C gali 9 mein subah se peene ka pani bilkul nahi aa raha, motor khali chal rahi hai",
        loc: ""
      },
      safai: {
        text: "سمن آباد مین مارکیٹ کے باہر کچرے کے ڈرم بھر چکے ہیں، safai wala 4 din se nahi aaya",
        loc: ""
      }
    };

    document.querySelectorAll(".sample-pill").forEach((pill) => {
      pill.addEventListener("click", () => {
        const key = pill.getAttribute("data-sample");
        const sample = SAMPLE_INPUTS[key];
        if (sample) {
          document.getElementById("reportText").value = sample.text;
          document.getElementById("locationHint").value = sample.loc;
          document.getElementById("formError").classList.add("hidden");
        }
      });
    });

    // Photo uploader
    const photoInput = document.getElementById("photoInput");
    const dropzone = document.getElementById("uploadDropzone");

    document.getElementById("choosePhotoBtn").addEventListener("click", () => photoInput.click());
    photoInput.addEventListener("change", (e) => {
      if (e.target.files && e.target.files[0]) {
        handleImageFile(e.target.files[0]);
      }
    });

    document.getElementById("attachDemoPhotoBtn").addEventListener("click", () => {
      const txt = (document.getElementById("reportText").value || "").toLowerCase();
      if (/bijli|transformer|taar|wire|spark|بجلی|ٹرانسفارمر/.test(txt)) {
        setPhotoPreview(
          SAMPLE_PHOTOS.transformer,
          "transformer_site_photo.svg",
          "Transformer & overhead pole visual",
          "Electrical transformer or pole fault"
        );
      } else if (/kachra|koora|safai|garbage|کچرا|صفائی/.test(txt)) {
        setPhotoPreview(
          SAMPLE_PHOTOS.garbage,
          "sanitation_site_photo.svg",
          "Garbage pile visual",
          "Uncollected garbage pile"
        );
      } else {
        setPhotoPreview(
          SAMPLE_PHOTOS.sewerage,
          "street_drainage_photo.svg",
          "Overflowing drainage visual",
          "Overflowing sewerage drain on street"
        );
      }
    });

    document.getElementById("removePhotoBtn").addEventListener("click", clearPhotoPreview);

    dropzone.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropzone.classList.add("dragover");
    });
    dropzone.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));
    dropzone.addEventListener("drop", (e) => {
      e.preventDefault();
      dropzone.classList.remove("dragover");
      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        handleImageFile(e.dataTransfer.files[0]);
      }
    });

    // Report Form submission
    document.getElementById("reportForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const rawText = document.getElementById("reportText").value.trim();
      const locationHint = document.getElementById("locationHint").value.trim();
      const reporterName = document.getElementById("reporterName").value.trim();
      const errorEl = document.getElementById("formError");

      if (!rawText && !stagedPhoto.dataUrl) {
        errorEl.textContent = "Please describe the issue in Urdu / Roman Urdu or upload a photo.";
        errorEl.classList.remove("hidden");
        return;
      }

      errorEl.classList.add("hidden");
      runAnimatedPipeline({
        rawText,
        locationHint,
        reporterName,
        photoDataUrl: stagedPhoto.dataUrl,
        photoName: stagedPhoto.name,
        photoVisualCue: stagedPhoto.visualCue,
        photoInferredHint: stagedPhoto.inferredHint
      });
    });

    document.getElementById("openCreatedIssueBtn").addEventListener("click", () => {
      if (lastCreatedIssueId) {
        document.getElementById("reportForm").reset();
        clearPhotoPreview();
        resetPipelineUI();
        navigateTo("detail", lastCreatedIssueId);
      }
    });

    window.addEventListener("hashchange", syncFromHash);
    syncFromHash();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
