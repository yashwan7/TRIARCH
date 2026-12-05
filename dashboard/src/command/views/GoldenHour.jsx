import { useState } from "react";
import { CheckCircle2, Download, FileCheck2, Hospital, Hourglass, Send, Timer } from "lucide-react";
import { Badge, Card, Empty, Loading, Row, Stat } from "../ui";
import { km, shortHash, stamp } from "../format";
import { apiUrl } from "../api";
import { useCare } from "./Patients";
import { BandBadge, GoldenBar, mmss, useClock } from "./careUi";

function Planner({ c, hospitals, act, busy, now }) {
  const [hid, setHid] = useState(hospitals.find((h) => h.emergency)?.id || hospitals[0]?.id);
  const h = hospitals.find((x) => x.id === hid);
  const left = c.onset_at + 3600 - now;
  const arrive = h ? left - h.eta_min_est * 60 : null;
  return (
    <div className="cx-plan">
      <label>
        Destination
        <select value={hid} onChange={(e) => setHid(e.target.value)}>
          {hospitals.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name.split(",")[0]} · {km(x.distance_km)} · ~{x.eta_min_est} min{x.emergency ? " · emergency" : ""}
            </option>
          ))}
        </select>
      </label>
      {h && (
        <p className={"cx-help " + (arrive < 0 ? "over" : "")}>
          Arrives with <b className="tnum">{arrive < 0 ? "golden hour already elapsed" : mmss(arrive) + " of the golden hour left"}</b> (straight-line estimate).
        </p>
      )}
      <button className="btn-primary" disabled={busy || !hid} onClick={() => act("care/casualties/" + c.id + "/handoff", { hospital_id: hid }, "Handoff packet prepared and hash-chained")}>
        <Send />
        Prepare handoff packet
      </button>
    </div>
  );
}

export default function GoldenHour({ ov, act, busy }) {
  const { data } = useCare(ov);
  const now = useClock(data?.now ?? 0);
  if (!data) return <Loading lines={6} />;
  const waiting = data.items.filter((c) => c.id && c.status !== "handed_off").sort((a, b) => a.onset_at - b.onset_at);
  const handed = data.items.filter((c) => c.handoff);
  const within = waiting.filter((c) => c.onset_at + 3600 - now > 0).length;
  return (
    <>
      <div className="cx-grid k4">
        <Stat icon={Hourglass} tone="teal" label="Within golden hour" value={within} unit={"/ " + waiting.length} note="Awaiting handoff" />
        <Stat icon={Timer} tone="red" label="Past golden hour" value={waiting.length - within} note="Elapsed since onset" />
        <Stat icon={Send} tone="blue" label="Packets prepared" value={data.stats.recent_handoffs.length} note="Signed into the ledger" />
        <Stat icon={CheckCircle2} tone="amber" label="Receipt confirmed" value={data.stats.handoffs_received} note="Confirmed by staff" />
      </div>
      <div className="cx-grid k2">
        {waiting.length ? (
          waiting.map((c) => (
            <Card key={c.id} title={c.label} icon={Hourglass} action={<BandBadge band={c.triage.band} />}>
              <GoldenBar remaining={c.onset_at + 3600 - now} />
              <div className="cx-rows" style={{ margin: "8px 0" }}>
                <Row label="Onset">{stamp(c.onset_at)}</Row>
                <Row label="Blood group">{c.blood_group || "Unknown"}</Row>
                <Row label="Key findings">{c.triage.reasons.slice(0, 2).map((r) => r.text).join(" · ") || "—"}</Row>
              </div>
              <Planner c={c} hospitals={data.hospitals} act={act} busy={busy} now={now} />
            </Card>
          ))
        ) : (
          <Card title="Awaiting handoff" icon={Hourglass}>
            <Empty icon={Hourglass} title="Nobody is waiting">Registered casualties appear here with their golden-hour clock.</Empty>
          </Card>
        )}
      </div>
      <Card title="Handoff packets" icon={FileCheck2} flush>
        {handed.length ? (
          <div className="cx-scroll">
            <table className="cx-table">
              <thead>
                <tr>
                  <th>Casualty</th>
                  <th>Destination</th>
                  <th>Prepared</th>
                  <th>Elapsed at handoff</th>
                  <th>Ledger</th>
                  <th>Received</th>
                  <th className="r">Packet</th>
                </tr>
              </thead>
              <tbody>
                {handed.map((c) => {
                  const h = c.handoff;
                  return (
                    <tr key={h.id}>
                      <td>{c.label}</td>
                      <td>
                        <Hospital size={13} style={{ verticalAlign: -2 }} /> {h.hospital_name.split(",")[0]}
                      </td>
                      <td className="tnum">{stamp(h.prepared_at)}</td>
                      <td className="tnum">{mmss(h.packet.golden_hour.elapsed_s)}</td>
                      <td className="mono cx-muted">{shortHash(h.record_hash)}</td>
                      <td>
                        {h.received_at ? (
                          <Badge tone="ok">{stamp(h.received_at)}</Badge>
                        ) : (
                          <button className="btn-sm" disabled={busy} onClick={() => act("care/handoffs/" + h.id + "/received", {}, "Receipt confirmed")}>
                            Confirm received
                          </button>
                        )}
                      </td>
                      <td className="r">
                        <a className="btn btn-sm" href={apiUrl("care/handoffs/" + h.id)} download>
                          <Download />
                          JSON
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty icon={FileCheck2} title="No handoff packets yet">A packet records the casualty summary, triage reasons, golden-hour time and destination, signed into the ledger. It is not sent anywhere by this system.</Empty>
        )}
      </Card>
    </>
  );
}
