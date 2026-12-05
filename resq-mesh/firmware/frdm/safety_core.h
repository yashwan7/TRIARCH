#ifndef RESQ_SAFETY_CORE_H
#define RESQ_SAFETY_CORE_H

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

/* Main loop period and contract timing constants (milliseconds) */
#define RESQ_TICK_MS                100U
#define RESQ_STATUS_PERIOD_MS       500U
#define RESQ_TEMP_TIMEOUT_MS        5000U
#define RESQ_DEFAULT_TEMP_C         27.0f

#define RESQ_WARN_DEBOUNCE_MS       3000U
#define RESQ_WARN_CLEAR_MS          10000U
#define RESQ_DANGER_DEBOUNCE_MS     3000U
#define RESQ_FIRE_DEBOUNCE_MS       500U
#define RESQ_UART_LINE_MAX          200U

typedef enum {
    RESQ_BOOT_WARMUP = 0,
    RESQ_BOOT_BASELINE = 1,
    RESQ_BOOT_READY = 2
} resq_boot_phase_t;

typedef enum {
    RESQ_HAZARD_NONE = 0,
    RESQ_HAZARD_WARMUP,
    RESQ_HAZARD_BASELINE,
    RESQ_HAZARD_GAS,
    RESQ_HAZARD_FIRE,
    RESQ_HAZARD_OVERLOAD,
    RESQ_HAZARD_DISTRESS
} resq_hazard_t;

typedef enum {
    RESQ_CMD_NONE = 0,
    RESQ_CMD_TEMP,
    RESQ_CMD_DISTRESS,
    RESQ_CMD_OVERLOAD,
    RESQ_CMD_RESET
} resq_cmd_type_t;

typedef struct {
    resq_cmd_type_t type;
    float temp_c;
} resq_cmd_t;

typedef struct {
    /* Timing configuration (stored in struct so unit tests can use fast boot) */
    uint32_t warmup_ms;
    uint32_t baseline_ms;
    uint32_t elapsed_ms;

    /* Boot & MQ baseline state */
    resq_boot_phase_t boot_phase;
    double mq135_sum;
    double mq3_sum;
    uint32_t baseline_count;
    float mq135_base;
    float mq3_base;

    /* Latest normalized sensor values */
    float mq135_ratio;
    float mq3_ratio;
    float temp_c;
    uint32_t last_temp_ms;
    bool has_temp;
    bool flame_now;
    int score;

    /* Escalation state & debounce accumulators */
    int level;
    resq_hazard_t hazard;
    bool overload_latched;
    bool distress_latched;
    uint32_t flame_ms;
    uint32_t danger_score_ms;
    uint32_t warn_score_ms;
    uint32_t clear_warn_ms;

    /* Pending external events from UART / reset button */
    bool pending_overload;
    bool pending_distress;
    bool pending_reset;

    /* Actuator outputs */
    int relay_on;      /* 1 = ON (default), 0 = CUT */
    int vent_open;     /* 0 = closed (0 deg), 1 = open (90 deg) */
    int door_unlocked; /* 0 = locked (0 deg), 1 = unlocked (90 deg) */
    int fan_on;        /* 1 = exhaust fan ON (levels 1-2) */
    int buzzer_on;     /* 1 = audible pulse active */

    /* Telemetry scheduling */
    uint32_t last_status_ms;
    bool level_changed;
} resq_state_t;

/*
 * Linear penalty helper matching CONTRACT.md section 3 and resq/score.py.
 * Returns 0 if value <= good, max_pen if value >= bad, and scales linearly between them.
 */
float resq_penalty(float value, float good, float bad, float max_pen);

/*
 * Computes the Room Health Score (0..100) using floor(x + 0.5) rounding.
 * Matches resq/score.py:health_score() identically.
 */
int resq_health_score(float mq135_ratio, float mq3_ratio, float temp_c, bool flame);

/*
 * Initializes the safety controller state to safe defaults and starts the warm-up timer.
 */
void resq_init(resq_state_t *s, uint32_t warmup_ms, uint32_t baseline_ms);

/*
 * Records a parsed command from ESP32 #1 UART (or reset button).
 */
void resq_apply_cmd(resq_state_t *s, const resq_cmd_t *cmd, uint32_t now_ms);

/*
 * Advances the safety state machine by dt_ms (normally 100 ms).
 * Reads raw ADC values for MQ135 and MQ3 and the debounced flame flag.
 * Updates score, escalation level, hazard label, and actuator states.
 */
void resq_step(resq_state_t *s, uint32_t dt_ms, uint16_t raw_mq135, uint16_t raw_mq3, bool flame_active);

/*
 * Returns true if a UART status JSON line should be sent right now
 * (either 500 ms elapsed since last send or level changed on this tick).
 */
bool resq_should_send_status(resq_state_t *s);

/*
 * Returns the CONTRACT.md hazard string ("none", "warmup", "baseline", "gas", "fire", "overload", "distress").
 */
const char *resq_hazard_name(resq_hazard_t hazard);

/*
 * Formats one newline-terminated status JSON line into out_buf (max 200 bytes).
 * Returns number of bytes written (excluding NUL), or -1 on buffer error.
 */
int resq_format_status_json(const resq_state_t *s, char *out_buf, size_t out_size);

/*
 * Hand-written, zero-heap JSON line parser for incoming UART commands from ESP32 #1.
 * Accepts: {"cmd":"temp","v":27.4}, {"cmd":"distress"}, {"cmd":"overload"}, {"cmd":"reset"}.
 * Returns true if valid, false if malformed or unsupported.
 */
bool resq_parse_cmd_line(const char *line, resq_cmd_t *out_cmd);

#ifdef __cplusplus
}
#endif

#endif /* RESQ_SAFETY_CORE_H */
