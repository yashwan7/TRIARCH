import { ArrowRight, Info, ListOrdered, Stethoscope } from "lucide-react";
import { Badge, Card, Empty, Loading } from "../ui";
import { num } from "../format";
import { useCare } from "./Patients";
import { BAND, BandBadge, GoldenBar, useClock } from "./careUi";

export default function Triage({ ov, go }) {
  const { data } = useCare(ov);
  const now = useClock(data?.now ?? 0);
  if (!data) return <Loading lines={6} />;
  const items = data.items.filter((c) => c.status !== "handed_off");
  const bands = ["RED", "UNASSESSED", "YELLOW", "GREEN"];
  return (
    <>
      <div className="cx-bandstrip">
        {bands.map((b) => (
          <div key={b} style={{ "--c": BAND[b].color }}>
            <b className="tnum">{items.filter((c) => c.triage.band === b).length}</b>
            <span>{BAND[b].text}</span>
          </div>
        ))}
        <div className="note">
          <Info />
          <span>
            {data.rule}. Hours to care use the nearest emergency-capable hospital
            {data.nearest_emergency ? " (" + data.nearest_emergency.name.split(",")[0] + ", ~" + data.nearest_emergency.eta_min_est + " min straight-line)" : ""}.
          </span>
        </div>
      </div>
      <Card title="Harm-ranked queue" icon={ListOrdered} sub="highest harm first · decision support, not diagnosis" flush>
        {items.length ? (
          <ol className="cx-queue">
            {items.map((c, i) => (
              <li key={c.id || c.incident_id} style={{ "--c": BAND[c.triage.band].color }}>
                <span className="rank tnum">{i + 1}</span>
                <div className="main">
                  <div className="cx-split">
                    <b>{c.label}</b>
                    <BandBadge band={c.triage.band} />
                    {c.source === "drill" && <Badge tone="demo">Drill</Badge>}
                    {c.virtual && <Badge tone="bad">Open SOS</Badge>}
                  </div>
                  <div className="reasons">
                    {c.triage.reasons.length ? (
                      c.triage.reasons.map((r) => (
                        <span key={r.text} className="cx-tag">{r.text} <em>+{r.points}</em></span>
                      ))
                    ) : (
                      <span className="cx-faint">{c.triage.band === "UNASSESSED" ? "No measured values yet. Assess and record vitals." : "Measured values within the rule's ranges."}</span>
                    )}
                  </div>
                </div>
                <div className="score">
                  <small>Priority</small>
                  <b className="tnum">{c.triage.priority == null ? "—" : num(c.triage.priority, 1)}</b>
                  <small>severity {c.triage.severity == null ? "—" : num(c.triage.severity, 1)}</small>
                </div>
                <div className="gh">
                  <small>Golden hour</small>
                  <GoldenBar remaining={c.onset_at + 3600 - now} />
                </div>
                <div className="acts">
                  <button className="btn-sm" onClick={() => go("patients")}>
                    <Stethoscope />
                    Assess
                  </button>
                  <button className="btn-sm" disabled={!c.id} onClick={() => go("golden")}>
                    Hand off
                    <ArrowRight />
                  </button>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <Empty icon={ListOrdered} title="Queue is empty">Casualties appear here when registered or when an SOS opens.</Empty>
        )}
      </Card>
    </>
  );
}
