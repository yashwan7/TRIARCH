"""The shared contract: MQTT topic names and message field lists.

Firmware (ESP32 / FRDM), gateway, city console and simulator must all match this file.
If you change anything here, update CONTRACT.md and tell the whole team.
"""

HAZARDS = ("gas", "fire", "overload", "distress")


def t_env(b: str) -> str:
    return f"resq/{b}/r1/env"


def t_power(b: str) -> str:
    return f"resq/{b}/r1/power"


def t_people(b: str) -> str:
    return f"resq/{b}/people"


def t_alert(b: str) -> str:
    return f"resq/{b}/alert"


def t_status(b: str, node: str) -> str:
    return f"resq/{b}/{node}/status"


def t_cmd(b: str) -> str:
    return f"resq/{b}/cmd"   # {"cmd":"reset"} | {"cmd":"overload"}  (ESP32 #1 forwards to FRDM)


T_SOS = "resq/city/sos"
T_ACK = "resq/city/ack"

NODES = ("frdm", "esp1", "esp2")

ENV_FIELDS = ("mq135", "mq3", "temp", "hum", "sound", "lux", "flame", "score", "level", "relay_on", "ts")
POWER_FIELDS = ("amps", "overload", "ts")
PEOPLE_FIELDS = ("inside", "event", "tag_hash", "ts")
ALERT_FIELDS = ("hazard", "level", "actions", "ts")
SOS_FIELDS = ("sos_id", "bid", "lat", "lon", "hazard", "severity", "score", "inside", "ts", "seq", "hmac")
ACK_FIELDS = ("sos_id", "hospital", "blood_bank", "eta_min", "responders")


def missing_fields(payload: dict, fields: tuple) -> list:
    return [f for f in fields if f not in payload]
