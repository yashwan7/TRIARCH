# REsq-mesh Hardware Wiring & Power Plan

> **Target MCU board:** **NXP FRDM-MCXN236** (3.3 V logic, Cortex-M33).  
> **Please confirm** the exact silkscreen/box label is `FRDM-MCXN236` before soldering or powering up.  
> **Safety rule:** **NO 230 V AC mains anywhere.** The demo load is strictly a low-voltage **12 V DC** fan or bulb switched by the relay's dry contacts.

---

## 1. System Overview & UART Link

```text
  [MQ135, MQ3, Flame] ──► FRDM-MCXN236 ──► [Relay (12 V load), 2× SG90 Servos, Buzzer, Reset Btn]
                                │
                        UART 115200 8N1 (3.3 V TTL)
                        FRDM TX (J1.4 / P4_2) ──► ESP32 #1 RX2 (GPIO16)
                        FRDM RX (J1.2 / P4_3) ◄── ESP32 #1 TX2 (GPIO17)
                                │
                           ESP32 #1 (Room Node: DHT11, Sound, LDR, OLED)
                                │
                    Wi-Fi MQTT (192.168.4.10:1883, offline LAN)
                                │
  [ESP32 #2: ACS712, RC522, GPS] ┴──► Arduino UNO Q (Mosquitto + Gateway) ──► City Laptop
```

---

## 2. Board 1 — NXP FRDM-MCXN236 Wiring Table

Pin names follow the **FRDM-MCXN236** Arduino-compatible headers (`J1`, `J2`, `J3`, `J4`).  
`LPUART4` (`P1_8`/`P1_9` on `J10` MCU-Link USB) stays untouched for USB debug/flashing.

| FRDM Header Pin | MCU Port | Peripheral / Mode | Connected Module Pin | Voltage Level | Notes & Protection |
|---|---|---|---|---|---|
| **J4.2** (`ARD_A0`) | `P4_6` | `ADC0` / Analog In | **MQ135 `AO`** (via divider) | 0–1.67 V (max ≤ 3.3 V) | **Mandatory divider:** `AO → 20 kΩ → J4.2`, `J4.2 → 10 kΩ → GND` (scales 5 V max to 1.67 V; safe on 3.3 V ADC). Leave `DO` open. |
| **J4.4** (`ARD_A1`) | `P4_15` | `ADC0` / Analog In | **MQ3 `AO`** (via divider) | 0–1.67 V (max ≤ 3.3 V) | **Mandatory divider:** `AO → 20 kΩ → J4.4`, `J4.4 → 10 kΩ → GND`. Leave `DO` open. |
| **J1.10** (`ARD_D4`) | `P0_21` | Digital In (Pull-up) | **IR Flame Sensor `DO`** | 3.3 V logic | Power flame module from **3.3 V** so `DO` never exceeds 3.3 V. Active-low on LM393 boards (`FLAME_ACTIVE_LOW = 1`). Leave `AO` open. |
| **J1.12** (`ARD_D7`) | `P0_22` | Digital Out | **Relay Module `IN`** | 3.3 V logic | Appliance power relay (ON at boot; CUT at Level 3 or `overload`). Check active-low vs active-high (`RELAY_ACTIVE_LOW`). |
| **J1.6** (`ARD_D3`) | `P3_12` | `PWM1_A0` (50 Hz) | **Vent Servo `SIG`** (orange/yellow) | 3.3 V PWM | SG90 `VCC` (red) goes to **external 5 V rail**, NOT FRDM 3.3 V. 0° closed / 90° open. |
| **J1.8** (`ARD_D5`) | `P2_7` | `PWM1_B0` (50 Hz) | **Exit-Door Servo `SIG`** (orange/yellow) | 3.3 V PWM | SG90 `VCC` (red) goes to **external 5 V rail**, NOT FRDM 3.3 V. 0° locked / 90° unlocked. |
| **J2.2** (`ARD_D9`) | `P3_14` | Digital Out | **Buzzer `+` / Driver `IN`** | 3.3 V logic | Use a small active 3.3 V buzzer or a 2N2222 / MOSFET low-side driver with 1 kΩ base/gate resistor. Never exceed pin current (~4 mA). |
| **J2.4** (`ARD_D8`) | `P0_23` | Digital In (Pull-up) | **Warden Reset Button** (one leg) | 3.3 V logic | Other leg to **GND**. Add 10 kΩ pull-up to `3V3` (plus internal pull-up). Active-low, 50 ms debounce. |
| **J1.4** (`ARD_D1`) | `P4_2` | `FC2_UART_TXD` (115200 8N1) | **ESP32 #1 `GPIO16` (`RX2`)** | 3.3 V TTL | Direct 3.3 V wire (115200 baud, 8N1). |
| **J1.2** (`ARD_D0`) | `P4_3` | `FC2_UART_RXD` (115200 8N1) | **ESP32 #1 `GPIO17` (`TX2`)** | 3.3 V TTL | Direct 3.3 V wire (115200 baud, 8N1). |
| **J1.14** (`ARD_D6`, optional) | `P3_17` | Digital Out | *Optional 2nd Relay / Fan Driver* | 3.3 V logic | Leave open if using the single relay module; if you add a 2nd relay for the exhaust fan, set `HAS_SEPARATE_FAN_RELAY 1`. |
| **J3.12 / J3.14** | `GND` | Ground | **Common Ground Rail** | 0 V | Tie to ESP32 #1 `GND`, ESP32 #2 `GND`, and external 5 V supply `GND`. |
| **J10** (MCU-Link) | `P1_8`/`P1_9` | USB VCOM | **Laptop / UNO Q USB** | 5 V USB | Flashing, power (if USB-powered), and optional serial debug (`115200`). |

