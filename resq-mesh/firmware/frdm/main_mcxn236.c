/*
 * REsq-mesh FRDM-MCXN236 Safety Core Firmware
 *
 * Runs every 100 ms non-blocking on Cortex-M33 using MCUXpresso SDK drivers:
 *  - LPADC0 for MQ135 (J4.2 / P4_6) and MQ3 (J4.4 / P4_15)
 *  - GPIO for IR flame DO (J1.10 / P0_21), relay IN (J1.12 / P0_22),
 *    buzzer (J2.2 / P3_14), and reset button (J2.4 / P0_23)
 *  - FlexPWM1 (50 Hz) for vent servo (J1.6 / P3_12) & exit-door servo (J1.8 / P2_7)
 *  - LPUART2 (J1.2/J1.4, 115200 8N1) for ESP32 #1 JSON telemetry & commands
 *  - WWDT (Windowed Watchdog) so any hang reboots into safe defaults
 */

#include <stdbool.h>
#include <stdint.h>
#include <string.h>

#include "board.h"
#include "board_pins.h"
#include "clock_config.h"
#include "fsl_clock.h"
#include "fsl_gpio.h"
#include "fsl_lpadc.h"
#include "fsl_lpuart.h"
#include "fsl_port.h"
#include "fsl_pwm.h"
#include "fsl_wwdt.h"
#include "pin_mux.h"
#include "safety_core.h"

/* 1 ms system tick incremented by SysTick_Handler */
static volatile uint32_t g_ms_ticks = 0U;

/* Non-blocking RX line buffer filled inside ESP_UART_IRQHandler */
static volatile char g_rx_buf[RESQ_UART_LINE_MAX];
static volatile uint16_t g_rx_len = 0U;
static volatile bool g_rx_overflow = false;
static volatile bool g_rx_line_ready = false;
static char g_rx_ready_line[RESQ_UART_LINE_MAX];

void SysTick_Handler(void) {
    ++g_ms_ticks;
}

/*
 * Interrupt handler for UART2 (ESP32 #1 -> FRDM).
 * Collects bytes into a static buffer until '\n' without using heap memory.
 */
void ESP_UART_IRQHandler(void) {
    uint32_t flags = LPUART_GetStatusFlags(ESP_UART);

    if (flags & kLPUART_RxOverrunFlag) {
        LPUART_ClearStatusFlags(ESP_UART, kLPUART_RxOverrunFlag);
        g_rx_len = 0U;
        g_rx_overflow = true;
    }

    while (LPUART_GetStatusFlags(ESP_UART) & kLPUART_RxDataRegFullFlag) {
        uint8_t ch = LPUART_ReadByte(ESP_UART);

        if (ch == '\n') {
            if (!g_rx_overflow && !g_rx_line_ready && g_rx_len > 0U) {
                uint16_t n = g_rx_len;
                for (uint16_t i = 0U; i < n; ++i) {
                    g_rx_ready_line[i] = g_rx_buf[i];
                }
                g_rx_ready_line[n] = '\0';
                g_rx_line_ready = true;
            }
            g_rx_len = 0U;
            g_rx_overflow = false;
        } else if (ch != '\r') {
            if (!g_rx_overflow) {
                if (g_rx_len < (RESQ_UART_LINE_MAX - 1U)) {
                    g_rx_buf[g_rx_len++] = (char)ch;
                } else {
                    /* Discard oversized lines until next newline */
                    g_rx_overflow = true;
                    g_rx_len = 0U;
                }
            }
        }
    }
}

