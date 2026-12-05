#include <assert.h>
#include <stdio.h>
#include <string.h>

#include "safety_core.h"

/* Helper to advance the state machine by N ticks of 100 ms each. */
static void step_n(resq_state_t *s, int n, uint16_t mq135_raw, uint16_t mq3_raw, bool flame) {
    for (int i = 0; i < n; ++i) {
        resq_step(s, RESQ_TICK_MS, mq135_raw, mq3_raw, flame);
    }
}

static void test_health_score_contract_vectors(void) {
    /* Exact values from tests/test_core.py and CONTRACT.md section 3 */
    assert(resq_health_score(1.0f, 1.0f, 27.0f, false) == 100);
    assert(resq_health_score(1.0f, 1.0f, 27.0f, true) == 0);
    assert(resq_health_score(2.0f, 1.0f, 27.0f, false) == 45);
    assert(resq_health_score(1.6f, 1.0f, 27.0f, false) == 73); /* 100 - 27.5 = 72.5 -> 73 */
    assert(resq_health_score(9.0f, 9.0f, 99.0f, false) == 0);
}

static void test_warmup_and_baseline_calibration(void) {
    resq_state_t s;
    /* 180 s warmup, 120 s baseline */
    resq_init(&s, 180000U, 120000U);
    assert(s.boot_phase == RESQ_BOOT_WARMUP);
    assert(strcmp(resq_hazard_name(s.hazard), "warmup") == 0);
    assert(s.relay_on == 1 && s.vent_open == 0 && s.door_unlocked == 0);

    /* Advance 1800 ticks (180 s) -> enters baseline */
    step_n(&s, 1800, 500, 400, false);
    assert(s.boot_phase == RESQ_BOOT_BASELINE);
    assert(strcmp(resq_hazard_name(s.hazard), "baseline") == 0);

    /* Advance 1200 ticks (120 s) with clean-air raw ADC 1000 / 800 */
    step_n(&s, 1200, 1000, 800, false);
    assert(s.boot_phase == RESQ_BOOT_READY);
    assert(strcmp(resq_hazard_name(s.hazard), "none") == 0);

    /* Double raw ADC -> ratio 2.0 on mq135, 1.0 on mq3 -> score 45 */
    resq_step(&s, RESQ_TICK_MS, 2000, 800, false);
    assert(s.score == 45);
}

static void test_escalation_debounces_and_latching(void) {
    resq_state_t s;
    resq_init(&s, 0U, 0U);
    s.mq135_base = 1000.0f;
    s.mq3_base = 1000.0f;

    /* Level 1 (warn): 50 <= score < 70 needs 3 s (30 ticks). 1.8x -> score 59. */
    step_n(&s, 29, 1800, 1000, false);
    assert(s.level == 0);
    step_n(&s, 1, 1800, 1000, false);
    assert(s.level == 1);
    assert(strcmp(resq_hazard_name(s.hazard), "gas") == 0);
    assert(s.relay_on == 1 && s.vent_open == 0 && s.fan_on == 1);

    /* Level 1 clears only after score >= 75 for 10 s (100 ticks). */
    step_n(&s, 99, 1000, 1000, false);
    assert(s.level == 1);
    step_n(&s, 1, 1000, 1000, false);
    assert(s.level == 0);

    /* Level 2 (danger): score < 50 needs 3 s (30 ticks), then latches. */
    step_n(&s, 29, 2000, 1000, false);
    assert(s.level == 0);
    step_n(&s, 1, 2000, 1000, false);
    assert(s.level == 2 && s.vent_open == 1 && s.relay_on == 1);

    /* Returning to clean air does NOT clear Level 2 latch */
    step_n(&s, 150, 1000, 1000, false);
    assert(s.level == 2);

    /* Reset command clears latch */
    resq_cmd_t rst = { .type = RESQ_CMD_RESET, .temp_c = 0.0f };
    resq_apply_cmd(&s, &rst, s.elapsed_ms);
    resq_step(&s, RESQ_TICK_MS, 1000, 1000, false);
    assert(s.level == 0 && s.vent_open == 0);

    /* Level 3 (fire): flame for 500 ms (5 ticks) -> level 3, relay CUT, door UNLOCK */
    step_n(&s, 4, 1000, 1000, true);
    assert(s.level == 0);
    step_n(&s, 1, 1000, 1000, true);
    assert(s.level == 3);
    assert(strcmp(resq_hazard_name(s.hazard), "fire") == 0);
    assert(s.relay_on == 0 && s.vent_open == 1 && s.door_unlocked == 1);
}

static void test_uart_commands_and_temp_timeout(void) {
    resq_cmd_t cmd;
    assert(resq_parse_cmd_line("{\"cmd\":\"temp\",\"v\":27.4}\n", &cmd));
    assert(cmd.type == RESQ_CMD_TEMP && cmd.temp_c > 27.39f && cmd.temp_c < 27.41f);

    assert(resq_parse_cmd_line("{\"cmd\":\"distress\"}", &cmd));
    assert(cmd.type == RESQ_CMD_DISTRESS);

    assert(resq_parse_cmd_line("{\"cmd\":\"overload\"}", &cmd));
    assert(cmd.type == RESQ_CMD_OVERLOAD);

    assert(resq_parse_cmd_line("{\"cmd\":\"reset\"}", &cmd));
    assert(cmd.type == RESQ_CMD_RESET);

    assert(!resq_parse_cmd_line("not json", &cmd));
    assert(!resq_parse_cmd_line("{\"cmd\":\"temp\",\"v\":\"abc\"}", &cmd));
    assert(!resq_parse_cmd_line("{\"cmd\":\"unknown\"}", &cmd));

    resq_state_t s;
    resq_init(&s, 0U, 0U);
    s.mq135_base = 1000.0f;
    s.mq3_base = 1000.0f;
    assert(resq_parse_cmd_line("{\"cmd\":\"temp\",\"v\":45.0}", &cmd));
    resq_apply_cmd(&s, &cmd, s.elapsed_ms);
    resq_step(&s, RESQ_TICK_MS, 1000, 1000, false);
    assert(s.score == 75); /* temp=45 gives -25 penalty */

    /* After > 5 s without temp update, temp defaults back to 27.0 -> score 100 */
    step_n(&s, 51, 1000, 1000, false);
    assert(s.score == 100);

    /* Overload immediately jumps to level 2 AND cuts relay */
    assert(resq_parse_cmd_line("{\"cmd\":\"overload\"}", &cmd));
    resq_apply_cmd(&s, &cmd, s.elapsed_ms);
    resq_step(&s, RESQ_TICK_MS, 1000, 1000, false);
    assert(s.level == 2 && s.relay_on == 0 && strcmp(resq_hazard_name(s.hazard), "overload") == 0);

    /* Status JSON fits comfortably inside 200-byte UART limit */
    char json[RESQ_UART_LINE_MAX];
    int len = resq_format_status_json(&s, json, sizeof(json));
    assert(len > 20 && len < 200);
    assert(json[len - 1] == '\n');
    assert(strstr(json, "\"hazard\":\"overload\"") != NULL);
}

int main(void) {
    test_health_score_contract_vectors();
    test_warmup_and_baseline_calibration();
    test_escalation_debounces_and_latching();
    test_uart_commands_and_temp_timeout();
    printf("ALL FRDM SAFETY CORE UNIT TESTS PASSED\n");
    return 0;
}