---

## 3. Board 2 — ESP32 #1 (Room Node) Wiring Table

| ESP32 #1 Pin | Peripheral / Signal | Connected Module Pin | Voltage Level | Notes |
|---|---|---|---|---|
| **GPIO16** (`RX2`) | UART2 RX | **FRDM `J1.4` (`P4_2` TX)** | 3.3 V TTL | Receives FRDM status JSON lines (`115200 8N1`). |
| **GPIO17** (`TX2`) | UART2 TX | **FRDM `J1.2` (`P4_3` RX)** | 3.3 V TTL | Sends `temp`, `distress`, `overload`, `reset` JSON lines. |
| **GPIO4** | Digital (Timed) | **DHT11 `DATA`** | 3.3 V logic | Power DHT11 from **3.3 V**. Add 4.7 kΩ–10 kΩ pull-up from `DATA` to `3V3` if bare sensor (breakout boards usually have one onboard). |
| **GPIO34** (`ADC1_CH6`) | Analog In (input-only) | **Sound Sensor `AO`** | 0–3.3 V | Power sound module from **3.3 V** if supported; if 5 V-only, use a 20 kΩ / 10 kΩ divider so peaks stay ≤ 3.3 V. |
| **GPIO35** (`ADC1_CH7`) | Analog In (input-only) | **LDR Module `AO`** | 0–3.3 V | Power LDR module from **3.3 V**. Leave `DO` open. |
| **GPIO21** (`SDA`) | I2C Data | **0.96" SSD1306 OLED `SDA`** | 3.3 V logic | Power OLED from **3.3 V** (`VCC` → `3V3`, `GND` → `GND`). Typical I2C address `0x3C`. |
| **GPIO22** (`SCL`) | I2C Clock | **0.96" SSD1306 OLED `SCL`** | 3.3 V logic | Shared I2C bus with GPIO21. |
| **VIN / USB** | Power In | **5 V USB** (or 5 V rail) | 5 V | Never power USB and `VIN` simultaneously unless protected. |
| **GND** | Ground | **Common Ground Rail** | 0 V | Must connect directly to FRDM `GND` for UART reliability. |

---

## 4. Board 3 — ESP32 #2 (Power, Access & GPS Node) Wiring Table

| ESP32 #2 Pin | Peripheral / Signal | Connected Module Pin | Voltage Level | Notes |
|---|---|---|---|---|
| **GPIO32** (`ADC1_CH4`) | Analog In | **ACS712-5A `OUT`** (via divider) | 0–1.67 V (2.5 V zero → 0.83 V) | **Mandatory divider:** `OUT → 20 kΩ → GPIO32`, `GPIO32 → 10 kΩ → GND`. Power ACS712 `VCC` from **5 V rail** (ACS712 requires 5 V). |
| **GPIO18** | VSPI `SCK` | **RC522 `SCK`** | 3.3 V SPI | **3.3 V ONLY** — never connect RC522 `3.3V` pin to 5 V. |
| **GPIO19** | VSPI `MISO` | **RC522 `MISO`** | 3.3 V SPI | |
| **GPIO23** | VSPI `MOSI` | **RC522 `MOSI`** | 3.3 V SPI | |
| **GPIO5** | VSPI `SS` (`SDA`) | **RC522 `SDA` (SS)** | 3.3 V SPI | Chip select; avoid pulling low externally at boot. |
| **GPIO27** | Digital Out | **RC522 `RST`** | 3.3 V logic | Leave `IRQ` open. |
| **GPIO16** (`RX2`) | UART2 RX | **GPS (NEO-6M) `TXD`** | 3.3 V TTL | Power GPS `VCC` from **3.3 V** or **5 V** per carrier label (NEO-6M TXD is 3.3 V logic). |
| **GPIO17** (`TX2`) | UART2 TX | **GPS (NEO-6M) `RXD`** | 3.3 V TTL | Optional (leave open if receive-only). Leave `PPS` open. |
| **GND** | Ground | **Common Ground Rail** | 0 V | Common reference for ACS712 `GND`, RC522, GPS, and ESP32 #2. |

---

## 5. Power Plan (No 230 V Mains Anywhere)

### Rail Separation

