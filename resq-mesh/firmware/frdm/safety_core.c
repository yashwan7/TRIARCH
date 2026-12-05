#include "safety_core.h"

#include <ctype.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* Clamp integer x into [lo, hi]. */
static int clamp_int(int x, int lo, int hi) {
    if (x < lo) {
        return lo;
    }
    if (x > hi) {
        return hi;
    }
    return x;
}

/* Skip ASCII whitespace characters while scanning a UART JSON line. */
static const char *skip_ws(const char *p) {
    while (*p == ' ' || *p == '\t' || *p == '\r' || *p == '\n') {
        ++p;
    }
    return p;
}

/*
 * Linear penalty helper matching resq/score.py:_penalty().
 * Below 'good' there is zero penalty; above 'bad' it caps at 'max_pen'.
 */
float resq_penalty(float value, float good, float bad, float max_pen) {
    if (value <= good) {
        return 0.0f;
    }
    if (value >= bad) {
        return max_pen;
    }
    return max_pen * (value - good) / (bad - good);
}

/*
 * Computes the Room Health Score (0..100) using floor(x + 0.5) half-up rounding,
 * matching CONTRACT.md section 3 and resq/score.py:health_score() identically.
 */
int resq_health_score(float mq135_ratio, float mq3_ratio, float temp_c, bool flame) {
    if (flame) {
        return 0;
    }
    double pen = (double)resq_penalty(mq135_ratio, 1.2f, 2.0f, 55.0f)
               + (double)resq_penalty(mq3_ratio, 1.2f, 2.0f, 45.0f)
               + (double)resq_penalty(temp_c, 32.0f, 45.0f, 25.0f);
    int score = (int)floor(100.0 - pen + 0.5);
    return clamp_int(score, 0, 100);
}

/*
 * Initializes the state machine to a safe default state:
 * relay ON, servos closed/locked, buzzer OFF, warm-up phase active.
 */
void resq_init(resq_state_t *s, uint32_t warmup_ms, uint32_t baseline_ms) {
    memset(s, 0, sizeof(*s));
    s->warmup_ms = warmup_ms;
    s->baseline_ms = baseline_ms;
    s->boot_phase = (warmup_ms > 0U) ? RESQ_BOOT_WARMUP
                  : (baseline_ms > 0U) ? RESQ_BOOT_BASELINE
                  : RESQ_BOOT_READY;
    s->mq135_base = 1.0f;
    s->mq3_base = 1.0f;
    s->mq135_ratio = 1.0f;
    s->mq3_ratio = 1.0f;
    s->temp_c = RESQ_DEFAULT_TEMP_C;
    s->score = 100;
    s->level = 0;
    s->hazard = (s->boot_phase == RESQ_BOOT_WARMUP) ? RESQ_HAZARD_WARMUP
              : (s->boot_phase == RESQ_BOOT_BASELINE) ? RESQ_HAZARD_BASELINE
              : RESQ_HAZARD_NONE;
    s->relay_on = 1;
    s->vent_open = 0;
    s->door_unlocked = 0;
    s->fan_on = 0;
    s->buzzer_on = 0;
}

/*
 * Records an incoming command (from UART or reset button) to be processed on the next step.
 */
void resq_apply_cmd(resq_state_t *s, const resq_cmd_t *cmd, uint32_t now_ms) {
    if (!s || !cmd) {
        return;
    }
    switch (cmd->type) {
    case RESQ_CMD_TEMP:
        /* Reject absurd sensor glitches outside -40..125 C */
        if (cmd->temp_c >= -40.0f && cmd->temp_c <= 125.0f) {
            s->temp_c = cmd->temp_c;
            s->last_temp_ms = now_ms;
            s->has_temp = true;
        }
        break;
    case RESQ_CMD_DISTRESS:
        s->pending_distress = true;
        break;
    case RESQ_CMD_OVERLOAD:
        s->pending_overload = true;
        break;
    case RESQ_CMD_RESET:
        s->pending_reset = true;
        break;
    default:
        break;
    }
}

