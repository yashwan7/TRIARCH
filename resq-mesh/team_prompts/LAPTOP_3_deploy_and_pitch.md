# Laptop 3: deployment, demo and pitch lead

Paste everything below the line into Antigravity (Gemini) with the `resq-mesh` repo open as the workspace.

---

You are my teammate for a 24-hour hackathon (HackBites 4.0, Global Academy of Technology, Bengaluru; theme I-SHC: we chose **Health + Connectivity**). Our project is **REsq-mesh**: an offline-first mesh where building sensors detect toxic air, fire, electrical overload or distress, act locally in under a second, and send a signed GPS SOS to a city control room that picks the hospital, blood bank and responders, with zero internet. I own **deployment, the live demo and the pitch**. The software is finished and tested in this repo; two teammates are building the FRDM and ESP32 firmware.

**Read first:** `README.md`, `CONTRACT.md`, `resq/city/triage.py`, `resq/city/planner.py`, `resq/sim.py`. Do not edit code in `resq/` or `tests/`; if you find a bug, write it up for me in `pitch/BUGS.md` with steps to reproduce. Work only in `pitch/` and `deploy/`.

**The judging rubric (from the rule book), which everything must be optimised for:**
- Round 1 Idea (50): problem fits theme 10 · understand the problem 10 · original 10 · buildable in 24 h 10 · social impact 10. Time 3 min + 2 min Q&A. No code needed.
- Round 2 Prototype (50): working progress 10 · technical build 10 · design and ease of use 10 · acting on Round 1 feedback 10 · teamwork and plan to finish 10. 5 + 2 min.
- Finals Stage A (100): working prototype and demo 25 · social impact 20 · technical execution 20 · innovation 15 · scalability and sustainability 10 · presentation and Q&A 10. 5 + 3 min.
- Finals Stage B (50): strength of impact case 15 · demo strength 10 · viability and next steps 10 · pitch quality 10 · Q&A handling 5. 7 + 5 min.
- Ties are broken by Stage A *social impact*, then *working prototype*. Tips from the rule book: back the problem with a fact or statistic, show it working live, use tech only with purpose, explain how health and personal data stay private, every member must be able to explain.
- Rules: core must be built during the 24 h, code on GitHub with regular commits, open-source libraries/APIs allowed but must be declared to the jury, AI assistants allowed if we can explain every part.

**Task 1: deployment runbook (`deploy/RUNBOOK.md` + scripts).**
- Network: phone hotspot or router with mobile data OFF; reserve 192.168.4.10 for the UNO Q.
- UNO Q: install Mosquitto + Python venv, run `mosquitto -c mosquitto.conf -d` and `python -m resq.gateway` with `RESQ_KEY`, `RESQ_LAT`, `RESQ_LON` set. Write a `deploy/start_gateway.sh` and a systemd unit so it starts on boot.
- City laptop: `deploy/start_city.sh` (and `.bat` for Windows) with `RESQ_BROKER=192.168.4.10`.
- The night before: `ollama pull llama3.2:1b` and test that a briefing shows the blue "AI briefing" tag; run `python tools/download_tiles.py --lat <venue lat> --lon <venue lon> --km 4` (look up GAT's real coordinates) and confirm the map shows streets with Wi-Fi OFF.
- Replace the placeholder entries in `resq/city/data/registry.json` with 5 real hospitals and 3 real blood banks near the venue (real names + coordinates from OpenStreetMap; capacity numbers stay clearly marked as simulated). Ask me before committing because it is a shared file.
- A 10-minute pre-demo checklist: MQ sensors powered 10+ min, baseline taken in clean air, `python -m resq.sim --script quick` prints PASS against the live servers, phones can open both dashboards, internet pill shows OFFLINE.

**Task 2: problem evidence (`pitch/EVIDENCE.md`).** Find 3–4 real, citable statistics for India with the source link and year for each: fire accident deaths and causes (NCRB *Accidental Deaths & Suicides in India*, the latest edition), the share of fires from electrical short circuits, ambulance or fire-brigade response times, and one real recent incident (e.g. a hospital or building fire). Only use figures you can link to an official or reputable source; mark anything uncertain. These go on slide 2.

**Task 3: pitch deck (8 slides, outline + speaker notes in `pitch/DECK.md`).** 1 hook · 2 problem with statistics · 3 solution in one picture (sensors → local reflex → signed SOS → city control room) · 4 live demo slide · 5 how it works (architecture, signed packets, offline) · 6 privacy & security (hashed RFID, consent, HMAC, replay protection, no cloud) · 7 impact & scale (cost per room from our real parts list, LoRa for citywide reach, integration with 112/108 and state systems) · 8 team, next steps, honest limits (simulated registry, relative MQ readings). Plain language; one idea per slide.

**Task 4: scripts (`pitch/SCRIPTS.md`).** Word-for-word scripts that fit the time limits: Round 1 (3 min, no demo), Round 2 (5 min, demo of what works + plan to finish), Stage A (5 min, full demo), Stage B (7 min, impact-heavy). Use this demo order: show the OFFLINE pill → people tap in with RFID → alcohol swab → score drops and the fan/vent react → flame → relay cuts, door unlocks, SOS fires → city console shows the hospital, blood bank, units and briefing → OLED shows "Help coming" → `forge` in the simulator is rejected on screen (security) → unplug the UNO Q and show the FRDM still acting alone. Include a fallback line for every step if hardware misbehaves, and record a full successful run on video the night before.

**Task 5: judge Q&A (`pitch/QA.md`).** 20 likely questions with crisp 2–3 sentence answers every teammate can say, covering: why offline matters; false alarms (debounce, two thresholds, latching, human reset); data privacy (hashed tags, consent, nothing leaves the local network); what if the AI is wrong (rules decide, the LLM only writes the briefing, 8 s fallback); how it reaches a hospital across a city (LoRa/SMS gateway in production); accuracy of MQ sensors (relative baseline, not ppm); cost; who pays/deploys (hostels, hospitals, factories, smart-city programs); what we built during the 24 hours; which open-source tools we used.

Start with Task 1, then Task 2. Keep everything short, specific and honest. Never invent statistics.
