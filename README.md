# AreaFix — Neighbourhood Civic-Issues Agent

AreaFix is a mobile-friendly web app where residents report neighbourhood civic issues (electricity, water, sewerage, cleanliness) in **Urdu (اردو)**, **Roman Urdu**, or by **uploading a photo**. Four specialized agents collaborate end-to-end:

1. **Intake Agent** (`IntakeAgent`): Extracts location (mohalla, block, street/gali, landmark) and problem summary from Urdu, Roman Urdu, or photo metadata.
2. **Triage Agent** (`TriageAgent`): Categorises into `Bijli` / `Pani` / `Sewerage` / `Safai`, sets urgency (`Critical` / `High` / `Medium` / `Low`) with SLA, and routes to `WAPDA` / `WASA` / `Municipal`.
3. **Tracker Agent** (`TrackerAgent`): Maintains the status timeline (`Reported → Assigned → In Progress → Resolved`) and dispatches SLA reminders for unresolved overdue issues.
4. **Reporter Agent** (`ReporterAgent`): Generates Urdu status updates (`اردو`) and a live neighbourhood summary digest.

## Pages
- **Issues List** (`#issues`): Filterable list with status steppers, reminder badges, and the Reporter Agent's Neighbourhood Summary.
- **Report Form** (`#report`): Urdu / Roman Urdu input, photo upload (with drag & drop), quick sample chips, and live 4-agent pipeline execution.
- **Issue Detail** (`#issue/<id>`): Full extraction/triage breakdown, interactive 4-stage timeline, manual reminder dispatch, and copyable Urdu status update.
- **Summary & Agents** (`#agents`): Department workload breakdown and SLA reminder queue.

## Running Locally
- **Direct file**: Open `index.html` in any modern browser.
- **Local server (Windows PowerShell)**:
  ```powershell
  .\serve.ps1
  ```
  Then open `http://localhost:8765/`.