/*
 * Advances timers, MQ boot calibration, score calculation, escalation ladder,
 * and actuator outputs by dt_ms (called every 100 ms from the main loop).
 */
void resq_step(resq_state_t *s, uint32_t dt_ms, uint16_t raw_mq135, uint16_t raw_mq3, bool flame_active) {
    if (!s) {
        return;
    }

    int prev_level = s->level;
    s->elapsed_ms += dt_ms;
    s->flame_now = flame_active;

    /* 1. Fall back to 27.0 C if ESP32 #1 hasn't sent temperature in 5 s. */
    if (!s->has_temp || (s->elapsed_ms - s->last_temp_ms) > RESQ_TEMP_TIMEOUT_MS) {
        s->temp_c = RESQ_DEFAULT_TEMP_C;
    }

    /* 2. Boot sequence: 3-minute MQ warm-up, then 2-minute clean-air baseline. */
    if (s->boot_phase == RESQ_BOOT_WARMUP) {
        s->mq135_ratio = 1.0f;
        s->mq3_ratio = 1.0f;
        if (s->elapsed_ms >= s->warmup_ms) {
            if (s->baseline_ms > 0U) {
                s->boot_phase = RESQ_BOOT_BASELINE;
                s->mq135_sum = 0.0;
                s->mq3_sum = 0.0;
                s->baseline_count = 0U;
            } else {
                s->boot_phase = RESQ_BOOT_READY;
            }
        }
    } else if (s->boot_phase == RESQ_BOOT_BASELINE) {
        s->mq135_sum += (double)raw_mq135;
        s->mq3_sum += (double)raw_mq3;
        s->baseline_count += 1U;
        s->mq135_ratio = 1.0f;
        s->mq3_ratio = 1.0f;
        if (s->elapsed_ms >= (s->warmup_ms + s->baseline_ms)) {
            double avg135 = s->mq135_sum / (double)s->baseline_count;
            double avg3 = s->mq3_sum / (double)s->baseline_count;
            s->mq135_base = (avg135 >= 1.0) ? (float)avg135 : 1.0f;
            s->mq3_base = (avg3 >= 1.0) ? (float)avg3 : 1.0f;
            s->boot_phase = RESQ_BOOT_READY;
        }
    } else {
        s->mq135_ratio = (float)raw_mq135 / s->mq135_base;
        s->mq3_ratio = (float)raw_mq3 / s->mq3_base;
    }

    /* 3. Compute health score (flame still drops score to 0 even during warmup). */
    s->score = resq_health_score(s->mq135_ratio, s->mq3_ratio, s->temp_c, flame_active);

    /* 4. Handle warden reset (clears latched levels and debounce timers). */
    if (s->pending_reset) {
        s->pending_reset = false;
        s->level = 0;
        s->overload_latched = false;
        s->distress_latched = false;
        s->flame_ms = 0U;
        s->danger_score_ms = 0U;
        s->warn_score_ms = 0U;
        s->clear_warn_ms = 0U;
        s->hazard = (s->boot_phase == RESQ_BOOT_WARMUP) ? RESQ_HAZARD_WARMUP
                  : (s->boot_phase == RESQ_BOOT_BASELINE) ? RESQ_HAZARD_BASELINE
                  : RESQ_HAZARD_NONE;
    }

    /* 5. Update continuous-duration debounce timers. */
    if (flame_active) {
        s->flame_ms += dt_ms;
    } else {
        s->flame_ms = 0U;
    }

    if (s->score < 50) {
        s->danger_score_ms += dt_ms;
    } else {
        s->danger_score_ms = 0U;
    }

    if (s->score < 70) {
        s->warn_score_ms += dt_ms;
    } else {
        s->warn_score_ms = 0U;
    }

    if (s->score >= 75) {
        s->clear_warn_ms += dt_ms;
    } else {
        s->clear_warn_ms = 0U;
    }

    /* 6. Apply incoming immediate level-2 triggers (overload / distress). */
    if (s->pending_overload) {
        s->pending_overload = false;
        s->overload_latched = true;
        if (s->level < 2) {
            s->level = 2;
            s->hazard = RESQ_HAZARD_OVERLOAD;
        }
    }
    if (s->pending_distress) {
        s->pending_distress = false;
        s->distress_latched = true;
        if (s->level < 2) {
            s->level = 2;
            s->hazard = RESQ_HAZARD_DISTRESS;
        }
    }

    /* 7. Evaluate escalation ladder (CONTRACT.md section 3). */
    if (s->flame_ms >= RESQ_FIRE_DEBOUNCE_MS) {
        s->level = 3;
        s->hazard = RESQ_HAZARD_FIRE;
    } else if (s->level < 3) {
        if (s->danger_score_ms >= RESQ_DANGER_DEBOUNCE_MS) {
            s->level = 2;
            if (!s->overload_latched && !s->distress_latched) {
                s->hazard = RESQ_HAZARD_GAS;
            }
        } else if (s->level < 2) {
            if (s->warn_score_ms >= RESQ_WARN_DEBOUNCE_MS) {
                s->level = 1;
                s->hazard = RESQ_HAZARD_GAS;
                s->clear_warn_ms = 0U;
            } else if (s->level == 1 && s->clear_warn_ms >= RESQ_WARN_CLEAR_MS) {
                /* Level 1 is NOT latched: clears after score >= 75 for 10 s. */
                s->level = 0;
            }
        }
    }

    /* Keep level 0 hazard label aligned with boot phase. */
    if (s->level == 0) {
        s->hazard = (s->boot_phase == RESQ_BOOT_WARMUP) ? RESQ_HAZARD_WARMUP
                  : (s->boot_phase == RESQ_BOOT_BASELINE) ? RESQ_HAZARD_BASELINE
                  : RESQ_HAZARD_NONE;
    }

    /* 8. Compute actuator states from level & latched overload flag. */
    s->relay_on = (s->level >= 3 || s->overload_latched) ? 0 : 1;
    s->vent_open = (s->level >= 2) ? 1 : 0;
    s->door_unlocked = (s->level >= 3) ? 1 : 0;
    s->fan_on = (s->level == 1 || s->level == 2) ? 1 : 0;

    if (s->level >= 3) {
        /* Fast urgent beep at level 3: 200 ms ON / 200 ms OFF */
        s->buzzer_on = ((s->elapsed_ms / 200U) % 2U == 0U) ? 1 : 0;
    } else if (s->level == 2) {
        /* Slower warning beep at level 2: 500 ms ON / 500 ms OFF */
        s->buzzer_on = ((s->elapsed_ms / 500U) % 2U == 0U) ? 1 : 0;
    } else {
        s->buzzer_on = 0;
    }

    if (s->level != prev_level) {
        s->level_changed = true;
    }
}

