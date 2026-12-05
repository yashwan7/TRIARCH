import { useState } from "react";
import { Activity, ClipboardPlus, HeartPulse, Search, UserRound, Users } from "lucide-react";
import { Badge, Card, Dialog, Empty, Loading, Row, Stat } from "../ui";
import { num, stamp, words } from "../format";
import { demo } from "../api";
import { usePoll } from "./usePoll";
import { BandBadge, GoldenBar, VITALS, useClock } from "./careUi";

function VitalsForm({ c, act, busy, done }) {
  const [v, setV] = useState({});
  const [fall, setFall] = useState(false);
  return (
    <form
      className="cx-vitals"
      onSubmit={async (e) => {
        e.preventDefault();
        const body = Object.fromEntries(Object.entries(v).filter(([, x]) => x !== "").map(([k, x]) => [k, +x]));
        if (fall) body.fall_detected = true;
        if (await act("care/casualties/" + c.id + "/vitals", body, "Vitals recorded for " + c.label)) done?.();
      }}
    >
      {VITALS.map(([k, label, unit, lo, hi]) => (
        <label key={k}>
          {label} <span className="cx-faint">{unit}</span>
          <input type="number" step="any" min={lo} max={hi} placeholder={c.vitals?.[k] ?? "—"} value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
        </label>
      ))}
      <label className="cx-check" style={{ alignSelf: "center" }}>
        <input type="checkbox" checked={fall} onChange={(e) => setFall(e.target.checked)} /> Fall reported
      </label>
      <button className="btn-primary" disabled={busy || (!Object.values(v).some((x) => x !== "") && !fall)}>
        <HeartPulse />
        Record measured values
      </button>
    </form>
  );
}

function Detail({ c, act, busy, now, close }) {
  return (
    <Dialog title={c.label} onClose={close}>
      <div className="cx-split">
        <BandBadge band={c.triage.band} />
        <Badge tone={c.source === "drill" ? "demo" : c.source === "sos" ? "bad" : "info"}>{c.source === "drill" ? "Drill fixture" : c.source === "sos" ? "From SOS" : "Staff registered"}</Badge>
        <Badge tone="muted">{words(c.status)}</Badge>
        {c.blood_group && <Badge tone="muted">Group {c.blood_group}</Badge>}
      </div>
      <GoldenBar remaining={c.onset_at + 3600 - now} />
      <div className="cx-rows">
        {VITALS.map(([k, label, unit]) => (
          <Row key={k} label={label}>{c.vitals[k] == null ? "Not measured" : num(c.vitals[k], k === "temperature" ? 1 : 0) + " " + unit}</Row>
        ))}
        <Row label="Recorded">{c.vitals_at ? stamp(c.vitals_at) + " · " + c.vitals_by : "No vitals yet"}</Row>
      </div>
      {c.triage.reasons.length > 0 && (
        <div className="cx-chips-wrap">
          {c.triage.reasons.map((r) => (
            <span key={r.text} className="cx-tag">{r.text} · +{r.points}</span>
          ))}
        </div>
      )}
      {c.id ? (
        <>
          <VitalsForm c={c} act={act} busy={busy} />
          <div className="cx-split">
            {["waiting", "in_care", "closed"].map((s) => (
              <button key={s} className="btn-sm" disabled={busy || c.status === s} onClick={() => act("care/casualties/" + c.id + "/status", { status: s }, "Status: " + words(s))}>
                {words(s)}
              </button>
            ))}
          </div>
        </>
      ) : (
        <button
          className="btn-primary"
          disabled={busy}
          onClick={async () => (await act("care/casualties", { label: "Room A occupant", incident_id: c.incident_id }, "Casualty registered from the SOS")) && close()}
        >
          <ClipboardPlus />
          Register this SOS casualty
        </button>
      )}
      {c.notes && <p className="cx-faint">{c.notes}</p>}
      <p className="cx-faint">Decision support from recorded values. Not a diagnosis.</p>
    </Dialog>
  );
}

