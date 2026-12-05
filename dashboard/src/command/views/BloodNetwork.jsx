import { useState } from "react";
import { AlertTriangle, Building2, Droplet, PackageCheck, Snowflake, Truck } from "lucide-react";
import { Badge, Card, Empty, Loading, Row, Stat } from "../ui";
import { km, words } from "../format";
import { demo } from "../api";
import { usePoll } from "./usePoll";

const GROUPS = ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"];
const STATUS_TONE = { SUBMITTED: "warn", ACCEPTED_RESERVED: "info", DISPATCHED: "info", IN_TRANSIT: "info", DELIVERED: "ok", RECEIVED: "ok", COMPLETED: "ok" };

export default function BloodNetwork({ ov, res, act, busy }) {
  const { data } = usePoll("blood/network", 6000, ov.ledger.count);
  const [group, setGroup] = useState(res?.incident?.blood_group || "O-");
  if (!data) return <Loading lines={6} />;
  const compat = res?.rbc_compatible?.[group] || [group];
  const k = data.kpis || {};
  const live = data.source === "none";
  return (
    <>
      {live && (
        <div className="cx-banner warn">
          <AlertTriangle />
          <span className="grow">{data.note} The directory below lists unverified contacts only.</span>
        </div>
      )}
      <div className="cx-grid k4">
        <Stat icon={Droplet} tone="pink" label="Units available" value={live ? "—" : k.available} unit={live ? "" : "/ " + k.units_listed} note={live ? "No inventory feed" : "Released, screened units (simulation)"} />
        <Stat icon={Droplet} tone="red" label="O− available" value={live ? "—" : k.o_negative_available} note="Universal red-cell donor" />
        <Stat icon={Snowflake} tone="amber" label="Expiring ≤ 7 days" value={live ? "—" : k.expiring_within_7_days} note={live ? "" : (k.storage_excursions || 0) + " storage excursions flagged"} />
        <Stat icon={Truck} tone="blue" label="Transfers in transit" value={live ? "—" : k.transfers_in_transit} note={live ? "" : (k.quarantined_or_held || 0) + " units held"} />
      </div>
      <Card
        title="Compatibility matrix"
        icon={Droplet}
        sub="red-cell donor compatibility by facility"
        action={
          <div className="cx-groups" style={{ width: 340 }} role="group" aria-label="Recipient blood group">
            {GROUPS.map((g) => (
              <button key={g} aria-pressed={g === group} onClick={() => setGroup(g)}>{g}</button>
            ))}
          </div>
        }
        flush
      >
        <div className="cx-scroll">
          <table className="cx-table">
            <thead>
              <tr>
                <th>Blood bank</th>
                <th className="r">Distance</th>
                {GROUPS.map((g) => (
                  <th key={g} className={"r" + (g === group ? " hl" : compat.includes(g) ? " cp" : "")}>{g}</th>
                ))}
                <th className="r">Compatible for {group}</th>
              </tr>
            </thead>
            <tbody>
              {data.facilities.map((f) => {
                const inv = f.inventory_by_group;
                const total = inv ? compat.reduce((s, g) => s + (inv[g] || 0), 0) : null;
                return (
                  <tr key={f.id}>
                    <td>
                      <b style={{ fontWeight: 500 }}>{f.name}</b>
                      <div className="cx-faint">{f.phone || "—"}</div>
                    </td>
                    <td className="r tnum">{km(f.distance_km)}</td>
                    {GROUPS.map((g) => (
                      <td key={g} className={"r tnum" + (g === group ? " hl" : compat.includes(g) ? " cp" : "")}>{inv ? inv[g] || <span className="cx-faint">0</span> : "—"}</td>
                    ))}
                    <td className="r">{total == null ? <Badge tone="muted">Not reported</Badge> : total ? <Badge tone="ok">{total} units</Badge> : <Badge tone="bad">None</Badge>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      <div className="cx-grid wide">
        <Card title="Unit tracking · first-expired, first-out" icon={Snowflake} flush>
          {data.units.length ? (
            <div className="cx-scroll" style={{ maxHeight: 420 }}>
              <table className="cx-table">
                <thead>
                  <tr>
                    <th>Unit</th>
                    <th>Group</th>
                    <th>Component</th>
                    <th>Bank</th>
                    <th className="r">Expires</th>
                    <th className="r">Storage</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.units.map((u) => (
                    <tr key={u.unit_id}>
                      <td className="mono">{u.unit_id}</td>
                      <td><b>{u.blood_group_display}</b></td>
                      <td>{u.component_type}</td>
                      <td className="cx-muted">{u.bank_name}</td>
                      <td className="r tnum">{u.days_until_expiry <= 7 ? <Badge tone="warn">{u.days_until_expiry} d</Badge> : u.days_until_expiry + " d"}</td>
                      <td className="r tnum">{u.storage_excursion_detected ? <Badge tone="bad">{u.storage_temp_current} °C</Badge> : u.storage_temp_current + " °C"}</td>
                      <td><Badge tone={u.status === "AVAILABLE_RELEASED" ? "ok" : "muted"}>{words(u.status)}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty icon={Snowflake} title="No unit data">A connected blood bank feed would list units here.</Empty>
          )}
        </Card>
        <Card title="Requests and transfers" icon={PackageCheck} action={<Badge tone={demo ? "demo" : "muted"}>{demo ? "Simulation" : "Not connected"}</Badge>}>
          {data.requests.length ? (
            <div className="cx-rows">
              {data.requests.slice(0, 6).map((r) => (
                <div key={r.request_id} className="cx-req">
                  <div className="grow">
                    <b>{r.request_id}</b> · {r.patient_blood_group} {r.component_type} × {r.units_requested}
                    <div className="cx-faint">{r.target_blood_bank_name}</div>
                  </div>
                  <Badge tone={STATUS_TONE[r.status] || "muted"}>{words(r.status)}</Badge>
                  {r.status === "SUBMITTED" && (
                    <button className="btn-sm" disabled={busy} onClick={() => act("blood/action", { action: "ACCEPT_REQUEST", request_id: r.request_id }, r.request_id + " accepted and units reserved")}>Accept</button>
                  )}
                  {r.status === "ACCEPTED_RESERVED" && (
                    <button className="btn-sm" disabled={busy} onClick={() => act("blood/action", { action: "DISPATCH_TRANSFER", request_id: r.request_id }, r.request_id + " dispatched")}>Dispatch</button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="cx-help">{demo ? "No requests. Raise one from a blood bank on the City Command map." : "No blood bank network is connected."}</p>
          )}
          {data.transfers.length > 0 && (
            <>
              <h4 className="cx-h4">Transfers</h4>
              <div className="cx-rows">
                {data.transfers.slice(0, 4).map((t) => (
                  <div key={t.transfer_id} className="cx-req">
                    <div className="grow">
                      <b>{t.transfer_id}</b> · {t.component_type} · {t.source_name.split("(")[0]} → {t.destination_name}
                      <div className="cx-faint">Courier {t.courier_callsign} · {t.current_transit_temp_c} °C</div>
                    </div>
                    <Badge tone={/RECEIV|DELIVER/.test(t.transfer_status) ? "ok" : "info"}>{words(t.transfer_status)}</Badge>
                    {/TRANSIT/.test(t.transfer_status) && (
                      <button className="btn-sm" disabled={busy} onClick={() => act("blood/action", { action: "CONFIRM_RECEIPT", transfer_id: t.transfer_id }, "Receipt confirmed for " + t.transfer_id)}>Confirm receipt</button>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
          <p className="cx-faint" style={{ marginTop: 10 }}>Every action is hash-chained in the ledger. No real blood bank is contacted.</p>
        </Card>
      </div>
      <Card title="Facilities" icon={Building2}>
        <div className="cx-rows">
          {data.facilities.map((f) => (
            <Row key={f.id} label={f.name}>{km(f.distance_km)} · ~{f.eta_min_est} min{f.transport_available ? " · transport listed" : ""}</Row>
          ))}
        </div>
      </Card>
    </>
  );
}