/*
 * Returns true if 500 ms has passed since the last UART telemetry packet,
 * or if the escalation level just changed (immediate alert).
 */
bool resq_should_send_status(resq_state_t *s) {
    if (!s) {
        return false;
    }
    if (s->level_changed || (s->elapsed_ms - s->last_status_ms) >= RESQ_STATUS_PERIOD_MS) {
        s->level_changed = false;
        s->last_status_ms = s->elapsed_ms;
        return true;
    }
    return false;
}

/*
 * Maps the internal hazard enum to the exact JSON string required by CONTRACT.md.
 */
const char *resq_hazard_name(resq_hazard_t hazard) {
    switch (hazard) {
    case RESQ_HAZARD_WARMUP:   return "warmup";
    case RESQ_HAZARD_BASELINE: return "baseline";
    case RESQ_HAZARD_GAS:      return "gas";
    case RESQ_HAZARD_FIRE:     return "fire";
    case RESQ_HAZARD_OVERLOAD: return "overload";
    case RESQ_HAZARD_DISTRESS: return "distress";
    case RESQ_HAZARD_NONE:
    default:                   return "none";
    }
}

/*
 * Formats the FRDM -> ESP32 #1 status JSON line into out_buf with trailing '\n'.
 */
int resq_format_status_json(const resq_state_t *s, char *out_buf, size_t out_size) {
    if (!s || !out_buf || out_size == 0U) {
        return -1;
    }
    int n = snprintf(
        out_buf,
        out_size,
        "{\"mq135\":%.2f,\"mq3\":%.2f,\"flame\":%d,\"score\":%d,"
        "\"level\":%d,\"hazard\":\"%s\",\"relay\":%d,\"vent\":%d,\"door\":%d}\n",
        (double)s->mq135_ratio,
        (double)s->mq3_ratio,
        s->flame_now ? 1 : 0,
        s->score,
        s->level,
        resq_hazard_name(s->hazard),
        s->relay_on,
        s->vent_open,
        s->door_unlocked);
    if (n < 0 || (size_t)n >= out_size) {
        return -1;
    }
    return n;
}

