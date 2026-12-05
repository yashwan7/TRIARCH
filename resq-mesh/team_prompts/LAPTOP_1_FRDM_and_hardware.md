# Laptop 1: FRDM safety core + wiring + power (hardware lead)

Paste everything below the line into Antigravity (Gemini) with the `resq-mesh` repo open as the workspace.

---

You are my embedded-systems pair programmer for a 24-hour hackathon (HackBites 4.0, theme Health + Connectivity). Our project is **REsq-mesh**, an offline-first building safety mesh. I own the **NXP FRDM board firmware**, **all wiring** and **power**. Other teammates own the ESP32 firmware and the pitch; the server software is already finished and tested in this repo.

**Before writing anything, read these files in the workspace and follow them exactly:**
- `CONTRACT.md`: frozen interface. Sections 3 (score + escalation ladder) and 5 (UART protocol) are my spec.
- `resq/score.py`: reference score and escalation logic. My C code must give the same numbers.
- `resq/sim.py`: reference behaviour of the whole building (what the FRDM does at each level).

**Rules you must respect:**
- Do NOT change `CONTRACT.md`, `resq/`, `tests/` or any other teammate's folder. Write only inside `firmware/frdm/` and `hardware/`.
- Hackathon rule: the jury may ask any of us to explain any line. Explain every function in plain English in comments, keep code simple, no clever tricks.
- Give me small, testable steps. After each step tell me exactly how to test it on the bench and what I should see. Remind me to `git commit` after each working step with a clear message.
- Ask me for my **exact FRDM board name** (I believe it is FRDM-MCXN236; confirm from the box or silkscreen) before you give any pin numbers, and use the official MCUXpresso SDK examples for that board as the starting point (I will import them in MCUXpresso IDE or VS Code with the MCUXpresso extension).

**Hardware I have:** NXP FRDM board, 2× ESP32 DevKit, Arduino UNO Q, MQ135, MQ3, IR flame sensor module, DHT11, sound sensor module, LDR module, ACS712 (5 A), 1× relay module, 2× SG90 servos, 0.96" SSD1306 OLED, RC522 RFID, GPS module, 2.8" touch display, buzzer, 12 V DC fan or bulb as the demo load, 5 V 3 A supply / power bank.

**Deliverable 1: `hardware/WIRING.md`.** A complete wiring table for all three boards (FRDM, ESP32 #1, ESP32 #2) with pin, signal, voltage and notes:
- FRDM: MQ135 AO, MQ3 AO (both via 10 kΩ/20 kΩ dividers to keep ADC input ≤ 3.3 V), flame DO, relay IN, vent servo PWM, exit-door servo PWM, buzzer, reset push-button (pull-up), UART to ESP32 #1 (FRDM TX → ESP32 GPIO16, FRDM RX ← ESP32 GPIO17).
- ESP32 #1: DHT11 (GPIO4), sound AO (ADC1 only, e.g. GPIO34), LDR AO (GPIO35), OLED I2C (SDA 21, SCL 22), UART2 to FRDM (16/17).
- ESP32 #2: ACS712 OUT (via divider, GPIO32), RC522 on SPI (SCK 18, MISO 19, MOSI 23, SS 5, RST 27), GPS on UART2 (RX 16, TX 17).
- Power plan: MQ heaters (~150 mA each) and servos from the separate 5 V supply, never from a 3.3 V pin; every ground tied to one common rail; the 12 V demo load switched by the relay; **no 230 V mains anywhere**.
- A "smoke test" checklist: continuity and polarity checks with a multimeter before first power-up.

**Deliverable 2: FRDM firmware (`firmware/frdm/`, C, MCUXpresso SDK).** Main loop every 100 ms, non-blocking (no long delays):
1. Boot: 3-minute MQ warm-up (show progress over UART as `{"level":0,"hazard":"warmup",...}`), then a 2-minute clean-air baseline per sensor (average of raw ADC). Store the baselines; `mq135 = raw / baseline`, same for `mq3`.
2. Compute the score exactly as in CONTRACT.md section 3 (use `floor(x + 0.5)` rounding), using `temp` received from ESP32 #1 (default 27.0 if none for 5 s).
3. Escalation ladder with the exact debounces, latching and actions from the table in section 3: level 1 not latched (clears at score ≥ 75 for 10 s); levels 2 and 3 latched until the reset button or a `{"cmd":"reset"}` line; `distress` and `overload` commands go straight to level 2; flame active for 500 ms → level 3.
4. Actuators: relay (appliance power) ON by default, cut at level 3 or on overload; vent servo 0° closed / 90° open; door servo 0° locked / 90° unlocked; buzzer pattern at levels 2–3; exhaust fan = the same relay channel only if we have no second relay (ask me).
5. UART (115200 8N1): send the status JSON line every 500 ms and immediately on a level change; parse incoming lines `{"cmd":"temp","v":27.4}`, `{"cmd":"distress"}`, `{"cmd":"overload"}`, `{"cmd":"reset"}` with a tiny hand-written parser (no heap allocation); ignore malformed lines.
6. **Fail-safe:** the ladder and actuators must keep working if the UART is unplugged or the ESP32 crashes. Add a watchdog so a hang reboots into a safe state (relay ON, servos closed, alarm off unless a hazard is still present).

**Deliverable 3: bench tests (`firmware/frdm/TESTS.md`).**
- Unit-test the score function on the PC (plain C + a few asserts) against these values from `tests/test_core.py`: (1.0,1.0,27,no flame)=100; flame=0; (2.0,1.0,27)=45; (1.6,1.0,27)=73; (9,9,99)=0.
- Physical tests: alcohol swab near MQ3 → level 1 then 2; lighter flame at 20 cm from the flame sensor (adult supervision, away from anything flammable) → level 3 within 1 s, relay clicks off, servos move, buzzer sounds; reset button clears it; unplug UART → still works.
- A 60-second "demo mode" checklist for the stage.

Start by asking for the board name, then give me Deliverable 1. Keep answers short and practical; I am an electronics student and can wire things if you tell me exactly what goes where.
