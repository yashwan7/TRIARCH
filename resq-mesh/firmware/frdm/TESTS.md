# FRDM-MCXN236 Safety Core — Bench & Demo Tests

## 1. PC Unit Tests (Run Before Flashing)

Verify the C scoring, debounces, latching, UART JSON parser, and 200-byte line limit on your laptop first:

```sh
cd resq-mesh/firmware/frdm
gcc -Wall -Wextra -Werror -std=c11 test_safety_core.c safety_core.c -lm -o test_safety_core
./test_safety_core
```

Verified score vectors (matching `tests/test_core.py` and `CONTRACT.md` §3):
- `(1.0, 1.0, 27, no flame)` → `100`
- `flame = true` → `0`
- `(2.0, 1.0, 27, no flame)` → `45`
- `(1.6, 1.0, 27, no flame)` → `73` (half-up rounding `floor(100 - 27.5 + 0.5)`)
- `(9.0, 9.0, 99, no flame)` → `0`

---

## 2. Physical Bench Tests (One Module at a Time)

> **Before powering up:** Complete the multimeter smoke-test checklist in [WIRING.md](../../hardware/WIRING.md#6-pre-power-smoke-test-checklist-multimeter-power-off-first).

1. **Boot & UART Telemetry Check:**
   - Connect FRDM `J1.4` (`P4_2` TX) and `J1.2` (`P4_3` RX) to ESP32 #1 (`GPIO16`/`GPIO17`) with common GND.
   - Expected on UART at 115200 8N1 every 500 ms:
     - First 3 minutes: `{"mq135":1.00,"mq3":1.00,"flame":0,"score":100,"level":0,"hazard":"warmup","relay":1,"vent":0,"door":0}`
     - Next 2 minutes: `"hazard":"baseline"`
     - After 5 minutes: `"hazard":"none"`, `relay` ON (`1`), servos at `0°`.
   - *(Tip: compile with `-DRESQ_FAST_BENCH_BOOT` during bench wiring checks to shorten boot to 5 s + 5 s; remove it for the final demo build.)*
2. **Gas Escalation (MQ3 + Alcohol Swab):**
   - Hold an alcohol swab ~2–3 cm from MQ3 (do not touch the mesh).
   - Within ~3 s of `score < 70`: Level rises to `1` (`hazard:"gas"`).
   - Keep swab near MQ3 so `score < 50` for 3 s: Level rises to `2` (`hazard:"gas"`), **Vent servo opens to 90°**, **Buzzer beeps** (500 ms pattern). Remove swab — Level 2 stays **latched**.
   - Press the physical **Reset button** (`J2.4` / `P0_23`): Level returns to `0`, Vent closes to `0°`, Buzzer stops.
3. **Fire Escalation (IR Flame Sensor — Adult Supervision, Clear Area):**
   - Hold a small lighter flame ~20 cm in front of the IR flame sensor for > 0.5 s (keep away from paper, alcohol, or wires).
   - Within 1 s: Level jumps to `3` (`hazard:"fire"`), **Relay clicks OFF** (12 V demo fan/bulb stops), **Vent servo opens to 90°**, **Exit-door servo unlocks to 90°**, **Buzzer sounds fast alarm**.
   - Extinguish flame, press physical **Reset button**: Relay clicks back ON, both servos return to `0°`, Buzzer stops.
4. **Overload & Distress UART Commands:**
   - Send `{"cmd":"overload"}\n` over UART (or trigger > 1.5 A on ESP32 #2): Immediate Level `2` (`hazard:"overload"`), **Relay cuts OFF**, Vent opens, Buzzer sounds. Reset restores relay.
   - Send `{"cmd":"distress"}\n`: Immediate Level `2` (`hazard:"distress"`), Vent opens, Buzzer sounds (relay stays ON).
5. **Fail-Safe Unplug Test:**
   - Unplug the UART TX/RX wires from ESP32 #1 (leaving FRDM power + sensors connected).
   - Repeat the flame test: Level 3 still triggers within 1 s, relay cuts OFF, servos move, buzzer sounds. Re-plug UART — ESP32 #1 sees `resq/b1/frdm/status` return to `online`.

---

## 3. 60-Second Stage Demo Checklist

- [ ] **T-15 min:** Power MQ135 and MQ3 from the 5 V 3 A rail so heaters stabilize in clean air (`> 10 min`).
- [ ] **T-10 min:** Reset FRDM in clean air and let the 3 min warm-up + 2 min baseline finish cleanly (`"hazard":"none"`, `score:100`).
- [ ] **T-5 min:** Verify 12 V demo fan/bulb is ON (relay closed), vent servo is at `0°`, door servo is at `0°`, buzzer is silent.
- [ ] **T-2 min:** Check ESP32 #1 OLED shows `SAFE` + `100`, and City Console (`http://localhost:8100`) shows `Internet: OFFLINE`.
- [ ] **On stage (60 s):**
  1. Show clean room (`score ~100`, 12 V fan/bulb ON).
  2. Wave alcohol swab near MQ3 → score drops, Level 1 → Level 2, vent opens, buzzer beeps, SOS arrives at City Console. Press Reset.
  3. Trigger IR flame sensor at 20 cm → Level 3 in < 1 s, relay cuts 12 V load, door unlocks, vent opens, City Console dispatches burns-unit hospital + O- blood bank + FIRE-1.
  4. Unplug UART (or UNO Q) to prove FRDM still cuts power & unlocks the door autonomously.