/* Helper: find a JSON key like `"cmd"` and return pointer right after its colon. */
static const char *find_json_key(const char *json, const char *key) {
    char pattern[24];
    int plen = snprintf(pattern, sizeof(pattern), "\"%s\"", key);
    if (plen <= 0 || (size_t)plen >= sizeof(pattern)) {
        return NULL;
    }
    const char *pos = strstr(json, pattern);
    if (!pos) {
        return NULL;
    }
    pos = skip_ws(pos + plen);
    if (*pos != ':') {
        return NULL;
    }
    return skip_ws(pos + 1);
}

/*
 * Hand-written, zero-heap JSON line parser for ESP32 #1 -> FRDM commands.
 * Must start with '{' and end with '}' (after trimming whitespace).
 */
bool resq_parse_cmd_line(const char *line, resq_cmd_t *out_cmd) {
    if (!line || !out_cmd) {
        return false;
    }
    memset(out_cmd, 0, sizeof(*out_cmd));

    const char *p = skip_ws(line);
    if (*p != '{') {
        return false;
    }
    size_t len = strlen(p);
    while (len > 0U && (p[len - 1U] == ' ' || p[len - 1U] == '\t' ||
                        p[len - 1U] == '\r' || p[len - 1U] == '\n')) {
        --len;
    }
    if (len < 2U || p[len - 1U] != '}') {
        return false;
    }

    const char *cmd_val = find_json_key(p, "cmd");
    if (!cmd_val || *cmd_val != '"') {
        return false;
    }
    ++cmd_val;

    const char *end_quote = strchr(cmd_val, '"');
    if (!end_quote) {
        return false;
    }
    size_t cmd_len = (size_t)(end_quote - cmd_val);

    if (cmd_len == 4U && strncmp(cmd_val, "temp", 4U) == 0) {
        const char *v_ptr = find_json_key(p, "v");
        if (!v_ptr) {
            return false;
        }
        if (*v_ptr != '-' && !isdigit((unsigned char)*v_ptr)) {
            return false;
        }
        char *end_num = NULL;
        float val = strtof(v_ptr, &end_num);
        if (end_num == v_ptr || !isfinite(val)) {
            return false;
        }
        out_cmd->type = RESQ_CMD_TEMP;
        out_cmd->temp_c = val;
        return true;
    }
    if (cmd_len == 8U && strncmp(cmd_val, "distress", 8U) == 0) {
        out_cmd->type = RESQ_CMD_DISTRESS;
        return true;
    }
    if (cmd_len == 8U && strncmp(cmd_val, "overload", 8U) == 0) {
        out_cmd->type = RESQ_CMD_OVERLOAD;
        return true;
    }
    if (cmd_len == 5U && strncmp(cmd_val, "reset", 5U) == 0) {
        out_cmd->type = RESQ_CMD_RESET;
        return true;
    }

    return false;
}
