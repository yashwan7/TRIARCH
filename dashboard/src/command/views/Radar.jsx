import { useMemo, useState } from "react";
import { Ambulance, Crosshair, Navigation, Radar as RadarIcon, Truck } from "lucide-react";
import { Badge, Card, Empty, Loading, Row, Seg, Stat } from "../ui";
import { km, words } from "../format";
import { unitState } from "../map/CommandMap";

const TONE = { available: "#34d399", offered: "#fbbf24", assigned: "#38bdf8", busy: "#f59e0b", offline: "#64748b" };
const LABEL = { available: "Available", offered: "Offer pending", assigned: "Assigned", busy: "Busy", offline: "Offline / stale GPS" };

function bearing(a, b) {
  const r = Math.PI / 180;
  const y = Math.sin((b.lng - a.lng) * r) * Math.cos(b.lat * r);
  const x = Math.cos(a.lat * r) * Math.sin(b.lat * r) - Math.sin(a.lat * r) * Math.cos(b.lat * r) * Math.cos((b.lng - a.lng) * r);
  return (Math.atan2(y, x) / r + 360) % 360;
}
const compass = (d) => ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(d / 45) % 8];

export default function Radar({ res, act, busy }) {
  const [range, setRange] = useState(1);
  const [sel, setSel] = useState(null);
  const units = useMemo(
    () => (res?.ambulances || []).map((u) => ({ ...u, state: unitState(u), brg: bearing(res.anchor, u) })).sort((a, b) => a.distance_km - b.distance_km),
    [res],
  );
  if (!res) return <Loading lines={6} />;
  const R = 200;
  const pos = (u) => {
    const d = Math.min(u.distance_km, range) / range;
    const a = (u.brg - 90) * (Math.PI / 180);
    return [R + Math.cos(a) * d * (R - 14), R + Math.sin(a) * d * (R - 14)];
  };
  const s = units.find((u) => u.id === sel);
  const inRange = units.filter((u) => u.distance_km <= range);
  const count = (k) => units.filter((u) => u.state === k).length;
  return (
    <>
      <div className="cx-grid k4">
        <Stat icon={Ambulance} tone="teal" label="Available" value={count("available")} unit={"/ " + units.length} note="Simulated fleet" />
        <Stat icon={Truck} tone="amber" label="Offers pending" value={count("offered")} note={res.incident ? "For the open SOS" : "No open SOS"} />
        <Stat icon={Navigation} tone="blue" label="Nearest unit" value={units[0] ? km(units[0].distance_km) : "—"} note={units[0] ? units[0].callsign + " · ~" + units[0].eta_min_est + " min" : ""} />
        <Stat icon={Crosshair} tone="red" label="Centre" value={res.anchor.kind === "incident" ? "Open SOS" : "Room A"} note={res.anchor.lat.toFixed(4) + ", " + res.anchor.lng.toFixed(4)} />
      </div>
      <div className="cx-grid wide">
        <Card title="GPS radar" icon={RadarIcon} sub={inRange.length + " units within " + range + " km"} action={<Seg label="Range" value={range} onChange={setRange} options={[[0.5, "0.5 km"], [1, "1 km"], [3, "3 km"], [5, "5 km"]]} />}>
          <div className="cx-radar">
            <svg viewBox="0 0 400 400" role="img" aria-label={"Radar of ambulances within " + range + " km"}>
              <defs>
                <radialGradient id="rg" cx="50%" cy="50%" r="50%">
                  <stop offset="0" stopColor="rgba(45,212,191,.10)" />
                  <stop offset="1" stopColor="rgba(45,212,191,0)" />
                </radialGradient>
                <linearGradient id="sweep" x1="0" x2="1">
                  <stop offset="0" stopColor="rgba(45,212,191,0)" />
                  <stop offset="1" stopColor="rgba(45,212,191,.28)" />
                </linearGradient>
              </defs>
              <circle cx={R} cy={R} r={R - 2} fill="url(#rg)" stroke="rgba(148,170,196,.18)" />
              {[0.25, 0.5, 0.75].map((f) => (
                <circle key={f} cx={R} cy={R} r={(R - 14) * f} fill="none" stroke="rgba(148,170,196,.12)" strokeDasharray="3 5" />
              ))}
              {[0, 45, 90, 135].map((a) => {
                const t = (a * Math.PI) / 180;
                return <line key={a} x1={R - Math.cos(t) * (R - 4)} y1={R - Math.sin(t) * (R - 4)} x2={R + Math.cos(t) * (R - 4)} y2={R + Math.sin(t) * (R - 4)} stroke="rgba(148,170,196,.08)" />;
              })}
              {["N", "E", "S", "W"].map((l, i) => {
                const t = ((i * 90 - 90) * Math.PI) / 180;
                return <text key={l} x={R + Math.cos(t) * (R - 14)} y={R + Math.sin(t) * (R - 14) + 4} textAnchor="middle" className="lbl">{l}</text>;
              })}
              {[0.25, 0.5, 0.75, 1].map((f) => (
                <text key={f} x={R + 4} y={R - (R - 14) * f + 12} className="lbl small">{+(range * f).toFixed(2)} km</text>
              ))}
              <g className="sweep">
                <path d={`M${R} ${R} L${R} 14 A${R - 14} ${R - 14} 0 0 1 ${R + (R - 14) * Math.sin(Math.PI / 5)} ${R - (R - 14) * Math.cos(Math.PI / 5)} Z`} fill="url(#sweep)" />
              </g>
              <circle cx={R} cy={R} r="7" pointerEvents="none" fill={res.incident ? "#ef4444" : "#2dd4bf"} stroke="#fff" strokeWidth="2" />
              {units.map((u) => {
                const [x, y] = pos(u);
                const out = u.distance_km > range;
                return (
                  <g key={u.id} className={"blip" + (u.id === sel ? " sel" : "")} onClick={() => setSel(u.id)} style={{ cursor: "pointer", opacity: out ? 0.35 : 1 }}>
                    <circle cx={x} cy={y} r="14" fill="transparent" />
                    <circle cx={x} cy={y} r={u.id === sel ? 9 : 6} fill={TONE[u.state]} stroke="#060a11" strokeWidth="2" />
                    {u.id === sel && <circle cx={x} cy={y} r="15" fill="none" stroke={TONE[u.state]} opacity=".6" />}
                    <title>{u.callsign + " · " + LABEL[u.state] + " · " + km(u.distance_km)}</title>
                  </g>
                );
              })}
            </svg>
          </div>
          <div className="cx-legend" style={{ justifyContent: "center", marginTop: 6 }}>
            {Object.entries(LABEL).map(([k, v]) => (
              <span key={k}>
                <i style={{ background: TONE[k], height: 8, width: 8, borderRadius: 4 }} />
                {v}
              </span>
            ))}
          </div>
          <p className="cx-faint" style={{ textAlign: "center", marginTop: 6 }}>Bearings and distances from simulated fleet positions. Units beyond the range sit dimmed on the edge.</p>
        </Card>
        <Card title={s ? s.callsign : "Units by distance"} icon={Ambulance} action={s && <button className="btn-sm" onClick={() => setSel(null)}>All units</button>} flush={!s}>
          {s ? (
            <>
              <div className="cx-split">
                <Badge tone={{ available: "ok", offered: "warn", assigned: "info", busy: "warn", offline: "muted" }[s.state]}>{LABEL[s.state]}</Badge>
                <Badge tone="demo">Simulated fleet</Badge>
              </div>
              <div className="cx-rows" style={{ marginTop: 8 }}>
                <Row label="Bearing">{Math.round(s.brg)}° {compass(s.brg)}</Row>
                <Row label="Distance">{km(s.distance_km)}</Row>
                <Row label="Est. arrival">~{s.eta_min_est} min</Row>
                <Row label="Type">{s.vehicle_type}</Row>
                <Row label="Crew">{s.crew || "—"}</Row>
                <Row label="Fleet status">{words(s.status)}</Row>
                <Row label="GPS age">{s.stale_gps ? "Stale" : s.gps_age_s != null ? s.gps_age_s + " s" : "—"}</Row>
              </div>
              {s.offer && (
                <button className="btn-primary" style={{ marginTop: 10 }} disabled={busy} onClick={() => act("response/assign", { ambulance_id: s.id }, s.callsign + " assigned")}>
                  <Truck />
                  Assign to open SOS
                </button>
              )}
            </>
          ) : units.length ? (
            <div className="cx-reslist" style={{ maxHeight: 520 }}>
              {units.map((u) => (
                <button key={u.id} className="cx-res" onClick={() => setSel(u.id)}>
                  <span className="ico" style={{ "--c": TONE[u.state] }}>
                    <Ambulance />
                  </span>
                  <span className="txt">
                    <b>{u.callsign}</b>
                    <small>
                      {km(u.distance_km)} · {Math.round(u.brg)}° {compass(u.brg)} · ~{u.eta_min_est} min
                    </small>
                  </span>
                  <span className="av">
                    <Badge tone={{ available: "ok", offered: "warn", assigned: "info", busy: "warn", offline: "muted" }[u.state]}>{LABEL[u.state]}</Badge>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <Empty icon={Ambulance} title="No units" />
          )}
        </Card>
      </div>
    </>
  );
}
