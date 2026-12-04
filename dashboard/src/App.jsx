import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  Activity,
  BellRing,
  Check,
  ChevronRight,
  Clock3,
  ClipboardList,
  Download,
  Droplets,
  Flame,
  FlaskConical,
  Gauge,
  History,
  Hospital,
  LayoutDashboard,
  Monitor,
  Radio,
  Settings2,
  ShieldCheck,
  Siren,
  Thermometer,
  Wind,
  X,
  Zap,
  Volume2,
  WifiOff,
} from "lucide-react";
import ward from "./room.svg";
import "./triarch.css";
import "./station.css";
const Engineering = lazy(() => import("./Engineering"));
const params = new URLSearchParams(location.search);
const demo = params.get("mode") === "demo",
  kiosk = location.pathname === "/kiosk";
const mode = demo ? "demo" : "live";
const tabs = [
  ["ward", "Ward overview", LayoutDashboard],
  ["response", "Response", BellRing],
  ["energy", "Energy", Zap],
];
const scenarios = [
  ["NORMAL", "Normal conditions"],
  ["STALE_AIR", "Poor air"],
  ["SMOKE", "Smoke alert"],
  ["FIRE", "Flame alert"],
  ["RECOVERY", "Recovery"],
];
const reasons = {
  smoke: "Air warning",
  fire: "Flame alert",
  panic: "SOS button",
  manual: "Manual SOS",
  unknown: "Room alert",
};
const labels = {
  WAITING: "Awaiting readings",
  PARTIAL: "Incomplete readings",
  STALE: "Readings expired",
  CALIBRATING: "Sensors warming up",
  OPTIMAL: "Within prototype thresholds",
  DEGRADED_AIR: "Review room air",
  CRITICAL_FIRE: "Flame warning",
  CRITICAL_GAS: "Air warning",
};
const statuses = {
  missing: "No readings",
  stale: "Stale",
  warming: "Warming up",
  reporting: "Reporting",
};
const A = "node_breathe_1",
  B = "node_breathe_2";
const fmt = (n, unit = "", digits = 2) =>
  n == null
    ? "—"
    : n.toLocaleString("en-IN", { maximumFractionDigits: digits }) + unit;
const stamp = (t) =>
  t == null
    ? "No sample"
    : new Date(typeof t === "number" ? t * 1000 : t).toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      });
const seconds = (t) => Date.parse(t) / 1000;
const duration = (n) =>
  n == null || !Number.isFinite(n)
    ? "—"
    : Math.max(0, Math.floor(n / 60)) +
      "m " +
      String(Math.max(0, Math.floor(n) % 60)).padStart(2, "0") +
      "s";