function Register({ act, busy, close }) {
  const [f, setF] = useState({ label: "", onset: 0, group: "", flags: "" });
  return (
    <Dialog title="Register a casualty" onClose={close}>
      <form
        className="cx-form"
        style={{ gridTemplateColumns: "1fr 1fr" }}
        onSubmit={async (e) => {
          e.preventDefault();
          const body = { label: f.label, onset_minutes_ago: +f.onset, red_flags: f.flags.split(",").map((x) => x.trim()).filter(Boolean) };
          if (f.group) body.blood_group = f.group;
          if (await act("care/casualties", body, "Casualty registered")) close();
        }}
      >
        <label style={{ gridColumn: "1 / -1" }}>
          Label (no real names in drills)
          <input type="text" required maxLength={80} value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })} placeholder="e.g. Corridor casualty" />
        </label>
        <label>
          Onset (minutes ago)
          <input type="number" min="0" max="720" value={f.onset} onChange={(e) => setF({ ...f, onset: e.target.value })} />
        </label>
        <label>
          Blood group (if known)
          <select value={f.group} onChange={(e) => setF({ ...f, group: e.target.value })}>
            <option value="">Unknown</option>
            {["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"].map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </label>
        <label style={{ gridColumn: "1 / -1" }}>
          Red flags (comma separated, observed only)
          <input type="text" value={f.flags} onChange={(e) => setF({ ...f, flags: e.target.value })} placeholder="e.g. hemorrhage, smoke inhalation" />
        </label>
        <button className="btn-primary" disabled={busy}>Register</button>
      </form>
    </Dialog>
  );
}

export function useCare(ov) {
  return usePoll("care/queue", 5000, ov.ledger.count);
}

export default function Patients({ ov, act, busy }) {
  const { data } = useCare(ov);
  const [open, setOpen] = useState(null);
  const [reg, setReg] = useState(false);
  const [q, setQ] = useState("");
  if (!data) return <Loading lines={6} />;
  const now = data.now;
  const list = data.items.filter((c) => !q || c.label.toLowerCase().includes(q.toLowerCase()));
  const sel = open && data.items.find((c) => (c.id || c.incident_id) === open);
  const counts = data.items.reduce((m, c) => ((m[c.triage.band] = (m[c.triage.band] || 0) + 1), m), {});
  return (
    <>
      <div className="cx-grid k4">
        <Stat icon={Users} tone="blue" label="Active casualties" value={data.items.length} note={demo ? "Drill fixtures and drill SOS" : "Registered on this gateway"} />
        <Stat icon={Activity} tone="red" label="Immediate" value={counts.RED || 0} note="Severity ≥ 6 (prototype rule)" />
        <Stat icon={UserRound} tone="teal" label="Needs assessment" value={counts.UNASSESSED || 0} note="No measured values yet" />
        <Stat icon={HeartPulse} tone="amber" label="Handoffs confirmed" value={data.stats.handoffs_received} note={data.stats.handed_off + " handed off"} />
      </div>
      <Card
        title="Patient registry"
        icon={Users}
        action={
          <>
            <div className="cx-search" style={{ width: 220 }}>
              <Search />
              <input type="search" placeholder="Search label" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search casualties" />
            </div>
            <button className="btn-primary btn-sm" onClick={() => setReg(true)}>
              <ClipboardPlus />
              Register
            </button>
          </>
        }
        flush
      >
        {list.length ? (
          <div className="cx-scroll">
            <table className="cx-table">
              <thead>
                <tr>
                  <th>Casualty</th>
                  <th>Triage</th>
                  <th className="r">HR</th>
                  <th className="r">SpO₂</th>
                  <th className="r">SBP</th>
                  <th className="r">RR</th>
                  <th>Golden hour</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {list.map((c) => (
                  <tr key={c.id || c.incident_id}>
                    <td>
                      <b style={{ fontWeight: 500 }}>{c.label}</b>
                      <div className="cx-faint">{c.id || c.incident_id} · {c.source === "drill" ? "drill fixture" : c.source}</div>
                    </td>
                    <td><BandBadge band={c.triage.band} /></td>
                    {["heart_rate", "spo2", "systolic_bp", "respiratory_rate"].map((k) => (
                      <td key={k} className="r tnum">{c.vitals[k] ?? "—"}</td>
                    ))}
                    <td style={{ minWidth: 150 }}><GoldenBar remaining={c.onset_at + 3600 - now} /></td>
                    <td><Badge tone="muted">{words(c.status)}</Badge></td>
                    <td className="r"><button className="btn-sm" onClick={() => setOpen(c.id || c.incident_id)}>Open</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty icon={Users} title="No casualties registered">Register one, or raise an SOS. {demo ? "" : "Device mode never invents patients."}</Empty>
        )}
      </Card>
      {sel && <DetailClock c={sel} act={act} busy={busy} now={now} close={() => setOpen(null)} />}
      {reg && <Register act={act} busy={busy} close={() => setReg(false)} />}
    </>
  );
}

function DetailClock(props) {
  const now = useClock(props.now);
  return <Detail {...props} now={now} />;
}