/* Configure GPIO pins for flame, reset button, relay, buzzer, and optional fan. */
static void init_gpio_pins(void) {
    CLOCK_EnableClock(kCLOCK_Gpio0);
    CLOCK_EnableClock(kCLOCK_Gpio3);
    CLOCK_EnableClock(kCLOCK_Port0);
    CLOCK_EnableClock(kCLOCK_Port3);

    port_pin_config_t pullup_in = {
        .pullSelect = kPORT_PullUp,
        .slewRate = kPORT_FastSlewRate,
        .passiveFilterEnable = kPORT_PassiveFilterDisable,
        .openDrainEnable = kPORT_OpenDrainDisable,
        .driveStrength = kPORT_LowDriveStrength,
        .mux = kPORT_MuxAlt0,
        .inputBuffer = kPORT_InputBufferEnable,
        .invertInput = kPORT_InputNormal,
        .lockRegister = kPORT_UnlockRegister
    };
    PORT_SetPinConfig(FLAME_PORT, FLAME_PIN, &pullup_in);
    PORT_SetPinConfig(RESET_BTN_PORT, RESET_BTN_PIN, &pullup_in);

    PORT_SetPinMux(RELAY_PORT, RELAY_PIN, kPORT_MuxAlt0);
    PORT_SetPinMux(BUZZER_PORT, BUZZER_PIN, kPORT_MuxAlt0);

    gpio_pin_config_t in_cfg = { kGPIO_DigitalInput, 0U };
    GPIO_PinInit(FLAME_GPIO, FLAME_PIN, &in_cfg);
    GPIO_PinInit(RESET_BTN_GPIO, RESET_BTN_PIN, &in_cfg);

    /* Safe boot state: relay ON, buzzer OFF */
    gpio_pin_config_t relay_cfg = { kGPIO_DigitalOutput, RELAY_ACTIVE_LOW ? 0U : 1U };
    gpio_pin_config_t buzzer_cfg = { kGPIO_DigitalOutput, BUZZER_ACTIVE_HIGH ? 0U : 1U };
    GPIO_PinInit(RELAY_GPIO, RELAY_PIN, &relay_cfg);
    GPIO_PinInit(BUZZER_GPIO, BUZZER_PIN, &buzzer_cfg);

#if HAS_SEPARATE_FAN_RELAY
    PORT_SetPinMux(FAN_PORT, FAN_PIN, kPORT_MuxAlt0);
    gpio_pin_config_t fan_cfg = { kGPIO_DigitalOutput, RELAY_ACTIVE_LOW ? 1U : 0U };
    GPIO_PinInit(FAN_GPIO, FAN_PIN, &fan_cfg);
#endif
}

/* Initialize LPUART2 (P4_2 TX / P4_3 RX) at 115200 8N1 for ESP32 #1. */
static void init_esp_uart(void) {
    CLOCK_EnableClock(kCLOCK_Port4);
    CLOCK_SetClkDiv(kCLOCK_DivFlexcom2Clk, 1U);
    CLOCK_AttachClk(kFRO12M_to_FLEXCOMM2);

    PORT_SetPinMux(PORT4, 2U, kPORT_MuxAlt2); /* P4_2 -> FC2_UART_TXD (J1.4) */
    PORT_SetPinMux(PORT4, 3U, kPORT_MuxAlt2); /* P4_3 -> FC2_UART_RXD (J1.2) */

    lpuart_config_t cfg;
    LPUART_GetDefaultConfig(&cfg);
    cfg.baudRate_Bps = ESP_UART_BAUD;
    cfg.enableTx = true;
    cfg.enableRx = true;
    LPUART_Init(ESP_UART, &cfg, CLOCK_GetLPFlexCommClkFreq(2U));
    LPUART_EnableInterrupts(ESP_UART, kLPUART_RxDataRegFullInterruptEnable | kLPUART_RxOverrunInterruptEnable);
    EnableIRQ(ESP_UART_IRQn);
}

/* Initialize LPADC0 for MQ135 and MQ3 analog readings (12-bit single-ended). */
static void init_adc(void) {
    CLOCK_EnableClock(kCLOCK_Port4);
    PORT_SetPinMux(MQ135_ADC_PORT, MQ135_ADC_PIN, kPORT_MuxAlt0);
    PORT_SetPinMux(MQ3_ADC_PORT, MQ3_ADC_PIN, kPORT_MuxAlt0);

    CLOCK_SetClkDiv(kCLOCK_DivAdc0Clk, 1U);
    CLOCK_AttachClk(kFRO12M_to_ADC0);

    lpadc_config_t adc_cfg;
    LPADC_GetDefaultConfig(&adc_cfg);
    adc_cfg.enableAnalogPreliminary = true;
    adc_cfg.referenceVoltageSource = kLPADC_ReferenceVoltageAlt1; /* VDD_ANA 3.3 V */
    LPADC_Init(ADC0, &adc_cfg);
    LPADC_DoAutoCalibration(ADC0);
}

