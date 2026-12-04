/**
 * AreaFix — Four Collaborating Civic-Issues Agents
 * 1. IntakeAgent: Extracts location & problem from Urdu / Roman Urdu / Photo
 * 2. TriageAgent: Categorises (Bijli/Pani/Sewerage/Safai), sets urgency, picks department (WAPDA/WASA/Municipal)
 * 3. TrackerAgent: Maintains status timeline (Reported -> Assigned -> In Progress -> Resolved) & sends reminders
 * 4. ReporterAgent: Generates Urdu status updates & neighbourhood summary
 */

(function (global) {
  const STATUS_FLOW = ["Reported", "Assigned", "In Progress", "Resolved"];

  const CATEGORY_META = {
    Bijli: {
      urdu: "بجلی",
      english: "Electricity",
      department: "WAPDA",
      departmentUrdu: "واپڈا (WAPDA)",
      icon: "⚡"
    },
    Pani: {
      urdu: "پانی",
      english: "Water Supply",
      department: "WASA",
      departmentUrdu: "واسا (WASA)",
      icon: "💧"
    },
    Sewerage: {
      urdu: "سیوریج",
      english: "Sewerage & Drainage",
      department: "WASA",
      departmentUrdu: "واسا (WASA)",
      icon: "🕳️"
    },
    Safai: {
      urdu: "صفائی",
      english: "Cleanliness & Waste",
      department: "Municipal",
      departmentUrdu: "میونسپل کارپوریشن (Municipal)",
      icon: "🧹"
    }
  };

  const URGENCY_META = {
    Critical: { urdu: "انتہائی فوری", slaHours: 4, rank: 4 },
    High: { urdu: "زیادہ فوری", slaHours: 12, rank: 3 },
    Medium: { urdu: "درمیانہ", slaHours: 24, rank: 2 },
    Low: { urdu: "معمول", slaHours: 48, rank: 1 }
  };

  function hasUrduScript(text) {
    return /[\u0600-\u06FF]/.test(text || "");
  }

  function hasLatinScript(text) {
    return /[a-zA-Z]/.test(text || "");
  }

  function detectLanguage(text) {
    const urdu = hasUrduScript(text);
    const latin = hasLatinScript(text);
    if (urdu && latin) return "Urdu + Roman Urdu";
    if (urdu) return "Urdu (اردو)";
    if (latin) return "Roman Urdu";
    return "Photo / Visual Report";
  }

  // -------------------------------
  // 1. INTAKE AGENT
  // -------------------------------
  const IntakeAgent = {
    name: "Intake Agent",

    /**
     * Extract location phrases from Urdu or Roman Urdu text.
     */
    extractLocation(rawText, locationHint) {
      const text = (rawText || "").trim();
      const hint = (locationHint || "").trim();

      const candidates = [];

      // Known neighbourhood / city sector patterns (Roman Urdu & English)
      const romanPatterns = [
        /\b((?:gulshan(?:[- ]e[- ]iqbal)?|johar town|model town|dha|defence|clifton|saddar|nazimabad|north nazimabad|bahria town|faisal town|garden town|iqbal town|shadman|ichhra|wapda town|valencia|liaquatabad|korangi|malir|orangi|pechs|tariq road|satellite town|cantt|lalazar|chaklala|g-\d+|f-\d+|i-\d+|e-\d+|sector\s+[a-z0-9-]+)(?:[\s,]+(?:block|phase|street|st|gali|lane|sector|road|chowk|colony|mohalla)[\s#:.-]*[a-z0-9-]+)*)/gi,
        /\b((?:block|sector|phase|mohalla|colony)\s+[a-z0-9-]+(?:[\s,]+(?:gali|street|st|lane|road)[\s#no.:-]*[a-z0-9-]+)?)/gi,
        /\b((?:gali|street|st|lane)\s*(?:no\.?|number|#)?\s*[a-z0-9-]+(?:[\s,]+(?:near|ke paas|pass|chowk|masjid|school|park|market)\s+[a-z0-9\s-]+)?)/gi,
        /\b((?:near|opposite|ke paas|samne)\s+[a-z0-9'-]+(?:\s+[a-z0-9'-]+){0,3})/gi
      ];

      for (const re of romanPatterns) {
        const matches = text.match(re);
        if (matches) {
          for (const m of matches) {
            const clean = m.replace(/\s+/g, " ").replace(/[.,;]+$/, "").trim();
            if (clean.length >= 4) candidates.push(clean);
          }
        }
      }

      // Urdu script location extraction
      const urduLocationRegex =
        /(?:گلی\s*(?:نمبر)?\s*[\u06F0-\u06F90-9]+|بلاک\s*[A-Za-z\u0600-\u06FF0-9]+|سیکٹر\s*[A-Za-z\u0600-\u06FF0-9-]+|محلہ\s+[\u0600-\u06FF]+(?:\s+[\u0600-\u06FF]+)?|ماڈل ٹاؤن|گلشن(?:[\u064B-\u065F\s]*اقبال)?|جوہر ٹاؤن|ڈیفنس|کلفٹن|ناظم آباد|صدر|شاہدرہ|واپڈا ٹاؤن|فیصل ٹاؤن|اقبال ٹاؤن|گارڈن ٹاؤن|سمن آباد|چوک\s+[\u0600-\u06FF]+)/g;
      const urduMatches = text.match(urduLocationRegex);
      if (urduMatches) {
        candidates.push(urduMatches.join("، "));
      }

      // Deduplicate & choose richest candidate
      let extracted = "";
      if (candidates.length > 0) {
        const unique = [...new Set(candidates.map((c) => c.trim()))];
        unique.sort((a, b) => b.length - a.length);
        extracted = unique[0];
        // Combine if a second distinct detail (e.g. gali + area) isn't already inside the first
        if (unique[1] && !extracted.toLowerCase().includes(unique[1].toLowerCase())) {
          extracted = `${extracted} (${unique[1]})`;
        }
      }

      if (hint && extracted) {
        const hintWords = hint
          .toLowerCase()
          .split(/[\s,.-]+/)
          .filter((w) => w.length >= 2);
        const extLower = extracted.toLowerCase();
        const hasNewToken = hintWords.some((w) => !extLower.includes(w));
        if (hasNewToken) {
          return `${extracted} — ${hint}`;
        }
      }
      if (extracted) return extracted;
      if (hint) return hint;
      return "Neighbourhood Zone (Location pin not specified)";
    },

    /**
     * Summarize the core problem from text and/or uploaded photo clues.
     */
    extractProblem(rawText, photoMeta) {
      const text = (rawText || "").trim();
      const photoNote = photoMeta && photoMeta.hasPhoto
        ? `Photo attached (${photoMeta.name || "evidence.jpg"}${photoMeta.visualCue ? `, ${photoMeta.visualCue}` : ""})`
        : null;

      if (!text && photoNote) {
        const inferred = photoMeta.inferredHint || "Civic infrastructure hazard visible in uploaded photo";
        return {
          title: inferred,
          problemSummary: `${inferred}. ${photoNote}.`,
          photoNote
        };
      }

      // Build concise English/normalized title + keep full essence
      const lower = text.toLowerCase();
      let title = "";

      if (/transformer|tar|taar|wire|spark|bijli|light|کھمبا|ٹرانسفارمر|بجلی|تار/.test(lower)) {
        if (/spark|dhuwan|aag|jal|dhamaak|پھٹ|آگ|دھواں|شارٹ/.test(lower)) {
          title = "Transformer sparking / electrical fault";
        } else if (/taar|tar|wire|khamba|pole|لٹک|تار|کھمبا/.test(lower)) {
          title = "Hanging / damaged electricity wire or pole";
        } else {
          title = "Prolonged electricity outage / voltage fault";
        }
      } else if (/gutter|gatar|sewer|naali|nali|drain|overflow|گٹر|سیوریج|نالی|گندا پانی/.test(lower)) {
        if (/dhakkan|cover|open|khula|ڈھکن|کھلا/.test(lower)) {
          title = "Open manhole / overflowing sewerage line";
        } else {
          title = "Blocked & overflowing sewerage drainage";
        }
      } else if (/pani|water|pipeline|pipe|tanki|motor|supply|پانی|پائپ|ٹینکی|نل/.test(lower)) {
        if (/ganda|badboo|dirty|sewage|گندا|بدبو|آلودہ/.test(lower)) {
          title = "Contaminated / foul-smelling drinking water";
        } else if (/leak|phat|toot|beh|رساؤ|پھٹ|ٹوٹ/.test(lower)) {
          title = "Burst water pipeline / major leakage";
        } else {
          title = "No water supply / low line pressure";
        }
      } else if (/kachra|koora|garbage|safai|waste|dump|گندگی|کچرا|کوڑا|صفائی/.test(lower)) {
        title = "Uncollected garbage pile & sanitation hazard";
      } else {
        title = text.length > 68 ? text.slice(0, 65) + "..." : text;
      }

      return {
        title,
        problemSummary: photoNote ? `${text} [${photoNote}]` : text,
        photoNote
      };
    },

    run(input) {
      const language = detectLanguage(input.rawText);
      const location = this.extractLocation(input.rawText, input.locationHint);
      const photoMeta = {
        hasPhoto: Boolean(input.photoDataUrl),
        name: input.photoName || "",
        visualCue: input.photoVisualCue || "",
        inferredHint: input.photoInferredHint || ""
      };
      const problem = this.extractProblem(input.rawText, photoMeta);

      return {
        agent: this.name,
        languageDetected: language,
        extractedLocation: location,
        problemTitle: problem.title,
        problemSummary: problem.problemSummary,
        photoAttached: photoMeta.hasPhoto,
        photoNote: problem.photoNote,
        confidence: input.rawText ? (location.includes("not specified") ? 0.82 : 0.95) : 0.78
      };
    }
  };

  // -------------------------------
  // 2. TRIAGE AGENT
  // -------------------------------
  const TriageAgent = {
    name: "Triage Agent",

    run(intakeResult, rawInput) {
      const textOnly = `${rawInput.rawText || ""} ${intakeResult.problemTitle || ""}`.toLowerCase().trim();
      const photoOnly = `${rawInput.photoName || ""} ${rawInput.photoInferredHint || ""}`.toLowerCase().trim();
      const combined = `${textOnly} ${photoOnly}`.trim();

      // Score each of the 4 civic categories (explicit citizen text outweighs photo hint 3:1)
      const scores = {
        Bijli: 0,
        Pani: 0,
        Sewerage: 0,
        Safai: 0
      };

      const rules = {
        Bijli: [
          "bijli", "wapda", "lesco", "kelectric", "k-electric", "iesco", "transformer",
          "feeder", "meter", "khamba", "pole", "taar", "wire", "spark", "load shedding",
          "loadshedding", "voltage", "current", "light nahi", "power", "بجلی", "واپڈا",
          "ٹرانسفارمر", "کھمبا", "تار", "شارٹ", "میٹر"
        ],
        Sewerage: [
          "sewerage", "sewer", "gutter", "gatar", "naali", "nali", "drain", "manhole",
          "dhakkan", "choke", "block", "overflow", "ganda pani", "گٹر", "سیوریج",
          "نالی", "ڈھکن", "گندا پانی", "ابل"
        ],
        Pani: [
          "pani", "paani", "water", "wasa", "pipeline", "pipe", "supply", "tanki",
          "boring", "motor", "tap", "peene", "nal", "پانی", "پائپ", "نل", "پینے", "سپلائی"
        ],
        Safai: [
          "safai", "kachra", "koora", "kooda", "garbage", "trash", "waste", "dump",
          "sweeper", "dustbin", "gandagi", "badboo", "municipal", "صفائی", "کچرا",
          "کوڑا", "گندگی", "بدبو", "کچرے"
        ]
      };

      const hasCitizenText = Boolean((rawInput.rawText || "").trim());
      for (const [cat, keywords] of Object.entries(rules)) {
        for (const kw of keywords) {
          const pts = kw.length > 4 ? 2 : 1;
          if (textOnly.includes(kw)) {
            scores[cat] += pts * 3;
          }
          if (!hasCitizenText && photoOnly.includes(kw)) {
            scores[cat] += pts;
          }
        }
      }

      // Tie-breaker: if "ganda pani" appears with gutter/street context in primary text, prefer Sewerage
      const tieSource = hasCitizenText ? textOnly : photoOnly;
      if (tieSource.includes("gutter") || tieSource.includes("گٹر") || tieSource.includes("سیوریج")) {
        scores.Sewerage += 3;
      }

      let bestCategory = "Safai";
      let maxScore = -1;
      for (const [cat, sc] of Object.entries(scores)) {
        if (sc > maxScore) {
          maxScore = sc;
          bestCategory = cat;
        }
      }
      if (maxScore === 0) {
        bestCategory = "Safai";
      }

      const catMeta = CATEGORY_META[bestCategory];
      const department = catMeta.department;

      // Urgency classification
      let urgency = "Medium";
      let reason = "Standard neighbourhood service disruption requiring scheduled dispatch.";

      const isCritical =
        /spark|aag|fire|current|shock|live wire|electroc|burst|khula gutter|open manhole|baccha|hospital|school|دھواں|آگ|کرنٹ|شارٹ|کھلا گٹر|ڈھکن ٹوٹا/.test(
          combined
        );
      const isHigh =
        /kal se|2 din|3 din|dinon|raat se|overflow|band hai|nahi aa|blocked|contaminated|ganda|دور|کئی دن|رات سے|بند ہے|ابل رہا/.test(
          combined
        );
      const isLow = /minor|halka|routine|trim|معمولی/.test(combined);

      if (isCritical) {
        urgency = "Critical";
        reason = "Immediate safety or public-health hazard detected (sparking/live wire, open manhole, or major burst).";
      } else if (isHigh) {
        urgency = "High";
        reason = "Extended essential-service outage or severe street flooding/waste accumulation.";
      } else if (isLow) {
        urgency = "Low";
        reason = "Localized low-risk maintenance request.";
      }

      const urgMeta = URGENCY_META[urgency];

      return {
        agent: this.name,
        category: bestCategory,
        categoryUrdu: catMeta.urdu,
        categoryIcon: catMeta.icon,
        department,
        departmentUrdu: catMeta.departmentUrdu,
        urgency,
        urgencyUrdu: urgMeta.urdu,
        slaHours: urgMeta.slaHours,
        reasoning: reason
      };
    }
  };

  // -------------------------------
  // 3. TRACKER AGENT
  // -------------------------------
  const TrackerAgent = {
    name: "Tracker Agent",

    createInitialTimeline(ticketId, triageResult, nowIso) {
      const t1 = nowIso || new Date().toISOString();
      const t2Date = new Date(new Date(t1).getTime() + 2000).toISOString();

      return {
        ticketId,
        currentStatus: "Assigned",
        remindersSent: 0,
        lastReminderAt: null,
        events: [
          {
            status: "Reported",
            timestamp: t1,
            actor: "Intake Agent",
            note: "Citizen report parsed and logged into AreaFix civic queue.",
            type: "status"
          },
          {
            status: "Assigned",
            timestamp: t2Date,
            actor: "Tracker Agent",
            note: `Routed to ${triageResult.department} (${triageResult.category}) · ${triageResult.urgency} priority (SLA ${triageResult.slaHours}h).`,
            type: "status"
          }
        ]
      };
    },

    getAgeHours(issue, referenceNowMs) {
      const now = referenceNowMs || Date.now();
      const created = new Date(issue.createdAt).getTime();
      return Math.max(0, (now - created) / (1000 * 60 * 60));
    },

    isOverdue(issue, referenceNowMs) {
      if (issue.tracker.currentStatus === "Resolved") return false;
      const ageHours = this.getAgeHours(issue, referenceNowMs);
      return ageHours >= issue.triage.slaHours;
    },

    sendReminder(issue, manual = false) {
      if (issue.tracker.currentStatus === "Resolved") {
        return { sent: false, reason: "Already resolved" };
      }
      const nextCount = (issue.tracker.remindersSent || 0) + 1;
      const nowIso = new Date().toISOString();
      const dept = issue.triage.department;
      const ageHrs = Math.round(this.getAgeHours(issue));

      const note = manual
        ? `Reminder #${nextCount} dispatched by Tracker Agent to ${dept} Supervisor (${issue.tracker.ticketId}) — unresolved for ${ageHrs}h.`
        : `Automated SLA Reminder #${nextCount} sent to ${dept} Control Desk — exceeded ${issue.triage.slaHours}h SLA (${ageHrs}h elapsed).`;

      issue.tracker.remindersSent = nextCount;
      issue.tracker.lastReminderAt = nowIso;
      issue.tracker.events.push({
        status: issue.tracker.currentStatus,
        timestamp: nowIso,
        actor: "Tracker Agent (Reminder)",
        note,
        type: "reminder"
      });

      return { sent: true, count: nextCount, note };
    },

    checkAllReminders(issues) {
      const triggered = [];
      for (const issue of issues) {
        if (issue.tracker.currentStatus !== "Resolved" && this.isOverdue(issue)) {
          // Avoid duplicate auto-reminder within 1 hour unless none sent yet
          const lastRem = issue.tracker.lastReminderAt
            ? new Date(issue.tracker.lastReminderAt).getTime()
            : 0;
          const hoursSinceLast = (Date.now() - lastRem) / (1000 * 60 * 60);
          if (!lastRem || hoursSinceLast >= 1) {
            const res = this.sendReminder(issue, false);
            if (res.sent) triggered.push({ ticketId: issue.tracker.ticketId, count: res.count });
          }
        }
      }
      return triggered;
    },

    advanceStatus(issue, targetStatus, customNote) {
      if (!STATUS_FLOW.includes(targetStatus)) return false;
      const nowIso = new Date().toISOString();
      const dept = issue.triage.department;
      const defaultNotes = {
        Reported: "Complaint logged in queue.",
        Assigned: `Assigned to ${dept} field team.`,
        "In Progress": `${dept} field crew dispatched on site and repair work is underway.`,
        Resolved: `${dept} verified resolution and closed ticket ${issue.tracker.ticketId}.`
      };

      issue.tracker.currentStatus = targetStatus;
      issue.tracker.events.push({
        status: targetStatus,
        timestamp: nowIso,
        actor: targetStatus === "Resolved" ? `${dept} Field Team` : "Tracker Agent",
        note: customNote || defaultNotes[targetStatus],
        type: "status"
      });
      return true;
    }
  };

  // -------------------------------
  // 4. REPORTER AGENT
  // -------------------------------
  const ReporterAgent = {
    name: "Reporter Agent",

    generateUrduUpdate(issue) {
      const catMeta = CATEGORY_META[issue.triage.category] || CATEGORY_META.Safai;
      const status = issue.tracker.currentStatus;
      const loc = issue.intake.extractedLocation;
      const deptUrdu = catMeta.departmentUrdu;
      const ticket = issue.tracker.ticketId;
      const reminders = issue.tracker.remindersSent || 0;

      const statusLinesUrdu = {
        Reported: `آپ کی ${catMeta.urdu} کی شکایت (${ticket}) درج کر لی گئی ہے اور جلد متعلقہ محکمے کو بھجوائی جا رہی ہے۔`,
        Assigned: `آپ کے علاقے (${loc}) میں ${catMeta.urdu} کا مسئلہ ${deptUrdu} کو تفویض کر دیا گیا ہے۔`,
        "In Progress": `${loc} میں ${catMeta.urdu} کے مسئلے پر ${deptUrdu} کی ٹیم موقع پر کام کر رہی ہے۔`,
        Resolved: `خوشخبری! ${loc} میں ${catMeta.urdu} کا مسئلہ ${deptUrdu} کی جانب سے حل کر دیا گیا ہے۔`
      };

      const statusLinesRoman = {
        Reported: `Aap ki ${issue.triage.category} ki shikayat (${ticket}) darj ho gayi hai.`,
        Assigned: `${loc} mein ${issue.triage.category} ka masla ${issue.triage.department} ko assign kar diya gaya hai.`,
        "In Progress": `${loc} mein ${issue.triage.category} ke masle par ${issue.triage.department} ki team kaam kar rahi hai.`,
        Resolved: `${loc} mein ${issue.triage.category} ka masla ${issue.triage.department} ne hal kar diya hai.`
      };

      let urdu = statusLinesUrdu[status] || statusLinesUrdu.Assigned;
      let roman = statusLinesRoman[status] || statusLinesRoman.Assigned;

      if (status !== "Resolved") {
        urdu += ` ترجیح: ${issue.triage.urgencyUrdu}۔`;
        if (reminders > 0) {
          urdu += ` تاخیر کی وجہ سے متعلقہ محکمے کو ${reminders} یاددہانی بھیج دی گئی ہے۔`;
          roman += ` (${reminders} reminder ${issue.triage.department} ko bheja ja chuka hai.)`;
        }
      }

      return {
        agent: this.name,
        urduUpdate: urdu,
        romanUpdate: roman,
        generatedAt: new Date().toISOString()
      };
    },

    generateNeighbourhoodSummary(issues) {
      const total = issues.length;
      const resolved = issues.filter((i) => i.tracker.currentStatus === "Resolved").length;
      const active = total - resolved;
      const criticalOrHigh = issues.filter(
        (i) => i.tracker.currentStatus !== "Resolved" && (i.triage.urgency === "Critical" || i.triage.urgency === "High")
      ).length;
      const overdueCount = issues.filter((i) => TrackerAgent.isOverdue(i)).length;
      const totalReminders = issues.reduce((sum, i) => sum + (i.tracker.remindersSent || 0), 0);

      const byCat = { Bijli: 0, Pani: 0, Sewerage: 0, Safai: 0 };
      const byDept = { WAPDA: 0, WASA: 0, Municipal: 0 };
      for (const item of issues) {
        if (byCat[item.triage.category] !== undefined) byCat[item.triage.category]++;
        if (byDept[item.triage.department] !== undefined) byDept[item.triage.department]++;
      }

      // Find top active category (counting unresolved issues first, handling ties)
      const activeByCat = { Bijli: 0, Pani: 0, Sewerage: 0, Safai: 0 };
      for (const item of issues) {
        if (item.tracker.currentStatus !== "Resolved" && activeByCat[item.triage.category] !== undefined) {
          activeByCat[item.triage.category]++;
        }
      }
      const sourceCounts = active > 0 ? activeByCat : byCat;
      const maxCatCount = Math.max(...Object.values(sourceCounts));
      const topCats = Object.entries(sourceCounts)
        .filter(([, n]) => n === maxCatCount && n > 0)
        .map(([c]) => `${CATEGORY_META[c].urdu} (${c})`);
      const topCatLabel = topCats.length > 0 ? topCats.join(" اور ") : `${CATEGORY_META.Bijli.urdu} (Bijli)`;

      const urduSummary =
        total === 0
          ? "علاقے میں اس وقت کوئی فعال شہری شکایت درج نہیں ہے۔"
          : `علاقے کا خلاصہ: کل ${total} شکایات میں سے ${active} زیرِ التوا اور ${resolved} حل ہو چکی ہیں۔ نمایاں مسائل ${topCatLabel} سے متعلق ہیں۔ ${
              criticalOrHigh > 0 ? `${criticalOrHigh} فوری نوعیت کے مسائل پر توجہ درکار ہے` : "تمام مسائل معمول کے مطابق زیرِ کار ہیں"
            }${totalReminders > 0 ? `، اور متعلقہ محکموں کو کل ${totalReminders} یاددہانیاں ارسال کی جا چکی ہیں۔` : "۔"}`;

      const englishSummary = `${active} active and ${resolved} resolved issues across WAPDA (${byDept.WAPDA}), WASA (${byDept.WASA}), and Municipal (${byDept.Municipal}). ${overdueCount} unresolved issue(s) past SLA.`;

      return {
        total,
        active,
        resolved,
        criticalOrHigh,
        overdueCount,
        totalReminders,
        byCat,
        byDept,
        urduSummary,
        englishSummary
      };
    }
  };

  /**
   * Run all 4 agents sequentially for a newly submitted report.
   */
  function runFullPipeline(rawInput, existingCount) {
    const nowIso = new Date().toISOString();
    const intake = IntakeAgent.run(rawInput);
    const triage = TriageAgent.run(intake, rawInput);
    const seq = String((existingCount || 0) + 1).padStart(3, "0");
    const ticketId = `AF-${triage.department}-${seq}`;
    const tracker = TrackerAgent.createInitialTimeline(ticketId, triage, nowIso);

    const issue = {
      id: `issue-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: nowIso,
      reporterName: (rawInput.reporterName || "").trim() || "Neighbourhood Resident",
      rawText: (rawInput.rawText || "").trim() || intake.problemTitle,
      photoDataUrl: rawInput.photoDataUrl || null,
      photoName: rawInput.photoName || null,
      intake,
      triage,
      tracker,
      reporter: null
    };

    issue.reporter = ReporterAgent.generateUrduUpdate(issue);
    return issue;
  }

  global.AreaFixAgents = {
    STATUS_FLOW,
    CATEGORY_META,
    URGENCY_META,
    IntakeAgent,
    TriageAgent,
    TrackerAgent,
    ReporterAgent,
    runFullPipeline
  };
})(window);
