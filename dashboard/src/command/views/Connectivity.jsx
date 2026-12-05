import { Activity, Cpu, Gauge, GitCompare, Network, Radio, ShieldQuestion, Timer, Waves, Wifi, WifiOff, Zap } from "lucide-react";
import { Badge, Card, Empty, Loading, Row, Stat } from "../ui";
import { ago, num, stamp, words } from "../format";
import { demo } from "../api";
import { usePoll } from "./usePoll";
import { DataStates, NODE_TEXT, NODE_TONE } from "./DataStates";

const NAME = { node_breathe_1: "ESP32 Node A", node_breathe_2: "ESP32 Node B" };
const METRICS = [
  ["rssi_dbm", "RSSI", Wifi, (v) => num(v, 1), "dBm"],
  ["pdr", "Delivery ratio", GitCompare, (v) => num(v * 100, 1), "%"],
  ["rtt_ms", "Round trip", Timer, (v) => num(v, 1), "ms"],
  ["jitter_ms", "Jitter", Waves, (v) => num(v, 1), "ms"],
  ["max_loss_burst", "Max loss burst", Activity, (v) => num(v), "packets"],
  ["availability", "Availability", Gauge, (v) => num(v * 100, 1), "%"],
];
const METHOD = {
  reported: "reported by node",
  counters: "node counters",
  period: "declared period",
  mean_abs_diff: "mean |ΔRTT|",
  freshness: "20 s freshness",
};
const PRED_TONE = { HEALTHY: "ok", DEGRADING: "warn", CRITICAL: "bad", MODEL_UNAVAILABLE: "muted", INSUFFICIENT_DATA: "muted", NO_RESPONSE: "bad", UNLABELLED: "info" };

function NodeLink({ w, definitions }) {
  const last = w.prediction?.last;
  return (
    <Card
      title={NAME[w.node] || w.node}
      icon={Radio}
      sub={w.fw ? "fw " + w.fw + (w.schema ? " · schema " + w.schema : "") : "firmware not reported"}
      action={<Badge tone={NODE_TONE[w.status]}>{NODE_TEXT[w.status]}</Badge>}
    >
      <div className="cx-metrics">
        {METRICS.map(([k, label, I, f, unit]) => {
          const v = w.metrics[k];
          return (
            <div key={k} className={v == null ? "missing" : ""} title={definitions[k]}>
              <small>
                <I /> {label}
              </small>
              <b className="tnum">
                {v == null ? "—" : f(v)}
                {v != null && <span>{unit}</span>}
              </b>
              <em>{v == null ? "not available" : METHOD[w.methods[k]] || w.methods[k]}</em>
            </div>
          );
        })}
      </div>
      <div className="cx-rows" style={{ marginTop: 10 }}>
        <Row label="Window">{num(w.window_s)} s · {w.sample_count} packets</Row>
        <Row label="Last packet">{w.last_seen ? ago(w.last_seen * 1000) : "never"}</Row>
        <Row label="NXP result">{last ? <Badge tone={PRED_TONE[last.state] || "muted"}>{words(last.state)}</Badge> : <span className="cx-faint">No request yet</span>}</Row>
        <Row label="Last valid prediction">{w.prediction?.last_valid ? words(w.prediction.last_valid.state) + " · " + stamp(w.prediction.last_valid.received_at) : "None"}</Row>
      </div>
      {last && (
        <details className="cx-wire">
          <summary>Serial exchange #{last.request_id}</summary>
          <code>→ {last.request_line}</code>
          <code>← {last.response_line || "(no reply · " + (last.error || "pending") + ")"}</code>
        </details>
      )}
    </Card>
  );
}

export default function Connectivity({ ov, lost }) {
  const { data, failed } = usePoll("connectivity", 5000, ov.ledger.count);
  if (!data) return failed ? <Empty icon={WifiOff} title="Connectivity unavailable">The gateway did not return link data.</Empty> : <Loading lines={6} />;
  const n = data.nxp;
  const hb = n.heartbeat;
  const model = n.model;
  const reporting = data.nodes.filter((w) => w.status === "REPORTING").length;
  return (
    <>
      <DataStates />
      <div className="cx-grid k4">
        <Stat icon={Radio} tone="teal" label="Nodes reporting" value={reporting} unit="/ 2" note={demo ? "Simulated links" : "Signed packets within 20 s"} />
        <Stat
          icon={Cpu}
          tone={hb.status === "reporting" || hb.status === "simulated" ? "teal" : "amber"}
          label="NXP heartbeat"
          value={hb.status === "simulated" ? "Simulated" : words(hb.status)}
          note={hb.sequence != null ? "#" + hb.sequence + " · " + stamp(hb.last_seen_at) : demo ? "Drill stand-in" : "Start the NXP host on the gateway"}
        />
        <Stat icon={ShieldQuestion} tone="violet" label="Connectivity model" value="Unavailable" note="No approved model for the six metrics" />
        <Stat icon={Network} tone="blue" label="Failover" value={data.failover.wan === "drill_offline" ? "WAN drill" : "Local"} note={data.failover.wan === "drill_offline" ? "Internet loss simulated" : "Internet not measured"} />
      </div>
      <div className="cx-grid k2">
        {data.nodes.map((w) => (
          <NodeLink key={w.node} w={w} definitions={data.definitions} />
        ))}
      </div>
      <div className="cx-grid wide">
        <Card title="NXP connectivity processor" icon={Cpu} action={<Badge tone={demo ? "demo" : n.host === "requests_seen" ? "ok" : "muted"}>{demo ? "Simulated" : n.host === "requests_seen" ? "Host running" : "Host not running"}</Badge>}>
          <p className="cx-help">
            The FRDM-MCXN236 receives each node's six metrics as <code>TRIARCH-LINK/1</code> and answers <code>TRIARCH-PRED/1</code> with the request ID echoed. It measures no radio itself. Until a model trained on these metrics is approved, it answers <b>model unavailable</b>, or <b>insufficient data</b> when an input is missing.
          </p>
          <div className="cx-rows" style={{ marginTop: 10 }}>
            <Row label="Model state"><Badge tone="muted">{words(model.state)}</Badge></Row>
            <Row label="Last request sent">{n.last_request_at ? stamp(n.last_request_at) : demo ? "Each drill tick" : "—"}</Row>
            <Row label="Heartbeat timeout">{hb.stale_after_s ? hb.stale_after_s + " s" : "—"}</Row>
            <Row label="Serial owner">python -m backend.triarch_hub.nxp_host &lt;vcom&gt;</Row>
          </div>
          {lost && <p className="cx-faint">Gateway disconnected · last snapshot.</p>}
        </Card>
        <Card title="Model provenance" icon={ShieldQuestion}>
          <p className="cx-help">{model.reason}</p>
          <div className="cx-rows" style={{ marginTop: 8 }}>
            {model.reference_models.map((r) => (
              <Row key={r.name} label={r.name + " · " + r.inputs + " inputs"}>
                <span className="cx-faint" title={r.blocker}>{r.verified ? "verified, not compatible" : "not compatible"}</span>
              </Row>
            ))}
          </div>
          <p className="cx-faint" style={{ marginTop: 8 }}>Details: {model.doc}</p>
        </Card>
      </div>
      <Card title="Metric definitions" icon={Zap}>
        <div className="cx-rows">
          {METRICS.map(([k, label]) => (
            <Row key={k} label={label}><span className="cx-muted" style={{ fontWeight: 400 }}>{data.definitions[k]}</span></Row>
          ))}
        </div>
        <p className="cx-faint" style={{ marginTop: 8 }}>{data.failover.note}</p>
      </Card>
    </>
  );
}