/* Read one 12-bit ADC sample from the given LPADC0 channel. */
static uint16_t read_adc_channel(uint8_t channel) {
    lpadc_conv_command_config_t cmd;
    LPADC_GetDefaultConvCommandConfig(&cmd);
    cmd.channelNumber = channel;
    cmd.conversionResolutionMode = kLPADC_ConversionResolutionStandard; /* 12-bit */
    LPADC_SetConvCommandConfig(ADC0, 1U, &cmd);

    lpadc_conv_trigger_config_t trig;
    LPADC_GetDefaultConvTriggerConfig(&trig);
    trig.targetCommandId = 1U;
    LPADC_SetConvTriggerConfig(ADC0, 0U, &trig);

    LPADC_DoSoftwareTrigger(ADC0, 1U);
    lpadc_conv_result_t res;
    while (!LPADC_GetConvResult(ADC0, &res, 0U)) {
    }
    return (uint16_t)(res.convValue >> 3U); /* 12-bit aligned in upper bits */
}

/* Initialize FlexPWM1 Submodule 0 at 50 Hz for Vent (PWM1_A0) and Door (PWM1_B0) servos. */
static void init_servos_pwm(void) {
    CLOCK_EnableClock(kCLOCK_Port2);
    CLOCK_EnableClock(kCLOCK_Port3);
    CLOCK_EnableClock(kCLOCK_Pwm1);

    /* P3_12 (J1.6) = PWM1_A0 (Vent), P2_7 (J1.8) = PWM1_B0 (Door) */
    PORT_SetPinMux(VENT_SERVO_PORT, VENT_SERVO_PIN, kPORT_MuxAlt5);
    PORT_SetPinMux(DOOR_SERVO_PORT, DOOR_SERVO_PIN, kPORT_MuxAlt5);

    pwm_config_t pwm_cfg;
    PWM_GetDefaultConfig(&pwm_cfg);
    pwm_cfg.prescale = kPWM_Prescale_Divide_16; /* 12 MHz / 16 = 750 kHz */
    PWM_Init(PWM1, kPWM_Module_0, &pwm_cfg);

    pwm_signal_param_t signals[2];
    signals[0].pwmChannel = kPWM_PwmA;
    signals[0].level = kPWM_HighTrue;
    signals[0].dutyCyclePercent = 5U; /* ~1 ms closed */
    signals[1].pwmChannel = kPWM_PwmB;
    signals[1].level = kPWM_HighTrue;
    signals[1].dutyCyclePercent = 5U; /* ~1 ms locked */

    PWM_SetupPwm(PWM1, kPWM_Module_0, signals, 2U, kPWM_EdgeAligned, 50U, CLOCK_GetFreq(kCLOCK_BusClk));
    PWM_SetPwmLdok(PWM1, kPWM_Control_Module_0, true);
    PWM_StartTimer(PWM1, kPWM_Control_Module_0);
}

/* Update servo angle (0 or 90 degrees) using 50 Hz duty percentage (5% = 1.0 ms, 8% = 1.6 ms). */
static void set_servos(int vent_open, int door_unlocked) {
    uint8_t vent_duty = vent_open ? 8U : 5U;
    uint8_t door_duty = door_unlocked ? 8U : 5U;
    PWM_UpdatePwmDutycycle(PWM1, kPWM_Module_0, kPWM_PwmA, kPWM_EdgeAligned, vent_duty);
    PWM_UpdatePwmDutycycle(PWM1, kPWM_Module_0, kPWM_PwmB, kPWM_EdgeAligned, door_duty);
    PWM_SetPwmLdok(PWM1, kPWM_Control_Module_0, true);
}

/* Configure Windowed Watchdog Timer (~2 s timeout) for fail-safe recovery on hang. */
static void init_watchdog(void) {
    CLOCK_SetClkDiv(kCLOCK_DivWdt0Clk, 1U);
    CLOCK_AttachClk(kFRO1M_to_WDT0);

    wwdt_config_t wdt_cfg;
    WWDT_GetDefaultConfig(&wdt_cfg);
    wdt_cfg.clockFreq_Hz = CLOCK_GetWdtClkFreq(0U);
    wdt_cfg.timeoutValue = 0x7A120U; /* ~2.0 s */
    wdt_cfg.enableWatchdogReset = true;
    WWDT_Init(WWDT0, &wdt_cfg);
}

