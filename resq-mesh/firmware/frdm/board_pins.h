#ifndef RESQ_BOARD_PINS_H
#define RESQ_BOARD_PINS_H

/*
 * Pin and hardware configuration for NXP FRDM-MCXN236.
 * Cross-check every pin against hardware/WIRING.md before powering up.
 */

/* --- Hardware polarity & option switches --- */
#define FLAME_ACTIVE_LOW        1   /* LM393 IR flame module pulls DO LOW on fire */
#define RELAY_ACTIVE_LOW        1   /* Most opto-isolated 5V relay boards turn ON when IN is LOW */
#define BUZZER_ACTIVE_HIGH      1   /* Active buzzer or NPN/MOSFET driver turns ON when pin is HIGH */
#define BUTTON_ACTIVE_LOW       1   /* Reset button connects GPIO to GND with pull-up */
#define HAS_SEPARATE_FAN_RELAY  0   /* Set to 1 only if a 2nd relay / MOSFET is wired to FAN_PIN */

/* --- Timing configuration (CONTRACT.md section 3 & 5) --- */
#ifdef RESQ_FAST_BENCH_BOOT
/* Optional 5s warmup + 5s baseline for fast bench iteration ONLY */
#define RESQ_WARMUP_MS          5000U
#define RESQ_BASELINE_MS        5000U
#else
/* Production / demo timings required by CONTRACT.md */
#define RESQ_WARMUP_MS          180000U  /* 3 minutes */
#define RESQ_BASELINE_MS        120000U  /* 2 minutes */
#endif

/* --- ADC pins (Header J4) --- */
/* J4.2 (ARD_A0) -> P4_6  (MQ135 AO via 20k/10k divider) */
#define MQ135_ADC_PORT          PORT4
#define MQ135_ADC_PIN           6U
#define MQ135_ADC_CHANNEL       0U

/* J4.4 (ARD_A1) -> P4_15 (MQ3 AO via 20k/10k divider) */
#define MQ3_ADC_PORT            PORT4
#define MQ3_ADC_PIN             15U
#define MQ3_ADC_CHANNEL         1U

/* --- Digital GPIO pins (Headers J1 / J2) --- */
/* J1.10 (ARD_D4) -> P0_21 (Flame sensor DO) */
#define FLAME_GPIO              GPIO0
#define FLAME_PORT              PORT0
#define FLAME_PIN               21U

/* J1.12 (ARD_D7) -> P0_22 (Relay IN - appliance power) */
#define RELAY_GPIO              GPIO0
#define RELAY_PORT              PORT0
#define RELAY_PIN               22U

/* J2.2 (ARD_D9) -> P3_14 (Buzzer driver) */
#define BUZZER_GPIO             GPIO3
#define BUZZER_PORT             PORT3
#define BUZZER_PIN              14U

/* J2.4 (ARD_D8) -> P0_23 (Warden Reset push-button, pull-up) */
#define RESET_BTN_GPIO          GPIO0
#define RESET_BTN_PORT          PORT0
#define RESET_BTN_PIN           23U

/* J1.14 (ARD_D6) -> P3_17 (Optional 2nd relay / MOSFET for exhaust fan) */
#define FAN_GPIO                GPIO3
#define FAN_PORT                PORT3
#define FAN_PIN                 17U

/* --- Servo PWM pins (Header J1, FlexPWM1 at 50 Hz) --- */
/* J1.6 (ARD_D3) -> P3_12 (PWM1_A0 - Vent servo: 0 deg closed / 90 deg open) */
#define VENT_SERVO_PORT         PORT3
#define VENT_SERVO_PIN          12U

/* J1.8 (ARD_D5) -> P2_7  (PWM1_B0 - Exit-door servo: 0 deg locked / 90 deg unlocked) */
#define DOOR_SERVO_PORT         PORT2
#define DOOR_SERVO_PIN          7U

/* Standard SG90 pulse widths in microseconds (20,000 us = 50 Hz period) */
#define SERVO_US_CLOSED         1000U    /* 0 degrees */
#define SERVO_US_OPEN           1500U    /* 90 degrees */

/* --- UART2 to ESP32 #1 (LP_FLEXCOMM2 on Header J1, 115200 8N1) --- */
/* J1.2 (ARD_D0) -> P4_3 (FC2_UART_RXD) <- ESP32 #1 GPIO17 (TX2) */
/* J1.4 (ARD_D1) -> P4_2 (FC2_UART_TXD) -> ESP32 #1 GPIO16 (RX2) */
#define ESP_UART                LPUART2
#define ESP_UART_IRQn           LP_FLEXCOMM2_IRQn
#define ESP_UART_IRQHandler     LP_FLEXCOMM2_IRQHandler
#define ESP_UART_BAUD           115200U

#endif /* RESQ_BOARD_PINS_H */
