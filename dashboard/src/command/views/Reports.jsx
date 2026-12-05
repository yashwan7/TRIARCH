import { useEffect, useState } from "react";
import { Bot, Download, FileText, ListChecks, ScrollText, Sparkles } from "lucide-react";
import { Badge, Card, Empty, Loading, Row, Seg } from "../ui";
import { api, apiUrl, demo } from "../api";
import { shortHash, stamp, words } from "../format";
import { usePoll } from "./usePoll";

const sourceBadge = (s) =>
  s?.startsWith("ollama") ? <Badge tone="info" icon={Bot}>Local AI · {s.slice(7)}</Badge> : <Badge tone="ok">Deterministic</Badge>;

function ReportView({ id }) {
  const [r, setR] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    let alive = true;
    setR(null);
    api("reports/" + id).then((x) => alive && setR(x)).catch((e) => alive && setErr(e.message));
    return () => {
      alive = false;
    };
  }, [id]);
  if (err) return <Empty icon={FileText} title="Report unavailable">{err}</Empty>;
  if (!r) return <Loading lines={6} />;
  const f = r.facts;
  const h = r.headline;
  return (
    <div className="cx-report">
      <div className="cx-split">
        <Badge tone={f.mode === "simulation" ? "demo" : "ok"}>{f.mode === "simulation" ? "Simulation data" : "Device data"}</Badge>
        {sourceBadge(r.narrative_source)}
        <span className="mono cx-faint">ledger {shortHash(r.record_hash)}</span>
        <span className="grow" />
        <a className="btn btn-sm" href={apiUrl("reports/" + id, "&format=md")} download><Download />Markdown</a>
        <a className="btn btn-sm" href={apiUrl("reports/" + id)} download><Download />JSON</a>
      </div>
      <section>
        <h4 className="cx-h4">Summary narrative</h4>
        {r.narrative ? (
          <>
            <p className="cx-narrative">{r.narrative}</p>
            <p className="cx-faint">Written by a local model from the facts below only. Check it against them; it is not a clinical record.</p>
          </>
        ) : (
          <p className="cx-help">No AI narrative ({r.narrative_source.replace("deterministic ", "").replace(/[()]/g, "")}). The fact sheet below is complete without it.</p>
        )}
      </section>
      <div className="cx-kpis">
        {[["Incidents", h.incidents, h.open_incidents + " open"], ["Casualties", h.casualties, Object.entries(h.by_band).map(([k, v]) => v + " " + k.toLowerCase()).join(" · ") || "none"], ["Handoffs", h.handoffs, h.handoffs_received + " received"], ["Nodes reporting", h.nodes_reporting + " / 2", "at report time"]].map(([k, v, n]) => (
          <div key={k}>
            <small>{k}</small>
            <b className="tnum">{v}</b>
            <em>{n}</em>
          </div>
        ))}
      </div>
      <section>
        <h4 className="cx-h4">Incidents</h4>
        {f.incidents.length ? f.incidents.map((i) => <Row key={i.id} label={i.id + " · " + words(i.category)}>{words(i.status)} · opened {stamp(i.opened_at)}</Row>) : <p className="cx-faint">None</p>}
      </section>
      <section>
        <h4 className="cx-h4">Casualties and triage · decision support</h4>
        {f.casualties.length ? f.casualties.map((c) => <Row key={c.id} label={c.label}>{c.triage.band} · {c.reasons.slice(0, 2).join(" · ") || "no measured findings"}</Row>) : <p className="cx-faint">None</p>}
      </section>
      <section>
        <h4 className="cx-h4">Connectivity and integrity</h4>
        {f.connectivity.map((n) => (
          <Row key={n.node} label={n.node}>{n.status} · PDR {n.pdr ?? "—"} · RTT {n.rtt_ms ?? "—"} ms</Row>
        ))}
        <Row label="Ledger">{f.integrity.ledger_records} records · {f.integrity.replays} replays · {f.integrity.bad_signatures} bad signatures</Row>
      </section>
    </div>
  );
}

export default function Reports({ st, ov, act, busy }) {
  const list = usePoll("reports", 8000, ov.ledger.count).data;
  const [kind, setKind] = useState("shift");
  const [incident, setIncident] = useState("");
  const [ai, setAi] = useState(true);
  const [open, setOpen] = useState(null);
  const pick = open || list?.[0]?.id;
  return (
    <div className="cx-grid wide" style={{ gridTemplateColumns: "minmax(0,1.6fr) minmax(0,1fr)" }}>
      <Card title="Report" icon={ScrollText}>
        {pick ? <ReportView id={pick} /> : <Empty icon={ScrollText} title="No reports yet">Generate a shift or incident report from the panel on the right.</Empty>}
      </Card>
      <div className="cx-stack">
        <Card title="Generate" icon={Sparkles}>
          <Seg label="Report type" value={kind} onChange={setKind} options={[["shift", "Shift handover"], ["incident", "Incident"]]} />
          {kind === "incident" && (
            <select style={{ width: "100%", marginTop: 10 }} value={incident} onChange={(e) => setIncident(e.target.value)} aria-label="Incident">
              <option value="">Choose an incident</option>
              {st.incidents.map((i) => (
                <option key={i.id} value={i.id}>{i.id} · {words(i.category)} · {i.status}</option>
              ))}
            </select>
          )}
          <label className="cx-check" style={{ marginTop: 10 }}>
            <input type="checkbox" checked={ai} onChange={(e) => setAi(e.target.checked)} /> Add a local-AI narrative (Ollama, if running)
          </label>
          <button
            className="btn-primary"
            style={{ marginTop: 12, width: "100%", justifyContent: "center" }}
            disabled={busy || (kind === "incident" && !incident)}
            onClick={async () => {
              const r = await act("reports", { kind, incident_id: kind === "incident" ? incident : null, ai }, "Report generated");
              if (r?.id) setOpen(r.id);
            }}
          >
            <Sparkles />
            Generate report
          </button>
          <p className="cx-faint" style={{ marginTop: 10 }}>
            Facts come from this gateway only{demo ? " (simulation database)" : ""}. AI text is optional, labelled and never required. Every report is hash-chained.
          </p>
        </Card>
        <Card title="Recent reports" icon={ListChecks} flush>
          {list?.length ? (
            <div className="cx-reslist" style={{ maxHeight: 420 }}>
              {list.map((r) => (
                <button key={r.id} className={"cx-res" + (r.id === pick ? " sel" : "")} onClick={() => setOpen(r.id)}>
                  <span className="ico" style={{ "--c": r.narrative_source.startsWith("ollama") ? "#38bdf8" : "#2dd4bf" }}><FileText /></span>
                  <span className="txt">
                    <b>{words(r.kind)} report{r.subject ? " · " + r.subject : ""}</b>
                    <small>{stamp(r.created_at)} · {r.narrative_source.startsWith("ollama") ? "AI narrative" : "deterministic"}</small>
                  </span>
                  <span className="av mono cx-faint">{r.id}</span>
                </button>
              ))}
            </div>
          ) : (
            <p className="cx-help" style={{ padding: "0 16px 16px" }}>None yet.</p>
          )}
        </Card>
      </div>
    </div>
  );
}
