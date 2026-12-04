"""Public hospital console projection. No legacy resource fixtures or personal fields."""
import time

from . import incident_archive
from .breathenet_engine import N1, N2, fresh, public_room
from .database import rows

FIELDS = {
    N1: ("mq135", "temp_c", "rh_pct", "flame", "ldr_pct", "servo_actual"),
    N2: ("sound_rms", "motion", "obstacle", "distance_cm", "water_detected",
         "water_raw", "soil_pct", "soil_raw", "mq7_raw", "fan_actual", "sos"),
}


def reading(state, node, now):
    sample = state["nodes"].get(node)
    if not sample:
        return dict(status="missing", ts=None, values={})
    status = ("stale" if not fresh(state, sample, now) else
              "warming" if not sample.get("ready", True) else "reporting")
    values = {k: sample[k] for k in FIELDS[node] if k in sample} if status == "reporting" else {}
    if node == N2 and status == "reporting" and sample.get("gps_fix") == "GPS":
        values["gps"] = [sample["lat"], sample["lng"]]
    return dict(status=status, ts=sample["ts"], values=values)


def energy(db, state, now):
    meter = state.get("meter") or {}
    current = bool(meter.get("verified_dc") and fresh(state, meter, now))
    totals = dict(db.execute("SELECT sum(wh) wh, sum(seconds) seconds FROM dc_intervals").fetchone())
    runs = rows(db, """SELECT r.id,r.mode,r.start,r.stop,sum(d.wh) wh,sum(d.seconds) seconds,
        3600.0*sum(d.wh)/nullif(sum(d.seconds),0) mean_w
        FROM runs r LEFT JOIN dc_intervals d ON d.run_id=r.id GROUP BY r.id ORDER BY r.id DESC""")
    # Compare consecutive completed trials in order. Retain increases as negative savings.
    pair = runs[:2]
    delta = None
    if (len(pair) == 2 and pair[0]["mode"] == "optimized" and pair[1]["mode"] == "baseline"
            and all(r["stop"] and r["mean_w"] is not None for r in pair)):
        delta = (pair[1]["mean_w"] - pair[0]["mean_w"]) * pair[0]["seconds"] / 3600
    return dict(**totals, power_w=meter["power_w"] if current else None,
                meter_ts=meter.get("ts"), runs=runs[:20], comparison_wh=delta)


def snapshot(db, state):
    now = time.time()
    room = public_room(state)
    active = state.get("incident")
    nodes = {k: reading(state, k, now) for k in FIELDS}
    # Historical snapshots can predate the current readiness and calibration rules.
    a, b = (state["nodes"].get(k, {}) for k in (N1, N2))
    complete = (all(n["status"] == "reporting" for n in nodes.values())
                and all(a.get(k) is not None for k in ("mq135","temp_c","rh_pct","flame"))
                and b.get("sound_rms") is not None
                and all(k in state["base"] or k+"_base" in sample for k,sample in (("mq135",a),("sound_rms",b))))
    if not complete:
        room["score"] = None
        if room["hazard_state"] in ("OPTIMAL","DEGRADED_AIR"):
            room["hazard_state"] = "PARTIAL"
    return dict(
        room="Room A", source=state["source"], server_time=now,
        scenario=state.get("scenario") if state["source"] == "simulated" else None,
        wan_drill=bool(state.get("offline")), hazard=room["hazard_state"],
        score=room["score"], penalties=room.get("penalties") if room["score"] is not None else None,
        nodes=nodes,
        energy=energy(db, state, now), controls=room["cmd"],
        active_id=active["capsule"]["patient_id"] if active else None,
        acknowledged_at=active.get("ack_at") if active else None,
        flags=[f for f in active["capsule"]["red_flags"] if f in
               ("MANUAL_SOS","PANIC_BUTTON","ACTIVE_FLAME","SMOKE_GAS_EXPOSURE")] if active else [],
        incidents=incident_archive.list_incidents(db),
    )
