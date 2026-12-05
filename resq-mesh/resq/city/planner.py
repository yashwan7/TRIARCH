"""Responder action plan: local Ollama model with a rule-based template fallback.

The model only WRITES the briefing from facts the rules already decided. If Ollama is not
running, is slow (timeout) or returns junk, the template is used and labelled 'rules'.
"""
import logging

import httpx

from resq import config

log = logging.getLogger("resq.planner")

HAZARD_WORDS = {
    "fire": "fire confirmed by flame sensor",
    "gas": "toxic gas / smoke build-up",
    "overload": "electrical overload (pre-fire risk), power already cut",
    "distress": "acoustic distress (alarm or scream) detected",
}


def facts(inc: dict) -> dict:
    t = inc["triage"]
    h = t["hospital"]["chosen"]
    b = t["blood_bank"]
    return {
        "building": inc["bid"],
        "hazard": HAZARD_WORDS.get(inc["hazard"], inc["hazard"]),
        "severity": inc["severity"],
        "score": inc["score"],
        "inside": inc["inside"],
        "hospital": f"{h['name']} ({h['km']} km, ETA {h['eta_min']} min, ICU free {h['icu_free']})" if h else "none",
        "blood_bank": f"{b['name']} ({b['km']} km)" if b else "none",
        "responders": ", ".join(f"{r['type']} {r.get('id') or '(none free)'}"
                                + (f" ETA {r['eta_min']} min" if r.get('eta_min') else "")
                                for r in t["responders"]),
    }


def template_plan(inc: dict) -> str:
    f = facts(inc)
    lines = [
        f"1. Dispatch: {f['responders']}.",
        f"2. Hazard: {f['hazard']}; severity {f['severity']}, room health score {f['score']}/100.",
        f"3. Occupants: {f['inside']} people checked in; search and evacuate, confirm count at the exit.",
        f"4. Medical: route casualties to {f['hospital']}; pre-alert ICU.",
        f"5. Blood: notify {f['blood_bank']} to keep O- units ready.",
    ]
    if inc["hazard"] == "gas":
        lines.append("6. Crew safety: breathing apparatus on entry; no sparks or ignition sources in the gas zone.")
    elif inc["hazard"] == "fire":
        lines.append("6. Crew safety: breathing apparatus on entry; power to the building is already cut at the relay.")
    elif inc["hazard"] == "overload":
        lines.append("6. Crew safety: treat wiring as live until isolated at the mains; use a CO2 extinguisher, not water.")
    return "\n".join(lines)


def ollama_plan(inc: dict, timeout: float = None):
    f = facts(inc)
    prompt = (
        "You are an emergency dispatch assistant in India. Write a numbered action plan of at most 6 short "
        "lines for responders. Use ONLY these facts; do not change the hospital, blood bank or units, and do "
        "not invent numbers.\n" + "\n".join(f"- {k}: {v}" for k, v in f.items())
    )
    try:
        r = httpx.post(f"{config.OLLAMA_URL}/api/generate",
                       json={"model": config.OLLAMA_MODEL, "prompt": prompt, "stream": False,
                             "options": {"temperature": 0.2, "num_predict": 220}},
                       timeout=timeout or config.OLLAMA_TIMEOUT)
        r.raise_for_status()
        text = (r.json().get("response") or "").strip()
        if len(text) < 20:
            return None
        return text
    except Exception as e:
        log.info("Ollama unavailable (%s); using rule template", type(e).__name__)
        return None


def make_plan(inc: dict):
    text = ollama_plan(inc)
    if text:
        return text, "ai"
    return template_plan(inc), "rules"
