import { CheckCircle2, Circle, Play } from "lucide-react";
import { demo } from "./api";

// Five-minute walkthrough (docs/HACKBITES_FOCUS.md) mapped onto TRIARCH Command.
const STEPS = [
  { t: "0:00", title: "City Command", say: "One building, its sensors and the response network around it. Every number shows its source.", view: "city" },
  { t: "0:30", title: "BreatheNet room", say: "Two signed ESP32 nodes, freshness and recorded trends. A dash means unavailable.", view: "air" },
  { t: "1:00", title: "Smoke drill opens an SOS", say: "A labelled drill input raises the air warning and opens a local SOS.", view: "response", run: ["breathenet/simulate-hazard", { scenario: "SMOKE" }, "Drill: smoke alert"], demoOnly: true },
  { t: "1:40", title: "Acknowledge and dispatch", say: "Acknowledge, assign an offered unit and point to the elapsed time.", view: "response" },
  { t: "2:20", title: "Resources on the map", say: "Nearest emergency care, matching blood groups and pharmacy stock, straight-line ETAs.", view: "city" },
  { t: "3:00", title: "Room check and report", say: "Return to normal, resolve after the room check and download the JSON integrity report.", view: "response", run: ["breathenet/simulate-hazard", { scenario: "NORMAL" }, "Drill: normal conditions"], demoOnly: true },
  { t: "3:40", title: "Tamper-evident ledger", say: "Simulate tampering and show the chain break, then restore.", view: "trust" },
  { t: "4:15", title: "Energy evidence", say: "Measured vs estimated: mean power, covered time and the signed difference.", view: "carbon" },
  { t: "4:45", title: "Works offline", say: "Start a WAN loss drill. Local actions and history keep working.", view: "response", run: ["resilience/toggle", { offline: true }, "WAN loss drill started"], demoOnly: true },
];

export default function DemoGuide({ go, act, busy, close, done, setDone }) {
  return (
    <>
      <p className="cx-muted">
        Follow the steps in order. {demo ? "Actions run only in the isolated simulation." : "Open the Simulation to use the drill steps."}
      </p>
      <ol className="cx-guide">
        {STEPS.map((s, i) => (
          <li key={i} className={done.has(i) ? "done" : ""}>
            {done.has(i) ? <CheckCircle2 /> : <Circle />}
            <div className="grow">
              <b>
                <span className="cx-faint tnum">{s.t}</span> {s.title}
              </b>
              <small>{s.say}</small>
            </div>
            <button
              className="btn-sm"
              disabled={busy || (s.demoOnly && !demo)}
              onClick={async () => {
                if (s.run && !(await act(...s.run))) return;
                go(s.view);
                setDone(new Set([...done, i]));
                close();
              }}
            >
              <Play />
              {s.run ? "Run" : "Open"}
            </button>
          </li>
        ))}
      </ol>
    </>
  );
}