const bool = (v, on, off) => (v == null ? "—" : v ? on : off);
const url = (p) => "/api/" + p + "?demo=" + Number(demo);
async function api(path, body) {
  const res = await fetch(url(path), {
    method: body === undefined ? "GET" : "POST",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(path === "station" ? 4000 : 8000),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data)
    throw Error(
      typeof data?.detail === "string"
        ? data.detail
        : "Gateway request failed (" + res.status + ")",
    );
  return data;
}
function Modal({ title, close, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    const previous = document.activeElement;
    el.showModal();
    return () => {
      el.close();
      previous?.focus?.();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="inside">
        <div className="lineup">
          <h2>{title}</h2>
          <button aria-label="Close" className="square" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
function Tag({ tone = "", children }) {
  return <span className={"tag " + tone}>{children}</span>;
}
function Box({ title, icon: I, action, children, extra = "" }) {
  return (
    <section className={"box " + extra}>
      <div className="lineup">
        <h2>
          {I && <I />}
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}
function Value({ label, value, icon: I }) {
  return (
    <div className="reading">
      <span>
        {I && <I />}
        {label}
      </span>
      <strong>{value}</strong>
    </div>
  );
}
function Empty({ icon: I, title, children }) {
  return (
    <div className="empty">
      <I />
      <strong>{title}</strong>
      <p>{children}</p>
    </div>
  );
}
function Timer({ d, inc }) {
  const [now, set] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => set(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <strong className="timer">
      {duration(
        (d.acknowledged_at ?? now / 1000 + d.offset) - seconds(inc.opened_at),
      )}
    </strong>
  );
}
function Sensors({ d }) {
  const a = d.nodes[A].values,
    b = d.nodes[B].values;
  const groups = [
    [
      "Air and comfort",
      A,
      [
        ["MQ135 · raw response", fmt(a.mq135, " counts")],
        ["DHT11 · temperature", fmt(a.temp_c, " °C")],
        ["DHT11 · humidity", fmt(a.rh_pct, "%")],
        ["Flame input", bool(a.flame, "Triggered", "Inactive")],
        ["Daylight · LDR", fmt(a.ldr_pct, "%")],
        ["Shade position feedback", fmt(a.servo_actual, "°")],
      ],
    ],
    [
      "Activity and maintenance",
      B,
      [
        ["Sound · relative RMS", fmt(b.sound_rms, " counts")],
        ["PIR motion", bool(b.motion, "Detected", "No motion signal")],
        [
          "Infrared obstacle",
          bool(b.obstacle, "Detected", "No obstacle signal"),
        ],
        ["Ultrasonic distance", fmt(b.distance_cm, " cm")],
        ["Water probe", bool(b.water_detected, "Wet", "Dry")],
        ["Water · raw", fmt(b.water_raw, " counts")],
        ["Planter moisture", fmt(b.soil_pct, "%")],
        ["Soil · raw", fmt(b.soil_raw, " counts")],
      ],
    ],
    [
      "Support systems",
      B,
      [
        ["MQ7 · experimental raw input", fmt(b.mq7_raw, " counts")],
        ["Physical SOS input", bool(b.sos, "Pressed", "Released")],
        ["GPS fix", b.gps?.join(", ") ?? "—"],
        ["Fan feedback", bool(b.fan_actual, "Running", "Off")],
        ["Validated DC power", fmt(d.energy.power_w, " W", 4)],
      ],
    ],
  ];
  return (
    <>
      <p>
        {demo
          ? "These are isolated drill inputs."
          : "Only current device samples appear here."}{" "}
        A dash means unavailable. Raw readings cannot establish exposure,
        occupancy or patient condition.
      </p>
      {groups.map(([title, node, items]) => (
        <section className="group" key={title}>
          <h3>{title}</h3>
          <small>
            Node {node === A ? "A" : "B"} · {statuses[d.nodes[node].status]} ·{" "}
            {stamp(d.nodes[node].ts)}
          </small>
          {items.map(([label, value]) => (
            <Value key={label} {...{ label, value }} />
          ))}
        </section>
      ))}
      <p>
        RFID acknowledgements appear in the incident timeline. The MQ7 needs
        separate heater validation. No alcohol sensor is fitted.
      </p>
      {d.penalties && (
        <section className="group">
          <h3>Room index deductions</h3>
          <p>
            The relative index starts at 100. Prototype thresholds apply to
            available inputs. A flame warning caps the index at 10.
          </p>
          {Object.entries(d.penalties)
            .filter(([k, v]) => k !== "voc" || v > 0)
            .map(([k, v]) => (
              <Value key={k} label={k} value={fmt(v, " points")} />
            ))}
        </section>
      )}
    </>
  );
}
function IncidentList({ items, open }) {
  if (!items.length)
    return (
      <Empty icon={ClipboardList} title="No incidents recorded">
        Local alerts and staff actions will appear here.
      </Empty>
    );
  return items.map((x) => (
    <button key={x.id} className="record" onClick={() => open(x.id)}>
      <span>
        <b>{reasons[x.category]}</b>
        <small>{stamp(x.opened_at)}</small>
      </span>
      <Tag
        tone={
          x.status === "open"
            ? "alarm"
            : x.status === "acknowledged"
              ? "warn"
              : "ok"
        }
      >
        {x.status}
      </Tag>
      <ChevronRight />
    </button>
  ));
}
function Ward({ d, show, go, active, open, lost }) {
  const a = d.nodes[A].values,
    b = d.nodes[B].values,
    count = Object.values(d.nodes).filter(
      (n) => n.status === "reporting",
    ).length;
  const warning = d.hazard.startsWith("CRITICAL"),
    good = d.hazard === "OPTIMAL" && !active && !lost;
  const title = lost
    ? "Gateway disconnected"
    : active
      ? active.status === "open"
        ? "Response needed"
        : "Staff acknowledged"
      : (labels[d.hazard] ?? "Check room status");
  const detail = lost
    ? "Last snapshot only. Reconnecting to the local gateway."
    : active
      ? reasons[active.category] + " · Open Response for the incident timeline."
      : !count
        ? "Waiting for a signed sensor packet. Readings will appear as each node connects."
        : d.score == null
          ? "The room index needs fresh, complete readings from both nodes."
          : "Relative room index " +
            fmt(d.score, " / 100", 0) +
            ". " +
            (demo
              ? "Based on simulated readings."
              : "Based on recent environmental readings.");
  return (
    <>
      <div className="layout">
        <section className="hero">
          <div className="intro">
            <span className="overline">
              <Hospital /> {d.room}
            </span>
            <h2 aria-live="polite">{title}</h2>
            <p>{detail}</p>
            <button onClick={() => (active ? go("response") : show("system"))}>
              {active ? "Open response" : "View connections"}
              <ChevronRight />
            </button>
          </div>
          <img src={ward} alt="Illustration of a hospital room" />
          <div className="herofoot">
            <Tag
              tone={
                lost ? "warn" : active || warning ? "alarm" : good ? "ok" : ""
              }
            >
              {lost
                ? "Snapshot"
                : active
                  ? "Active SOS"
                  : demo
                    ? "Drill readings"
                    : count
                      ? "Device readings"
                      : "Awaiting data"}
            </Tag>
            <span>{count} of 2 nodes reporting</span>
          </div>
        </section>
        <Box
          title="Room conditions"
          icon={Activity}
          action={
            <button className="textBtn" onClick={() => show("sensors")}>
              All sensors
              <ChevronRight />
            </button>
          }
        >
          <Value
            icon={Thermometer}
            label="Temperature"
            value={fmt(a.temp_c, " °C")}
          />
          <Value icon={Droplets} label="Humidity" value={fmt(a.rh_pct, "%")} />
          <Value
            icon={Wind}
            label="Air sensor · MQ135"
            value={fmt(a.mq135, " counts")}
          />
          <Value
            icon={Flame}
            label="Flame input"
            value={bool(a.flame, "Triggered", "Inactive")}
          />
          <Value
            icon={Volume2}
            label="Sound level"
            value={fmt(b.sound_rms, " RMS")}
          />
        </Box>
      </div>
      {(b.water_detected || b.obstacle) && (
        <div className="callout">
          Maintenance check ·{" "}
          {[
            b.water_detected && "Water detected",
            b.obstacle && "Obstacle signal",
          ]
            .filter(Boolean)
            .join(" · ")}
        </div>
      )}
      <div className="layout">
        <Box
          title="Recent incidents"
          icon={History}
          action={
            <button className="textBtn" onClick={() => go("response")}>
              View history
              <ChevronRight />
            </button>
          }
        >
          <IncidentList items={d.incidents.slice(0, 3)} open={open} />
        </Box>
        <Box
          title="Fan energy"
          icon={Zap}
          action={
            <button className="textBtn" onClick={() => go("energy")}>
              Details
              <ChevronRight />
            </button>
          }
        >
          <div className="numbers">
            <div>
              <small>Current power</small>
              <strong>{fmt(d.energy.power_w, " W", 4)}</strong>
            </div>
            <div>
              <small>Recorded energy</small>
              <strong>{fmt(d.energy.wh, " Wh", 5)}</strong>
            </div>
          </div>
          <p>
            {d.energy.power_w == null
              ? "Waiting for a validated voltage and current pair."
              : demo
                ? "Simulated DC fan circuit."
                : "Measured DC fan circuit only."}
          </p>
        </Box>
      </div>
    </>
  );
}
function Report({ id, revision }) {
  const [r, set] = useState(null),
    [error, fail] = useState("");
  useEffect(() => {
    let current = true;
    api("response/incidents/" + id + "/report")
      .then((x) => {
        if (current) {
          set(x);
          fail("");
        }
      })
      .catch((e) => {
        if (current) fail(e.message);
      });
    return () => {
      current = false;
    };
  }, [id, revision]);
  if (error) return <p role="alert">{error}</p>;
  if (!r || r.incident.id !== id) return <p>Loading incident…</p>;
  const start = seconds(r.incident.opened_at),
    ack = r.timeline.find((e) => e.kind === "acknowledged");
  return (
    <>
      <p>
        {reasons[r.incident.category]} · {r.incident.status} ·{" "}
        {demo ? "Simulation" : "Device record"}
      </p>
      <small>{id}</small>
      <ol className="timeline">
        {r.timeline.map((e) => (
          <li key={e.kind}>
            <b>{e.label}</b>
            <small>{stamp(e.timestamp)}</small>
          </li>
        ))}
      </ol>
      <Value
        label="Time to acknowledge"
        value={ack ? duration(seconds(ack.timestamp) - start) : "—"}
      />
      <Value
        label="Time to resolve"
        value={
          r.incident.closed_at
            ? duration(seconds(r.incident.closed_at) - start)
            : "—"
        }
      />
      <Value
        label="Capsule signature"
        value={
          r.integrity.capsule_signature_valid ? "Verified" : "Check failed"
        }
      />
      <Value label="Local ledger" value={r.integrity.ledger_status} />
      <a
        className="button primary"
        download
        href={url("response/incidents/" + id + "/report")}
      >
        <Download />
        Download JSON report
      </a>
    </>
  );
}
function ResponsePage({ d, active, open, show, act, disabled }) {
  const [filter, set] = useState("all");
  return (
    <div className="layout">
      <Box title="Current response" icon={BellRing}>
        {!active ? (
          <Empty icon={ShieldCheck} title="No open SOS on this gateway">
            Use Raise SOS to start a local incident. No external service is
            contacted.
          </Empty>
        ) : (
          <>
            <p>
              <Tag tone={active.status === "open" ? "alarm" : "warn"}>
                {active.status}
              </Tag>
            </p>
            <h2>
              {d.room} · {reasons[active.category]}
            </h2>
            <p>Opened {stamp(active.opened_at)}</p>
            {d.flags.length > 1 && (
              <p>
                Also reported ·{" "}
                {d.flags
                  .slice(1)
                  .map((x) => x.replaceAll("_", " ").toLowerCase())
                  .join(", ")}
              </p>
            )}
            <div className="reading">
              <span>
                {d.acknowledged_at
                  ? "Acknowledged after"
                  : "Waiting for acknowledgement"}
              </span>
              <Timer d={d} inc={active} />
            </div>
            <div className="buttons">
              {d.acknowledged_at ? (
                <button
                  disabled={disabled}
                  className="primary"
                  onClick={() => show("resolve")}
                >
                  Resolve after room check
                </button>
              ) : (
                <>
                  <button
                    disabled={disabled}
                    className="primary"
                    onClick={() =>
                      act(
                        "response/incidents/" + active.id + "/acknowledge",
                        {},
                      )
                    }
                  >
                    <Check />
                    Acknowledge
                  </button>
                  {demo && (
                    <button
                      disabled={disabled}
                      onClick={() =>
                        act("breathenet/rfid-scan", { uid: "B002" })
                      }
                    >
                      Simulate staff badge
                    </button>
                  )}
                </>
              )}
            </div>
            <Report
              key={active.id}
              id={active.id}
              revision={active.status + d.flags.join()}
            />
          </>
        )}
      </Box>
      <Box
        title="Incident history"
        icon={History}
        action={
          <select
            aria-label="Filter incidents"
            value={filter}
            onChange={(e) => set(e.target.value)}
          >
            {["all", "open", "acknowledged", "resolved"].map((x) => (
              <option key={x} value={x}>
                {x === "all" ? "All statuses" : x}
              </option>
            ))}
          </select>
        }
      >
        <IncidentList
          items={d.incidents.filter(
            (x) => filter === "all" || x.status === filter,
          )}
          open={open}
        />
      </Box>
    </div>
  );
}
function Energy({ d, act, disabled }) {
  const e = d.energy,
    run = e.runs.find((r) => r.stop == null);
  return (
    <>
      <div className="layout">
        <Box title="Monitored fan circuit" icon={Zap}>
          <div className="numbers">
            <div>
              <small>Power now</small>
              <strong>{fmt(e.power_w, " W", 4)}</strong>
            </div>
            <div>
              <small>Integrated energy</small>
              <strong>{fmt(e.wh, " Wh", 5)}</strong>
            </div>
          </div>
          {demo && (
            <details>
              <summary>Try a simulated fan comparison</summary>
              <p>
                Use normal conditions. Select Fan on and record a baseline. Stop
                after coverage appears. Select Fan off and repeat for the
                comparison. Restore automatic mode when finished.
              </p>
              <div className="buttons">
                {[1, 0].map((fan) => (
                  <button
                    key={fan}
                    disabled={disabled}
                    onClick={() =>
                      act("breathenet/control", {
                        auto_mode: false,
                        fan_relay: fan,
                      })
                    }
                  >
                    Fan {fan ? "on" : "off"}
                  </button>
                ))}
                <button
                  disabled={disabled}
                  onClick={() => act("breathenet/control", { auto_mode: true })}
                >
                  Restore automatic
                </button>
              </div>
              <p>
                Simulation uses the owner-reported 12 V and 0.8 A nominal fan
                rating when on, and zero current when off. Wait for the next
                sample after each change.
              </p>
            </details>
          )}
          <Value label="Valid sample coverage" value={duration(e.seconds)} />
          <Value label="Meter sample time" value={stamp(e.meter_ts)} />
          <p>
            Power requires a validated DC voltage and current pair. Energy
            covers recorded intervals up to 15 seconds apart. Gaps are excluded.
          </p>
        </Box>
        <Box title="Compare operating periods" icon={Gauge}>
          <p>
            Record a baseline, stop it, then record a comparison under similar
            conditions. Only use a nonclinical model load.
          </p>
          <div className="buttons">
            {run ? (
              <button disabled={disabled} onClick={() => act("runs/stop", {})}>
                Stop {run.mode === "baseline" ? "baseline" : "comparison"}
              </button>
            ) : (
              <>
                {["baseline", "optimized"].map((m) => (
                  <button
                    key={m}
                    disabled={disabled || e.power_w == null}
                    onClick={() => act("runs/start", { mode: m })}
                  >
                    Start {m === "baseline" ? "baseline" : "comparison"}
                  </button>
                ))}
              </>
            )}
          </div>
          {run && (
            <p role="status">
              {run.seconds > 0
                ? "This period has " +
                  duration(run.seconds) +
                  " of usable readings."
                : "Waiting for two valid samples in this period. Stopping now leaves the comparison unavailable."}
            </p>
          )}
          <Value
            label={
              e.comparison_wh < 0
                ? "Extra energy used"
                : "Estimated energy avoided"
            }
            value={fmt(
              e.comparison_wh == null ? null : Math.abs(e.comparison_wh),
              " Wh",
              5,
            )}
          />
          <small>
            {e.comparison?.status === "available"
              ? "Periods #" +
                e.comparison.baseline_id +
                " and #" +
                e.comparison.optimized_id +
                ". Mean power difference × covered comparison hours."
              : e.comparison?.status === "insufficient_data"
                ? "Check timing and measurement coverage in both periods."
                : "Complete a baseline followed by a comparison with valid measurements."}
          </small>
        </Box>
      </div>
      <Box title="Measurement history" icon={History}>
        {!e.runs.length ? (
          <Empty icon={Clock3} title="No periods recorded">
            A fan rating alone cannot establish savings.
          </Empty>
        ) : (
          e.runs.map((r) => (
            <Value
              key={r.id}
              label={
                "#" +
                r.id +
                " · " +
                (r.mode === "baseline" ? "Baseline" : "Comparison") +
                " · " +
                stamp(r.start) +
                (r.stop ? "" : " · In progress")
              }
              value={
                fmt(r.mean_w, " W avg", 4) +
                " · " +
                duration(r.seconds) +
                " · " +
                fmt(r.wh, " Wh", 5) +
                (r.coverage_fraction == null
                  ? " · Coverage unavailable"
                  : " · " + fmt(r.coverage_fraction * 100, "% covered", 1))
              }
            />
          ))
        )}
      </Box>
    </>
  );
}
function Heartbeat({ lost }) {
  const [sample, setSample] = useState(null);
  useEffect(() => {
    let active = true;
    async function update() {
      let result = null;
      try {
        const response = await fetch("/api/continuity", {
          cache: "no-store",
          signal: AbortSignal.timeout(3000),
        });
        const data = await response.json();
        if (
          response.ok &&
          data.schema_version === 1 &&
          data.source === "hardware" &&
          ["reporting", "stale"].includes(data.status) &&
          Number.isInteger(data.sequence) &&
          data.sequence >= 0 &&
          data.sequence <= 4294967295 &&
          data.stale_after_s > 0 &&
          typeof data.last_seen_at === "string" &&
          Number.isFinite(Date.parse(data.last_seen_at))
        )
          result = data;
      } catch {
        /* The optional monitor can be absent. */
      }
      if (active) setSample(result);
    }
    update();
    const timer = setInterval(update, 4000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);
  return (
    <>
      <Value
        label="NXP heartbeat"
        value={
          lost || !sample
            ? "Unavailable"
            : sample.status === "reporting"
              ? "Counter advancing"
              : "Stale"
        }
      />
      {sample && (
        <Value
          label={"Last confirmed · #" + sample.sequence}
          value={stamp(sample.last_seen_at)}
        />
      )}
    </>
  );
}

function Console() {
  const route = () =>
    tabs.find(([id]) => location.hash === "#" + id)?.[0] || "ward";
  const [tab, setTab] = useState(route),
    [d, set] = useState(null),
    [lost, disconnect] = useState(false),
    [modal, show] = useState(""),
    [busy, lock] = useState(false),
    [error, fail] = useState(""),
    [liveSOS, alert] = useState(false);
  const seq = useRef(0),
    guard = useRef(false);
  const refresh = useCallback(async () => {
    const n = ++seq.current;
    try {
      const data = await api("station");
      if (seq.current === n) {
        set({ ...data, offset: data.server_time - Date.now() / 1000 });
        disconnect(false);
      }
    } catch {
      if (seq.current === n) disconnect(true);
    }
  }, []);
  useEffect(() => {
    let alive = true;
    const poll = async () => {
      if (demo) {
        try {
          await api("demo/tick", {});
        } catch {
          if (alive) fail("Drill updates paused. Check the gateway.");
        }
        try {
          const x = await fetch("/api/station", {
            cache: "no-store",
            signal: AbortSignal.timeout(4000),
          }).then((r) => {
            if (!r.ok) throw Error("Device status unavailable");
            return r.json();
          });
          if (alive) alert(!!x.active_id);
        } catch {
          /* Keep any previous device warning visible. */
        }
      }
      if (alive) refresh();
    };
    poll();
    const interval = setInterval(poll, 5000);
    const ws = new WebSocket(
      (location.protocol === "https:" ? "wss://" : "ws://") +
        location.host +
        "/ws",
    );
    ws.onmessage = (e) => {
      if (alive && e.data.includes("TELEMETRY_TICK")) refresh();
    };
    const nav = () => {
      setTab(route());
      show("");
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", nav);
    return () => {
      alive = false;
      seq.current++;
      ws.close();
      clearInterval(interval);
      window.removeEventListener("hashchange", nav);
    };
  }, [refresh]);
  const go = (t) => {
    location.hash = t;
    show("");
  };
  async function act(path, body, next) {
    if (guard.current || lost) return;
    guard.current = true;
    lock(true);
    fail("");
    try {
      await api(path, body);
      await refresh();
      show("");
      if (next) go(next);
    } catch (e) {
      fail(e.message);
      await refresh();
    } finally {
      guard.current = false;
      lock(false);
    }
  }
  if (!d)
    return (
      <main className="station boot">
        <Activity />
        {lost
          ? "Gateway unavailable. Reconnecting…"
          : "Connecting to local gateway…"}
      </main>
    );
  const active = d.incidents.find((x) => x.id === d.active_id),
    disabled = busy || lost;
  const open = (id) => show("report/" + id),
    close = () => {
      show("");
      fail("");
    };
  const props = { d, active, go, show, open, act, disabled, lost };
  const switchURL =
    location.pathname + "?mode=" + (demo ? "live" : "demo") + "#" + tab;
  const notice = error && (
    <div role="alert" className="callout">
      {error}
      <button
        className="square"
        onClick={() => fail("")}
        aria-label="Dismiss error"
      >
        <X />
      </button>
    </div>
  );
  const actions = (
    <div className="buttons">
      {demo && (
        <button onClick={() => show("drill")}>
          <FlaskConical />
          Run drill
        </button>
      )}
      <button
        className="sos"
        disabled={disabled}
        onClick={() => (active ? go("response") : show("sos"))}
      >
        <Siren />
        {active ? "View SOS" : "Raise SOS"}
      </button>
    </div>
  );
  const dialogs = {
    sensors: ["Sensor inventory", <Sensors d={d} />],
    system: [
      "Connections and tools",
      <>
        <Value
          label="Local gateway"
          value={lost ? "Disconnected" : "Reachable"}
        />
        {[A, B].map((n, i) => (
          <Value
            key={n}
            label={
              "ESP32 " + (i ? "B" : "A") + " · " + statuses[d.nodes[n].status]
            }
            value={stamp(d.nodes[n].ts)}
          />
        ))}
        {!demo && <Heartbeat lost={lost} />}
        <Value
          label="Internet access"
          value={d.wan_drill ? "Outage drill" : "Unmeasured"}
        />
        <p>
          Device timestamps reflect the last sample. A working local gateway
          does not prove internet access or radio failover.
        </p>
        <div className="buttons">
          <a className="button" href={switchURL}>
            {demo ? "Use device data" : "Open isolated simulation"}
          </a>
          <a
            className="button"
            href={(kiosk ? "/" : "/kiosk") + "?mode=" + mode}
          >
            <Monitor />
            {kiosk ? "Full console" : "Compact display"}
          </a>
          <a className="button" href="/?mode=demo&tools=1">
            Engineering simulation
          </a>
        </div>
      </>,
    ],
    sos: [
      "Raise a local SOS?",
      <>
        <p>
          This opens a {demo ? "simulated" : "local"} incident for {d.room}. No
          external emergency service is contacted.
        </p>
        <div className="buttons">
          <button onClick={close}>Cancel</button>
          <button
            className="sos"
            disabled={disabled}
            onClick={() => act("breathenet/sos", {}, "response")}
          >
            Confirm SOS
          </button>
        </div>
      </>,
    ],
    resolve: [
      "Confirm the room check",
      <>
        <p>
          Resolve this incident only after staff have checked the room and
          completed their response. The timeline stays in local history.
        </p>
        <div className="buttons">
          <button onClick={close}>Cancel</button>
          <button
            className="primary"
            disabled={disabled || !active || modal !== "resolve/" + active?.id}
            onClick={() =>
              act(
                "response/incidents/" + active.id + "/resolve",
                { checked: true },
                "response",
              )
            }
          >
            Room checked · Resolve
          </button>
        </div>
      </>,
    ],
    drill: [
      "Run a simulation",
      <>
        <p>
          Choose a labelled test condition. No device readings or physical
          outputs change. Return to normal before resolving a hazard drill.
        </p>
        <div className="buttons">
          {scenarios.map(([scenario, name]) => (
            <button
              key={scenario}
              className={d.scenario === scenario ? "primary" : ""}
              disabled={disabled}
              onClick={() => act("breathenet/simulate-hazard", { scenario })}
            >
              {name}
            </button>
          ))}
        </div>
        <p>
          The outage drill switches to local rules. It leaves the actual
          internet connection unchanged.
        </p>
        <button
          disabled={disabled}
          onClick={() => act("resilience/toggle", { offline: !d.wan_drill })}
        >
          <WifiOff />
          {d.wan_drill ? "End outage drill" : "Simulate internet loss"}
        </button>
      </>,
    ],
    report: [
      "Incident report",
      <Report
        key={modal}
        id={modal.split("/")[1]}
        revision={d.incidents.find((x) => modal.endsWith(x.id))?.status}
      />,
    ],
  };
  const dialog = dialogs[modal.split("/")[0]];
  const source = (
    <a
      className={"modeLink " + (demo ? "simulation" : "")}
      href={switchURL}
      title={demo ? "Switch to device mode" : "Open isolated simulation"}
    >
      {demo ? <FlaskConical /> : <Radio />}
      {demo ? "Simulation" : "Device mode"}
    </a>
  );
  const responseProps = {
    ...props,
    show: (m) => show(m === "resolve" ? "resolve/" + active?.id : m),
  };
  return (
    <div className={"station" + (kiosk ? " compact" : "")}>
      <header className="mast">
        <div className="rail">
          <a className="wordmark" href="#ward">
            <svg viewBox="0 0 40 38" aria-hidden="true">
              <path fill="#55e1c4" d="M20 2 39 35H29L15 11Z" />
              <path fill="#26b9b3" d="M12.8 15 1 35h10l7-12Z" />
              <path fill="#c3fff0" d="m20 25-6 10h12Z" />
            </svg>
            TRIARCH
          </a>
          {!kiosk && (
            <nav aria-label="Main">
              {tabs.map(([id, name, I]) => (
                <a
                  key={id}
                  href={"#" + id}
                  aria-current={id === tab ? "page" : undefined}
                >
                  <I />
                  {name}
                  {id === "response" && active && (
                    <i aria-label="Active incident" />
                  )}
                </a>
              ))}
            </nav>
          )}
          <div className="tools">
            {source}
            <button
              className="square"
              aria-label="Connections and tools"
              onClick={() => show("system")}
            >
              <Settings2 />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        {demo && liveSOS && (
          <a className="callout emergency" href="/?mode=live#response">
            A device SOS is active. Open device response.
          </a>
        )}
        {lost && (
          <div role="alert" className="callout emergency">
            Gateway disconnected. All displayed readings are frozen.
            Reconnecting…
          </div>
        )}
        {demo && (
          <div className="callout">
            Simulation · Generated test readings and isolated records
            {d.wan_drill ? " · Internet outage drill active" : ""}
            <a href={switchURL}>Return to devices</a>
          </div>
        )}
        {!modal && notice}
        {kiosk ? (
          <>
            <div className="lineup">
              <h2>
                {d.room} · {active ? active.status : labels[d.hazard]}
              </h2>
              {actions}
            </div>
            {active ? (
              <>
                <span>
                  {reasons[active.category]} · <Timer d={d} inc={active} />
                </span>
                <button
                  disabled={disabled}
                  onClick={() =>
                    active.status === "open"
                      ? act(
                          "response/incidents/" + active.id + "/acknowledge",
                          {},
                        )
                      : show("resolve/" + active.id)
                  }
                >
                  {active.status === "open"
                    ? "Acknowledge"
                    : "Check and resolve"}
                </button>
              </>
            ) : (
              <div className="lineup">
                <span>
                  {fmt(d.nodes[A].values.temp_c, " °C")} ·{" "}
                  {fmt(d.nodes[A].values.rh_pct, "% RH")}
                </span>
                <button onClick={() => show("sensors")}>Sensors</button>
              </div>
            )}
            <a href={"/?mode=" + mode + "#response"}>Open response history</a>
          </>
        ) : (
          <>
            <div className="pageTitle">
              <div>
                <div className="overline">Hospital operations</div>
                <h1>{tabs.find((x) => x[0] === tab)[1]}</h1>
              </div>
              {actions}
            </div>
            {active && tab !== "response" && (
              <button
                className="callout emergency"
                onClick={() => go("response")}
              >
                <BellRing />
                {d.room} · {reasons[active.category]} · {active.status}
                <ChevronRight />
              </button>
            )}
            {tab === "ward" ? (
              <Ward {...props} />
            ) : tab === "response" ? (
              <ResponsePage {...responseProps} />
            ) : (
              <Energy {...props} />
            )}
            <footer>
              <button className="textBtn" onClick={() => show("system")}>
                <span className={"dotStatus " + (lost ? "down" : "")} />
                {lost ? "Gateway unavailable" : "Local gateway connected"}
              </button>
              <span>
                Prototype · No external dispatch or clinical monitoring
              </span>
            </footer>
          </>
        )}
      </main>
      {dialog && (
        <Modal title={dialog[0]} close={close}>
          {lost && (
            <p role="alert">
              Disconnected · showing the last snapshot. Changes are paused.
            </p>
          )}
          {notice}
          {dialog[1]}
        </Modal>
      )}
    </div>
  );
}
export default function App() {
  if (demo && params.get("tools") === "1")
    return (
      <Suspense fallback={<p>Opening engineering tools…</p>}>
        <a className="backConsole" href="/?mode=demo">
          Return to hospital console · Engineering simulation
        </a>
        <Engineering />
      </Suspense>
    );
  return <Console />;
}
