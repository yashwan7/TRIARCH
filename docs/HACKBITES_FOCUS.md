# TRIARCH | Offline hostel health and incident response

**Proposed HackBites 4.0 entry · Health · One hostel, one room, one warden**

> When a student needs help or a room shows a warning, TRIARCH alerts the hostel locally, shows the warden what changed and records how long it took someone to respond, even during an internet outage.

This is a scope recommendation. It changes no wiring, firmware or existing feature. Use the wiring review for electrical limits. Several inputs below still need an interface or physical validation.

## The decision the product helps someone make

At night a student presses SOS in Room 12. The warden needs the room, time, reason and last reliable readings. Other staff need to know whether someone has taken responsibility. An acknowledgement means someone is responding. Resolution is a separate action after a check.

The home screen should answer **Which room needs me, why, and has anyone responded?** Show an unacknowledged incident above routine readings. Use words and icons alongside colour. Explicitly label live, stale, unavailable and simulated data.

## Three views for the jury

1. **Room now** shows the room, warning reason, freshness, local network status and SOS. A details drawer contains every sensor, unit, timestamp and device health.
2. **Respond** shows a running timer, acknowledgement by a demo warden badge, and separate resolution. Keep an accessible button fallback. A badge tap alone cannot establish secure identity or room safety.
3. **Incident history** shows the timeline, time to acknowledge, time to resolve and a private local report. Use fictional roles and no resident medical data.

Keep the full dashboard available for engineering. Leave city dispatch, hospital and blood-bank browsing, carbon trading, wallets, generic chat, ledger internals and multi-building management out of the judged walkthrough. Keep the local event log, integrity checks and measured energy details behind the three views. Defer optional radio work until the core demo is reliable.

## Give every sensor a job

| Hardware | Proposed role | Boundary |
| --- | --- | --- |
| MQ135, DHT11, sound | Air trend, temperature, humidity and noise context | Relative readings only. Do not record conversations or claim calibrated pollutant concentrations or dB. |
| MQ7 | Separate experimental CO channel | Pending heater and calibration review. Leave disconnected until verified. No MQ3 is present. Update the live schema later so missing alcohol data stays unavailable. |
| Flame sensor, SOS button | Local warning input and a manual way to ask for help | The button works independently of any composite score. Use labelled synthetic fire drills. |
| PIR, IR obstacle module, ultrasonic | Recent motion, a model corridor obstruction cue and distance to an object | Show these as context. They cannot prove a room is empty, an exit is safe or a person has fallen. |
| Water probe, FC-28 | Show standing water and moisture in the soil of a model courtyard planter beside the corridor | One maintenance card for a possible overflow. Keep the soil reading separate from health scoring. |
| LDR, SG90, relay, 12 V fan, current sensor | Demonstrate daylight and routine comfort controls on a model. Measure fan use if validated. | No automatic emergency ventilation. The 0.96 W fan label is an estimate. Verify the meter can resolve 80 mA. |
| NEO-6 GPS, RC522 | Building location and warden acknowledgement | Use configured room ID indoors. Label fallback coordinates. Use fictional badges. |
| OLED, LED, buzzer, TFT | Local alerts and a proposed warden panel | Use the browser until panel power, driver and touch are verified. |

The extra motion, distance and water sensors need a new wiring review before connection. Keep all in the project inventory. If a device is unfinished, show its actual status. Never blend an unavailable channel into a reassuring green score.

The two ESP32s collect room signals. UNO Q hosts the records and dashboard. The FRDM currently demonstrates a heartbeat. A useful later extension is a visible warning when a required heartbeat goes stale. The ESP-01 and spare radios can stay in reserve. They add no required measurement.

## Five-minute live demonstration

| Time | Action | Proof |
| --- | --- | --- |
| 0:00–0:35 | Describe Room 12 and the warden's problem. Use a real observation or clearly label the scenario as hypothetical. | One beneficiary and one concrete need |
| 0:35–1:15 | Show live timestamps. Cover the LDR or move an object near a validated distance sensor. Open the full sensor drawer once. | Physical input changes the screen |
| 1:15–2:00 | Disconnect only the test network's internet uplink. Keep the local access point powered. Refresh the phone page with mobile data disabled. | Fresh local data after WAN loss |
| 2:00–3:00 | Invite a judge to press the physical SOS. Show the local indicator, room number, reason and increasing timer. | A new incident created during the outage |
| 3:00–4:00 | Tap the demo warden badge. Show acknowledged status, then resolve separately after a simulated room check. | Ownership and two distinct timestamps |
| 4:00–5:00 | Reopen the saved report. Show measured trial results, actual parts cost, remaining limits and the next pilot step. | A record survives page refresh and can be reviewed |

The current Mac relay and software outage toggle are bench aids. Only claim a physical outage demonstration after the real private-LAN path passes. If using the simulator, say so. Use no smoke, alcohol, gas or live flame. Keep certified alarms in service.

## Collect evidence before pitching

- Ask a warden how a student currently reports a problem, who handles it, and what goes missing during a shift change. Use permission for any quote. Do not invent an interview.
- Run five trials with internet and five with the WAN disconnected. Record successful alerts out of attempts, button-to-visible-alert delay, acknowledgement time and whether the report persisted. Use one stopwatch or video for cross-device latency. Keep human response time separate.
- Show the median, worst delay and failures. Report measured performance without claiming lives saved, clinical accuracy or guaranteed response times.
- Test one missing sensor and one disconnected node. Show that stale data is visible. Distinguish a WAN outage from loss of the local router or gateway.

## Team handoff

| Owner | Deliverable | Acceptance check |
| --- | --- | --- |
| Hardware | Confirm power and signal paths, then demonstrate SOS, one changing reading and badge input | Repeat after power cycling |
| Gateway | Handle absent MQ3 honestly, preserve incident state, support the private LAN and device freshness | One incident survives refresh with ordered events |
| Interface | Prepare the three-view walkthrough, timer and sensor drawer | A first-time user can find and acknowledge the room |
| Evidence and rehearsal | Interview, parts cost, timed trials, feedback and backup demonstration | Every claim has evidence or a clearly marked limitation |

For three people, share rehearsal and evidence duties. First prove SOS through acknowledgement and history. Next prove WAN loss. Then add remaining sensor groups one at a time. Keep the final rehearsal free of feature changes.

## Round strategy

The supplied HackBites 4.0 Participant Rule Book, pages 6–10 and 13, informs this recommendation. Health includes community support. Connectivity specifically concerns public access to government. The final demo, social impact and technical execution account for 65 of 100 Stage A marks. Social impact is the first tie-break.

- **Round 1, three minutes.** Explain the problem, user, one differentiator, feasibility and team plan. Ask for feedback and write it down.
- **Round 2, five minutes.** Show the working incident path and one concrete change from Round 1 feedback.
- **Stage A, five minutes.** Use the timed walkthrough above. The full sensor list belongs in questions.
- **Stage B, seven minutes.** Add pilot costs, privacy, failure cases and the evidence needed before a real hostel trial.

The team reports a correction to the pre-built work rule. Retain the organiser clarification and accurately distinguish prior work from event work when presenting.
