# Laptop 2: ESP32 #1 (room node) + ESP32 #2 (power, RFID, GPS node) firmware

Paste everything below the line into Antigravity (Gemini) with the `resq-mesh` repo open as the workspace.

---

You are my firmware pair programmer for a 24-hour hackathon (HackBites 4.0, Health + Connectivity). Our project is **REsq-mesh**, an offline-first building safety mesh. I own the firmware for **two ESP32 DevKit boards**. The server software (gateway, city console, simulator, tests) is already finished in this repo; my boards must talk to it exactly like the simulator does.

**Read these first and treat them as the spec:**
- `CONTRACT.md`: frozen interface (topics, JSON fields, SOS signing, UART protocol). Do not deviate by one character.
- `resq/sim.py`: reference implementation of everything my two boards do. Port its behaviour.
- `resq/security.py`: exact SOS signing string and tag hashing.

**Rules:**
- Do NOT edit `CONTRACT.md`, `resq/`, `tests/` or other teammates' folders. Write only in `firmware/esp32_node1/` and `firmware/esp32_node2/`.
- PlatformIO projects (Arduino framework, board `esp32dev`). Libraries: PubSubClient (or AsyncMqttClient), ArduinoJson v7, DHT sensor library, Adafruit SSD1306 + GFX, MFRC522, TinyGPSPlus. Use mbedtls (built into ESP32) for SHA-256/HMAC.
- Everything non-blocking (`millis()` timers, no `delay()` in `loop()`), automatic Wi-Fi and MQTT reconnect, MQTT last will on `resq/b1/<node>/status` = `offline` (retained), publish `online` (retained) on connect.
- Put Wi-Fi SSID/password, broker IP (192.168.4.10), and the shared key in a `secrets.h` that is in `.gitignore`; commit a `secrets.example.h`.
- The jury may ask me to explain any line: comment every function in plain English, keep it simple.
- Work in small steps; after each step tell me how to verify it with `mosquitto_sub -h 192.168.4.10 -t 'resq/#' -v` and remind me to commit.

**Step 0: prove the HMAC first.** Write a tiny test sketch that prints the HMAC for the test vector in CONTRACT.md section 4 and confirm it prints exactly `fe436aa69aec34eb065568c73596cf86853f5361e0377c1c6938da672a315a1f`. Do not continue until it matches. Use `snprintf` with `%.5f` for lat/lon (ESP32 printf supports doubles).

**ESP32 #1: room node (`firmware/esp32_node1/`):**
1. Read DHT11 every 2 s (keep the last good value), sound on ADC1 (GPIO34) scaled 0–100, LDR on GPIO35 scaled 0–1000.
2. UART2 (GPIO16 RX, GPIO17 TX, 115200) to the FRDM: read newline-terminated JSON status lines; send `{"cmd":"temp","v":..}` every 2 s; send `{"cmd":"distress"}` when sound > 85 for 2 s continuous.
3. Subscribe to `resq/b1/cmd` and forward `reset` / `overload` to the FRDM as UART lines; subscribe to `resq/b1/people` to know `inside`; subscribe to `resq/city/ack`.
4. Every 1 s publish `resq/b1/r1/env` with all fields from CONTRACT.md (mq135, mq3, flame, score, level, relay_on come from the latest FRDM line).
5. FRDM link health: publish retained `resq/b1/frdm/status` `offline` if no FRDM line for 3 s, `online` when lines resume (only on change).
6. When the FRDM level rises: publish `resq/b1/alert` with the actions list for that level (copy the `ACTIONS` table and hazard names from `resq/sim.py`). On reset publish the reset alert.
7. **SOS:** when the level rises to 2 or 3: increment `seq` in NVS (Preferences) and save it *before* sending; build the packet; sign it as in CONTRACT.md section 4; publish to `resq/city/sos` (QoS 1); **re-send the identical packet every 5 s** until an ack with the same `sos_id` arrives. If the level rises 2 → 3 while waiting, send a new SOS. Location: subscribe to `resq/b1/gps` if ESP32 #2 publishes it (see below), else use the registered building coordinates from `secrets.h`.
8. OLED (SSD1306 128×64): big score, band (SAFE / VENTILATE / DANGER), people inside, and `SOS sending…` or `Help coming · ETA X min` + hospital name from the ack.

**ESP32 #2: power, access and location node (`firmware/esp32_node2/`):**
1. ACS712-5A on GPIO32 (via divider): zero-offset calibration at boot with the load OFF (ask me to switch it off); RMS current from 500 samples; publish `resq/b1/r1/power` every 1 s.
2. Overload: current > 1.5 A for 1 s → publish `{"cmd":"overload"}` to `resq/b1/cmd` once (re-arm after the current drops below 1.2 A).
3. RC522 RFID: each tap toggles that card in/out of a small in-memory set; publish `resq/b1/people` with `inside`, `event` and `tag_hash` = first 16 hex of HMAC-SHA256(key, UID as uppercase hex). **Never publish or print the raw UID.**
4. GPS (TinyGPSPlus on UART2): when there is a valid fix, publish retained `resq/b1/gps` `{"lat":..,"lon":..,"fix":true}` every 10 s. This topic is an addition only for ESP32 #1's use; the servers ignore it.

**Test plan (`firmware/TESTS.md`):** for each feature, the exact `mosquitto_sub` output I should see, and a final integration check: with the gateway and city console running (`python -m resq.gateway`, `python -m resq.city`), a lighter near the flame sensor must show the SOS on `http://<city-laptop>:8100` within 2 s and `Help coming` on the OLED within 3 s. Compare my boards' messages side by side with `python -m resq.sim` output; field names and types must be identical.

Start with Step 0.