1. **External 5 V / 3 A Supply (Power Bank or Regulated 5 V 3 A Adapter) → Breadboard 5 V Power Bus:**
   - **MQ135 heater (`VCC`)**: ~150–190 mA @ 5 V
   - **MQ3 heater (`VCC`)**: ~150–190 mA @ 5 V
   - **Vent SG90 Servo (`VCC`)**: ~100–250 mA moving, up to ~500–700 mA stall @ 5 V
   - **Exit-Door SG90 Servo (`VCC`)**: ~100–250 mA moving, up to ~500–700 mA stall @ 5 V
   - **ACS712-5A (`VCC`)**: ~10–15 mA @ 5 V
   - **Relay Module coil (`VCC` / `JD-VCC`)**: ~70–80 mA @ 5 V (if 5 V relay board)
   - *Total 5 V accessory peak:* ~0.6 A continuous + servo movement (~1.3–1.8 A peak), comfortably within a **5 V / 3 A** supply. Add a **470 µF–1000 µF electrolytic capacitor** across the 5 V and GND rails near the servos to prevent brownouts.
   - **NEVER** power MQ heaters or servos from the FRDM `3V3` pin or ESP32 `3V3` pin.

2. **3.3 V Logic Rails (per-board, never tied together):**
   - **FRDM `3V3`** powers only: IR Flame sensor (`VCC`), Reset button pull-up.
   - **ESP32 #1 `3V3`** powers only: DHT11, Sound sensor (if 3.3 V-rated), LDR module, SSD1306 OLED.
   - **ESP32 #2 `3V3`** powers only: RC522 RFID (`3.3V` pin), GPS (if 3.3 V-rated).
   - **Do NOT short FRDM `3V3`, ESP32 #1 `3V3`, and ESP32 #2 `3V3` together.** Only their **GND** pins are tied together!

3. **MCU Board Power:**
   - **FRDM-MCXN236**: Powered via `J10` (MCU-Link USB) from laptop or powered hub.
   - **ESP32 #1 & ESP32 #2**: Powered via their Micro-USB / USB-C ports (5 V).
   - **Arduino UNO Q**: Powered via `JUSB1` (5 V / 3 A USB-C PD hub/supply) running Mosquitto + `resq.gateway`.

4. **Isolated 12 V DC Demo Load Loop (NO 230 V AC):**
   ```text
   12 V DC Adapter (+) ──► [Inline Fuse ~2 A] ──► ACS712 IP+ ──► ACS712 IP-
                                                                    │
   12 V DC Adapter (-) ◄── Demo 12 V Fan/Bulb (-) ◄── Fan/Bulb (+) ◄── Relay NO ── Relay COM
   ```
   - Keep the **12 V DC** wiring completely off the breadboard (use screw terminals / Wago / jumper clips rated for 1 A+).
   - Never connect `12 V (+)` to any MCU pin or 5 V/3.3 V rail.
   - Relay **NC** terminal remains unconnected and insulated.

---

## 6. Pre-Power Smoke Test Checklist (Multimeter, Power OFF First)

Complete every check **before** plugging in USB cables or switching on the 5 V / 12 V supplies:

- [ ] **No 5 V ↔ GND short:** Measure resistance between the external 5 V rail and common GND (must NOT be ~0 Ω; expect hundreds of ohms or charging cap rise, > 50 Ω with MQ heaters attached—wait: two ~33 Ω MQ heaters in parallel read ~16 Ω cold, so unplug MQ modules first to confirm > 1 kΩ on the bare rails, then verify MQ heater resistance individually!).
- [ ] **No 3.3 V ↔ GND short:** Measure `3V3` to `GND` on FRDM, ESP32 #1, and ESP32 #2 individually (> 100 Ω).
- [ ] **3.3 V rails are NOT tied together:** Check continuity between FRDM `3V3` and ESP32 #1 `3V3` → must be **OPEN** (no beep).
- [ ] **Common GND continuity:** Beep-test `GND` across FRDM `J3.12`, ESP32 #1 `GND`, ESP32 #2 `GND`, external 5 V `GND`, and all sensor `GND` pins → must **BEEP** (< 1 Ω).
- [ ] **12 V loop isolated:** Beep-test `12 V (+)` against `5 V`, `3V3`, and `GND` → must be **OPEN** (no connection).
- [ ] **Voltage divider check (power 5 V rail only, MCU disconnected):** Apply 5.0 V to the MQ135, MQ3, and ACS712 divider inputs and measure the ADC tap (`J4.2`, `J4.4`, `GPIO32`) with a DC voltmeter. Confirm every tap reads **≤ 3.30 V** (expect ~1.67 V with 20 kΩ / 10 kΩ).
- [ ] **Servo polarity check:** Confirm Brown/Black = GND, Red = 5 V rail, Orange/Yellow = FRDM PWM pin.
- [ ] **RC522 check:** Confirm RC522 `3.3V` pin goes to ESP32 #2 `3V3`, NOT `5V`/`VIN`.
- [ ] **UART crossover check:** Confirm FRDM `TX` (`J1.4`) → ESP32 #1 `RX2` (`GPIO16`), and FRDM `RX` (`J1.2`) → ESP32 #1 `TX2` (`GPIO17`).
- [ ] **First power-up:** Power USB/5 V first **with the 12 V load unplugged**. Verify no hot chips or smell, check `3V3` = 3.3 V ± 0.1 V, `5V` = 5.0 V ± 0.25 V, then connect the 12 V demo load last.
