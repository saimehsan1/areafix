/**
 * AreaFix — Seed Data (5 realistic civic issues across Bijli, Pani, Sewerage, Safai)
 */

(function (global) {
  function svgDataUrl(svgString) {
    return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svgString.trim());
  }

  const SAMPLE_PHOTOS = {
    transformer: svgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#1e293b"/>
            <stop offset="100%" stop-color="#334155"/>
          </linearGradient>
        </defs>
        <rect width="640" height="360" fill="url(#sky)"/>
        <rect y="275" width="640" height="85" fill="#475569"/>
        <rect x="275" y="70" width="22" height="215" fill="#94a3b8"/>
        <rect x="210" y="95" width="150" height="12" rx="4" fill="#cbd5e1"/>
        <rect x="235" y="120" width="100" height="75" rx="8" fill="#64748b" stroke="#e2e8f0" stroke-width="3"/>
        <path d="M0 105 Q140 130 220 101" stroke="#0f172a" stroke-width="4" fill="none"/>
        <path d="M350 101 Q490 140 640 112" stroke="#0f172a" stroke-width="4" fill="none"/>
        <polygon points="342,102 365,86 355,112 380,104 348,132 356,110" fill="#fbbf24"/>
        <circle cx="356" cy="108" r="24" fill="#f59e0b" opacity="0.28"/>
        <rect x="20" y="20" width="240" height="32" rx="8" fill="rgba(15,23,42,0.75)"/>
        <text x="34" y="41" fill="#fef3c7" font-family="sans-serif" font-size="14" font-weight="bold">Site Photo · Gulshan Block 4</text>
      </svg>
    `),
    sewerage: svgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
        <rect width="640" height="360" fill="#cbd5e1"/>
        <rect y="210" width="640" height="150" fill="#64748b"/>
        <ellipse cx="320" cy="275" rx="185" ry="42" fill="#475569" opacity="0.85"/>
        <ellipse cx="320" cy="268" rx="68" ry="22" fill="#1e293b" stroke="#94a3b8" stroke-width="6"/>
        <ellipse cx="320" cy="270" rx="52" ry="15" fill="#3b2f2f"/>
        <path d="M180 285 Q260 265 320 290 T470 280" stroke="#94a3b8" stroke-width="4" fill="none"/>
        <rect x="42" y="130" width="120" height="85" fill="#e2e8f0" stroke="#94a3b8" stroke-width="2"/>
        <rect x="470" y="115" width="130" height="100" fill="#f1f5f9" stroke="#94a3b8" stroke-width="2"/>
        <rect x="20" y="20" width="250" height="32" rx="8" fill="rgba(15,23,42,0.75)"/>
        <text x="34" y="41" fill="#f3e8ff" font-family="sans-serif" font-size="14" font-weight="bold">Site Photo · Model Town Gali 3</text>
      </svg>
    `),
    garbage: svgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
        <rect width="640" height="360" fill="#e2e8f0"/>
        <rect y="235" width="640" height="125" fill="#94a3b8"/>
        <rect x="190" y="175" width="110" height="80" rx="6" fill="#15803d"/>
        <rect x="184" y="165" width="122" height="14" rx="4" fill="#166534"/>
        <path d="M270 258 Q330 205 395 258 Z" fill="#78716c"/>
        <circle cx="325" cy="242" r="18" fill="#57534e"/>
        <circle cx="355" cy="245" r="20" fill="#a8a29e"/>
        <circle cx="382" cy="252" r="14" fill="#d97706"/>
        <rect x="20" y="20" width="245" height="32" rx="8" fill="rgba(15,23,42,0.75)"/>
        <text x="34" y="41" fill="#dcfce7" font-family="sans-serif" font-size="14" font-weight="bold">Site Photo · Shahdara Chowk</text>
      </svg>
    `)
  };

  function hoursAgoIso(hours) {
    return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
  }

  function createSeedIssues() {
    const { IntakeAgent, TriageAgent, TrackerAgent, ReporterAgent } = global.AreaFixAgents;

    // 1. Bijli (WAPDA) - In Progress + 1 reminder
    const input1 = {
      rawText: "Gulshan Block 4 gali no 7 mein kal raat se transformer se sparking ho rahi hai aur bijli band hai",
      locationHint: "",
      reporterName: "Tariq Mehmood",
      photoDataUrl: SAMPLE_PHOTOS.transformer,
      photoName: "transformer_gulshan_block4.svg"
    };
    const intake1 = IntakeAgent.run(input1);
    const triage1 = TriageAgent.run(intake1, input1);
    const created1 = hoursAgoIso(10);
    const issue1 = {
      id: "seed-issue-1",
      createdAt: created1,
      reporterName: input1.reporterName,
      rawText: input1.rawText,
      photoDataUrl: input1.photoDataUrl,
      photoName: input1.photoName,
      intake: intake1,
      triage: triage1,
      tracker: {
        ticketId: "AF-WAPDA-001",
        currentStatus: "In Progress",
        remindersSent: 1,
        lastReminderAt: hoursAgoIso(3),
        events: [
          {
            status: "Reported",
            timestamp: created1,
            actor: "Intake Agent",
            note: "Extracted Gulshan Block 4 (gali no 7) & transformer sparking hazard from Roman Urdu report.",
            type: "status"
          },
          {
            status: "Assigned",
            timestamp: hoursAgoIso(9.8),
            actor: "Tracker Agent",
            note: "Routed to WAPDA (Bijli) · Critical priority (SLA 4h).",
            type: "status"
          },
          {
            status: "Assigned",
            timestamp: hoursAgoIso(5),
            actor: "Tracker Agent (Reminder)",
            note: "Automated SLA Reminder #1 sent to WAPDA Grid Sub-Division — exceeded 4h SLA.",
            type: "reminder"
          },
          {
            status: "In Progress",
            timestamp: hoursAgoIso(3),
            actor: "WAPDA Line Crew",
            note: "Emergency maintenance van reached Gulshan Block 4; replacing burnt fuse & HT jumper.",
            type: "status"
          }
        ]
      }
    };
    issue1.reporter = ReporterAgent.generateUrduUpdate(issue1);

    // 2. Sewerage (WASA) - Assigned, Overdue + 1 reminder (Urdu Script)
    const input2 = {
      rawText: "ماڈل ٹاؤن گلی نمبر 3 میں مین گٹر کا ڈھکن ٹوٹا ہوا ہے اور سیوریج کا گندا پانی سڑک پر جمع ہے",
      locationHint: "",
      reporterName: "شازیہ بانو",
      photoDataUrl: SAMPLE_PHOTOS.sewerage,
      photoName: "gutter_model_town.svg"
    };
    const intake2 = IntakeAgent.run(input2);
    const triage2 = TriageAgent.run(intake2, input2);
    const created2 = hoursAgoIso(18);
    const issue2 = {
      id: "seed-issue-2",
      createdAt: created2,
      reporterName: input2.reporterName,
      rawText: input2.rawText,
      photoDataUrl: input2.photoDataUrl,
      photoName: input2.photoName,
      intake: intake2,
      triage: triage2,
      tracker: {
        ticketId: "AF-WASA-002",
        currentStatus: "Assigned",
        remindersSent: 1,
        lastReminderAt: hoursAgoIso(4),
        events: [
          {
            status: "Reported",
            timestamp: created2,
            actor: "Intake Agent",
            note: "Parsed Urdu script report for Model Town Gali No 3 open manhole & sewerage overflow.",
            type: "status"
          },
          {
            status: "Assigned",
            timestamp: hoursAgoIso(17.9),
            actor: "Tracker Agent",
            note: "Routed to WASA (Sewerage) · Critical priority (SLA 4h).",
            type: "status"
          },
          {
            status: "Assigned",
            timestamp: hoursAgoIso(4),
            actor: "Tracker Agent (Reminder)",
            note: "Automated SLA Reminder #1 sent to WASA Drainage Wing — unresolved past SLA.",
            type: "reminder"
          }
        ]
      }
    };
    issue2.reporter = ReporterAgent.generateUrduUpdate(issue2);

    // 3. Pani (WASA) - Reported (fresh)
    const input3 = {
      rawText: "Johar Town Block G Street 12 mein 2 din se peene ka pani nahi aa raha, WASA pipeline mein leakage lagti hai",
      locationHint: "",
      reporterName: "Usman Raza",
      photoDataUrl: null,
      photoName: null
    };
    const intake3 = IntakeAgent.run(input3);
    const triage3 = TriageAgent.run(intake3, input3);
    const created3 = hoursAgoIso(1.5);
    const issue3 = {
      id: "seed-issue-3",
      createdAt: created3,
      reporterName: input3.reporterName,
      rawText: input3.rawText,
      photoDataUrl: null,
      photoName: null,
      intake: intake3,
      triage: triage3,
      tracker: {
        ticketId: "AF-WASA-003",
        currentStatus: "Reported",
        remindersSent: 0,
        lastReminderAt: null,
        events: [
          {
            status: "Reported",
            timestamp: created3,
            actor: "Intake Agent",
            note: "Extracted Johar Town Block G Street 12 water supply outage from Roman Urdu report.",
            type: "status"
          }
        ]
      }
    };
    issue3.reporter = ReporterAgent.generateUrduUpdate(issue3);

    // 4. Safai (Municipal) - Assigned & Overdue (ready for reminder scan!)
    const input4 = {
      rawText: "شاہدرہ چوک کے پاس کچرے کا ڈھیر کئی دنوں سے پڑا ہے، badboo se guzarna mushkil ho gaya hai",
      locationHint: "Shahdara Chowk Main Market",
      reporterName: "Kamran Siddiqui",
      photoDataUrl: SAMPLE_PHOTOS.garbage,
      photoName: "safai_shahdara_chowk.svg"
    };
    const intake4 = IntakeAgent.run(input4);
    const triage4 = TriageAgent.run(intake4, input4);
    const created4 = hoursAgoIso(30);
    const issue4 = {
      id: "seed-issue-4",
      createdAt: created4,
      reporterName: input4.reporterName,
      rawText: input4.rawText,
      photoDataUrl: input4.photoDataUrl,
      photoName: input4.photoName,
      intake: intake4,
      triage: triage4,
      tracker: {
        ticketId: "AF-Municipal-004",
        currentStatus: "Assigned",
        remindersSent: 0,
        lastReminderAt: null,
        events: [
          {
            status: "Reported",
            timestamp: created4,
            actor: "Intake Agent",
            note: "Extracted bilingual Urdu + Roman Urdu report for Shahdara Chowk waste pile.",
            type: "status"
          },
          {
            status: "Assigned",
            timestamp: hoursAgoIso(29.8),
            actor: "Tracker Agent",
            note: "Routed to Municipal (Safai) · High priority (SLA 12h).",
            type: "status"
          }
        ]
      }
    };
    issue4.reporter = ReporterAgent.generateUrduUpdate(issue4);

    // 5. Bijli (WAPDA) - Resolved (Full 4-stage lifecycle)
    const input5 = {
      rawText: "Iqbal Town Ravi Block gali 5 mein bijli ka taar latak raha tha aur street light kharab thi",
      locationHint: "",
      reporterName: "Sanaullah Khan",
      photoDataUrl: null,
      photoName: null
    };
    const intake5 = IntakeAgent.run(input5);
    const triage5 = TriageAgent.run(intake5, input5);
    const created5 = hoursAgoIso(40);
    const issue5 = {
      id: "seed-issue-5",
      createdAt: created5,
      reporterName: input5.reporterName,
      rawText: input5.rawText,
      photoDataUrl: null,
      photoName: null,
      intake: intake5,
      triage: triage5,
      tracker: {
        ticketId: "AF-WAPDA-005",
        currentStatus: "Resolved",
        remindersSent: 0,
        lastReminderAt: null,
        events: [
          {
            status: "Reported",
            timestamp: created5,
            actor: "Intake Agent",
            note: "Extracted Iqbal Town Ravi Block gali 5 hanging wire complaint.",
            type: "status"
          },
          {
            status: "Assigned",
            timestamp: hoursAgoIso(39.5),
            actor: "Tracker Agent",
            note: "Routed to WAPDA (Bijli) · High priority.",
            type: "status"
          },
          {
            status: "In Progress",
            timestamp: hoursAgoIso(34),
            actor: "WAPDA Field Team",
            note: "Lineman crew secured overhead cable and replaced faulty street-light relay.",
            type: "status"
          },
          {
            status: "Resolved",
            timestamp: hoursAgoIso(28),
            actor: "WAPDA Field Team",
            note: "Voltage tested normal and street light restored. Verified by Tracker Agent.",
            type: "status"
          }
        ]
      }
    };
    issue5.reporter = ReporterAgent.generateUrduUpdate(issue5);

    return [issue1, issue2, issue3, issue4, issue5];
  }

  global.AreaFixSeed = {
    SAMPLE_PHOTOS,
    createSeedIssues
  };
})(window);