/* Drive digital outputs to match the safety state machine. */
static void apply_actuators(const resq_state_t *s) {
    uint32_t relay_lvl = RELAY_ACTIVE_LOW ? (s->relay_on ? 0U : 1U) : (s->relay_on ? 1U : 0U);
    uint32_t buzzer_lvl = BUZZER_ACTIVE_HIGH ? (s->buzzer_on ? 1U : 0U) : (s->buzzer_on ? 0U : 1U);

    GPIO_PinWrite(RELAY_GPIO, RELAY_PIN, relay_lvl);
    GPIO_PinWrite(BUZZER_GPIO, BUZZER_PIN, buzzer_lvl);
    set_servos(s->vent_open, s->door_unlocked);

#if HAS_SEPARATE_FAN_RELAY
    uint32_t fan_lvl = RELAY_ACTIVE_LOW ? (s->fan_on ? 0U : 1U) : (s->fan_on ? 1U : 0U);
    GPIO_PinWrite(FAN_GPIO, FAN_PIN, fan_lvl);
#endif
}

/* Read debounced physical reset button (active-low). */
static bool poll_reset_button_pressed(void) {
    static uint8_t low_count = 0U;
    static bool triggered = false;
    uint32_t raw = GPIO_PinRead(RESET_BTN_GPIO, RESET_BTN_PIN);
    bool pressed = BUTTON_ACTIVE_LOW ? (raw == 0U) : (raw != 0U);

    if (pressed) {
        if (low_count < 2U) {
            ++low_count;
        }
        if (low_count >= 2U && !triggered) {
            triggered = true;
            return true;
        }
    } else {
        low_count = 0U;
        triggered = false;
    }
    return false;
}

int main(void) {
    BOARD_InitPins();
    BOARD_BootClockFRO12M();
    SysTick_Config(SystemCoreClock / 1000U);

    init_gpio_pins();
    init_esp_uart();
    init_adc();
    init_servos_pwm();
    init_watchdog();

    resq_state_t state;
    resq_init(&state, RESQ_WARMUP_MS, RESQ_BASELINE_MS);
    apply_actuators(&state);

    uint32_t next_tick_ms = g_ms_ticks + RESQ_TICK_MS;

    for (;;) {
        /* 1. Process any complete UART command line immediately (non-blocking). */
        if (g_rx_line_ready) {
            char local_line[RESQ_UART_LINE_MAX];
            DisableIRQ(ESP_UART_IRQn);
            strncpy(local_line, g_rx_ready_line, sizeof(local_line));
            local_line[sizeof(local_line) - 1U] = '\0';
            g_rx_line_ready = false;
            EnableIRQ(ESP_UART_IRQn);

            resq_cmd_t cmd;
            if (resq_parse_cmd_line(local_line, &cmd)) {
                resq_apply_cmd(&state, &cmd, state.elapsed_ms);
            }
        }

        /* 2. Run the 100 ms safety loop. */
        if ((int32_t)(g_ms_ticks - next_tick_ms) >= 0) {
            next_tick_ms += RESQ_TICK_MS;

            if (poll_reset_button_pressed()) {
                resq_cmd_t rst = { .type = RESQ_CMD_RESET, .temp_c = 0.0f };
                resq_apply_cmd(&state, &rst, state.elapsed_ms);
            }

            uint16_t raw_mq135 = read_adc_channel(MQ135_ADC_CHANNEL);
            uint16_t raw_mq3 = read_adc_channel(MQ3_ADC_CHANNEL);
            uint32_t flame_pin = GPIO_PinRead(FLAME_GPIO, FLAME_PIN);
            bool flame_active = FLAME_ACTIVE_LOW ? (flame_pin == 0U) : (flame_pin != 0U);

            resq_step(&state, RESQ_TICK_MS, raw_mq135, raw_mq3, flame_active);
            apply_actuators(&state);

            if (resq_should_send_status(&state)) {
                char tx_line[RESQ_UART_LINE_MAX];
                int n = resq_format_status_json(&state, tx_line, sizeof(tx_line));
                if (n > 0) {
                    LPUART_WriteBlocking(ESP_UART, (const uint8_t *)tx_line, (size_t)n);
                }
            }

            /* Kick the watchdog every 100 ms so a freeze triggers safe reboot. */
            WWDT_Refresh(WWDT0);
        }
    }
}
