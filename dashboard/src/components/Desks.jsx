import { useState } from "react";
import {
  X,
  Sparkles,
  Send,
  Leaf,
  Zap,
  Wallet,
  ShieldCheck,
} from "lucide-react";
import { resources } from "./CityMap";
import { fmt, words, Panel, Metric, Row, Pill, when } from "./ui";

export function Response(props) {
  const { d, act, Badge } = props,
    inc = d.room.incident,
    { banks, hospitals, shops } = resources(d),
    [section, set] = useState("Hospitals");
  const hours = inc?.capsule.time_to_help,
    assigned = inc && d.dispatch.active_emergency.assigned_ambulance_id;
  return (
    <div className="two">
      <Panel
        title="Priority queue"
        action={<Pill tone="amber">Local only</Pill>}
      >
        {!d.queue.length && (
          <p>
            No active cases. Raise an SOS or run a smoke drill to test the
            response flow.
          </p>
        )}
        {d.queue.map((p) => (
          <Row
            key={p.id}
            label={
              <>
                <Pill tone={p.color === "RED" ? "red" : "amber"}>
                  {p.color}
                </Pill>
                {p.name}
              </>
            }
            value={p.priority}
          />
        ))}
        <p>
          Priority uses severity, time sensitivity and estimated time to help. A
          room SOS carries a red flag. No patient vitals are inferred.
        </p>
        {inc && (
          <>
            <Row label="Position source" value={words(inc.fix)} />
            <Row
              label="Badge group · unconfirmed"
              value={inc.blood_group || "Unknown"}
            />
            <Row
              label="Reported allergies"
              value={inc.allergies || "Unknown"}
            />
            <label>
              Time to help
              <select
                value={hours}
                onChange={(e) =>
                  act("response/delay", { hours: +e.target.value })
                }
              >
                <option value="0.5">30 minutes</option>
                <option value="2">2 hours</option>
                <option value="24">24 hours</option>
              </select>
            </label>
            <h3>
              {hours <= 0.5
                ? "Acute response"
                : hours >= 24
                  ? "Prolonged delay"
                  : "Coordinated transfer"}
            </h3>
            <p>
              Follow the site emergency plan. Contact emergency services from
              safety and confirm who needs help.{" "}
              {hours <= 0.5
                ? "Prepare a location and handover summary."
                : hours >= 24
                  ? "Arrange ongoing professional support and reassess transport options."
                  : "Confirm the receiving facility and transport arrangements."}
            </p>
            <Pill>Deterministic local rules</Pill>
          </>
        )}
      </Panel>
      <Panel title="Simulated dispatch">
        {!inc ? (
          <p>Units appear here when a room SOS opens.</p>
        ) : assigned ? (
          <Row label="Assigned unit" value={assigned} />
        ) : (
          d.dispatch.active_offers.map((o) => (
            <Row
              key={o.offer_id}
              label={o.callsign + " · " + o.eta_mins + " min"}
              value={
                <button
                  onClick={() =>
                    act("response/assign", { ambulance_id: o.ambulance_id })
                  }
                >
                  Assign
                </button>
              }
            />
          ))
        )}
        <p>
          Travel times are estimates. Assigning a demo unit makes no external
          call.
        </p>
        <h3>Badge and acknowledgement</h3>
        <Badge {...props} />
      </Panel>
      <section className="wide">
        <Panel
          title="Medical resources"
          action={<Pill tone="amber">Sample inventory</Pill>}
        >
          <div className="actions">
            {["Hospitals", "Blood banks", "Pharmacies"].map((t) => (
              <button
                key={t}
                className={section === t ? "selected" : ""}
                onClick={() => set(t)}
              >
                {t}
              </button>
            ))}
          </div>
          {section === "Hospitals" && (
            <>
              {hospitals.map((h) => (
                <Row
                  key={h.name}
                  label={h.name}
                  value={h.icu_available + " ICU beds · " + h.eta_mins + " min"}
                />
              ))}
              <h3>{d.capacity.facility_name}</h3>
              {d.capacity.bed_units.map((b) => (
                <Row
                  key={b.unit_id}
                  label={b.unit_name}
                  value={b.total_beds - b.occupied_beds + " beds free"}
                />
              ))}
            </>
          )}
          {section === "Blood banks" && (
            <>
              <p>
                {inc?.blood_group
                  ? "Showing released sample units with badge group " +
                    inc.blood_group +
                    ". A clinical team must independently confirm blood type and compatibility."
                  : "Showing all listed units. Tap a resident badge during an incident to filter by group."}
              </p>
              {banks.map((b) => (
                <Row key={b.name} label={b.name} value={b.units + " units"} />
              ))}
            </>
          )}
          {section === "Pharmacies" &&
            shops.map((p) => (
              <Row key={p.name} label={p.short_name} value={p.stock} />
            ))}
        </Panel>
      </section>
    </div>
  );
}
export function Carbon({ d, act }) {
  const c = d.carbon,
    w = d.wallet,
    run = d.runs.find((r) => !r.stop),
    [receipt, set] = useState(null);
  async function submit(e) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    const r = await act("carbon/sale", { ...body, credits: +body.credits });
    if (r) set(r);
  }
  return (
    <>
      <div className="metrics">
        <Metric
          icon={Zap}
          label="Baseline load"
          value={fmt(c.baseline_power_w, 1)}
          suffix=" W"
          note={c.baseline_source}
        />
        <Metric
          icon={Zap}
          label="Current load"
          value={fmt(c.power_w, 1)}
          suffix=" W"
          note={
            fmt(c.power_w == null ? null : c.power_w / 1000, 4) +
            " kWh per hour"
          }
        />
        <Metric
          icon={Leaf}
          label="Energy saved"
          value={fmt(c.kwh_saved, 5)}
          suffix=" kWh"
          note={fmt(c.kwh_used, 5) + " kWh used"}
        />
        <Metric
          icon={Leaf}
          label="Avoided emissions"
          value={fmt(c.co2_avoided_kg, 6)}
          suffix=" kg"
          note="Estimated CO₂e"
        />
      </div>
      <div className="two">
        <Panel title="Demo credit wallet" action={<Wallet />}>
          <strong className="big">{fmt(w.available, 6)}</strong>
          <p>Building balance · ₹{fmt(w.inr_value)} illustrative value</p>
          <div className="split" />
          <Row label="Building · 70% earned" value={fmt(w.user_70_pct, 6)} />
          <Row
            label="Resilience fund · 30%"
            value={fmt(w.resilience_30_pct, 6)}
          />
          <p>
            {w.credits_per_kg} demo credits per kg avoided at ₹{w.price} each.
            These are internal points with no cash value or CCTS certification.
          </p>
        </Panel>
        <Panel title="Sale & retirement simulator">
          <form onSubmit={submit}>
            <label>
              Action
              <select name="action">
                <option value="SELL">Record demo sale</option>
                <option value="RETIRE">Retire demo credits</option>
              </select>
            </label>
            <label>
              Buyer or retirement purpose
              <input
                required
                name="buyer"
                maxLength="100"
                placeholder="Institution or project"
              />
            </label>
            <label>
              Credits
              <input
                required
                name="credits"
                type="number"
                step="any"
                min="0.000000001"
                max={w.available}
                placeholder="0.001"
              />
            </label>
            <button
              className="primary"
              disabled={!w.available || !d.ledger.valid}
            >
              Record transaction
            </button>
          </form>
          {receipt && (
            <p role="status">
              {receipt.status} · ₹{fmt(receipt.inr_value)}
              <code>{receipt.record_hash}</code>
            </p>
          )}
        </Panel>
        <Panel title="Compare energy runs">
          <div className="actions">
            {run ? (
              <button onClick={() => act("runs/stop", {})}>
                Stop {run.mode} run
              </button>
            ) : (
              ["baseline", "optimized"].map((mode) => (
                <button key={mode} onClick={() => act("runs/start", { mode })}>
                  Start {mode}
                </button>
              ))
            )}
          </div>
          {d.runs.map((r) => (
            <Row
              key={r.id}
              label={
                words(r.mode) + " · " + (r.stop ? "complete" : "recording")
              }
              value={fmt(r.mean_w, 2) + " W"}
            />
          ))}
          <p>
            The last completed baseline replaces the configured load. Baseline
            samples earn no credits. Savings use the project assumption of{" "}
            {c.factor} kg CO₂e/kWh ({c.factor_id}).
          </p>
        </Panel>
        <Panel title="Transaction receipts">
          {!w.transactions.length && (
            <p>
              Sales and retirements appear here with their SHA-256 receipts.
            </p>
          )}
          {w.transactions.map((t) => (
            <details key={t.id}>
              <summary>
                {t.status} · {t.counterparty} · {fmt(t.credits_amount, 6)}
              </summary>
              <code>{t.record_hash}</code>
            </details>
          ))}
        </Panel>
      </div>
    </>
  );
}
export function Trust({ d, act, demo }) {
  const l = d.ledger,
    [records, set] = useState([]),
    [result, msg] = useState("");
  async function verify() {
    const r = await fetch("/api/ledger/verify?demo=" + Number(demo)).then((x) =>
      x.json(),
    );
    msg(
      r.valid
        ? "All " + r.count + " records verified."
        : "Mismatch at record " + r.tampered_record_id,
    );
    set(
      await fetch("/api/ledger/records?demo=" + Number(demo)).then((x) =>
        x.json(),
      ),
    );
  }
  return (
    <div className="two">
      <Panel
        title="Ledger integrity"
        action={
          <Pill tone={l.valid ? "green" : "red"}>
            {l.valid ? "Intact" : "Mismatch · " + l.tampered_record_id}
          </Pill>
        }
      >
        <Row label="Chained records" value={l.count} />
        <Row label="Verified signatures" value={l.verified} />
        <Row label="Rejected signatures" value={l.rejected} />
        <p>SHA-256 chain head</p>
        <code>{l.head}</code>
        <div className="actions">
          <button
            onClick={() =>
              verify().catch(() => msg("Verification unavailable"))
            }
          >
            <ShieldCheck />
            Verify full chain
          </button>
          <button
            disabled={!l.count}
            onClick={async () => {
              msg("");
              set([]);
              await act("ledger/tamper_demo", {});
            }}
          >
            {l.simulation ? "End tamper demo" : "Simulate 1-bit change"}
          </button>
        </div>
        <p role="status">{result}</p>
        <p>
          The tamper demo flips a bit in a verification copy. Stored records
          remain intact.
        </p>
        {records.slice(0, 5).map((r) => (
          <details key={r.id}>
            <summary>
              #{r.id} · {r.kind}
            </summary>
            Previous<code>{r.prev_hash}</code>Record<code>{r.record_hash}</code>
          </details>
        ))}
      </Panel>
      <Panel title="Mesh & synchronisation">
        {d.devices.map((n) => (
          <Row
            key={n.node}
            label={n.node}
            value={n.status + " · seq " + (n.last_seq ?? "—")}
          />
        ))}
        {demo && (
          <button
            onClick={() =>
              act(
                "demo/reconnect",
                {},
                "Replayed eight signed samples and rejected one duplicate. See the sync timeline.",
              )
            }
          >
            Replay buffered samples
          </button>
        )}{" "}
        <button
          onClick={() => act("resilience/toggle", { offline: !d.room.offline })}
        >
          {d.room.offline ? "End WAN loss drill" : "Simulate WAN loss"}
        </button>
        <p>
          WAN loss forces the local rule fallback. The map and database always
          run locally. This switch does not change your network settings.
        </p>
        {d.events.map((e) => (
          <Row
            key={e.id}
            label={
              words(e.kind) +
              (e.detail
                ? " · " +
                  JSON.parse(e.detail).accepted +
                  " accepted, " +
                  JSON.parse(e.detail).rejected +
                  " rejected"
                : "")
            }
            value={when(e.ts)}
          />
        ))}
      </Panel>
    </div>
  );
}
export function Copilot({ act, close, busy, demo }) {
  const [answer, set] = useState(null),
    [q, ask] = useState("What is the room status?"),
    [domain, select] = useState("ALL");
  return (
    <div className="scrim" onClick={close}>
      <section
        role="dialog"
        aria-label="TRIARCH Copilot"
        className="drawer"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="panelHead">
          <h2>
            <Sparkles /> TRIARCH Copilot
          </h2>
          <button aria-label="Close Copilot" onClick={close}>
            <X />
          </button>
        </div>
        <p>
          {demo ? "Simulation" : "Device mode"} · Ask for a current room,
          response or carbon summary.
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            set(await act("copilot/ask", { question: q, domain }));
          }}
        >
          <select
            aria-label="Domain"
            value={domain}
            onChange={(e) => select(e.target.value)}
          >
            {["ALL", "AIR", "EMERGENCY", "CARBON"].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
          <textarea
            aria-label="Question"
            required
            maxLength="500"
            value={q}
            onChange={(e) => ask(e.target.value)}
          />
          <button className="primary" disabled={busy}>
            <Send />
            {busy ? "Checking…" : "Ask Copilot"}
          </button>
        </form>
        {answer && (
          <>
            <p className="answer">{answer.answer}</p>
            <Pill>{answer.evaluation_source}</Pill>
          </>
        )}
      </section>
    </div>
  );
}
