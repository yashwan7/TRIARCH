import { CheckCircle2, Circle, Play } from "lucide-react";
import { demo } from "./api";

// 60–90 second REsq-mesh demo (docs/DEMO_90S.md). Drill steps run only in the simulation.
const STEPS = [
  { t: "0:00", title: "Healthy nodes and NXP", say: "Node A and Node B report signed packets; the NXP heartbeat and six link metrics are live.", view: "link" },
  { t: "0:08", title: "Smoke alert opens an SOS", say: "A labelled smoke drill crosses the room rule twice and opens a local SOS.", view: "response", run: ["breathenet/simulate-hazard", { scenario: "SMOKE" }, "Drill: smoke alert"], demoOnly: true },
  { t: "0:16", title: "Signed evidence", say: "Every sample is HMAC-verified and hash-chained; replays and bad signatures are counted.", view: "trust" },
  { t: "0:24", title: "Response queue", say: "The incident has a stable ID, its opening reason and a running timer.", view: "response" },
  { t: "0:30", title: "Connectivity state", say: "The NXP answers each window. With no approved model it says so instead of guessing.", view: "link" },
  { t: "0:38", title: "Internet off", say: "Start the WAN loss drill. The gateway, database and SOS keep working locally.", view: "response", run: ["resilience/toggle", { offline: true }, "WAN loss drill started"], demoOnly: true },
  { t: "0:46", title: "Fan relay on", say: "Command the exhaust fan on.", view: "air", run: ["breathenet/control", { auto_mode: false, fan_relay: 1 }, "Fan relay commanded ON"], demoOnly: true },
  { t: "0:52", title: "ACS712 feedback", say: "Measured current, not the command, is the feedback.", view: "air" },
  { t: "0:58", title: "Acknowledge", say: "Acknowledge the incident. The timeline records who and when.", view: "response" },
  { t: "1:05", title: "Room check", say: "Return the room to normal so fresh readings allow resolution.", view: "response", run: ["breathenet/simulate-hazard", { scenario: "NORMAL" }, "Drill: normal conditions"], demoOnly: true },
  { t: "1:12", title: "Resolve and export", say: "Resolve after the room check and download the signed JSON report.", view: "response" },
  { t: "1:20", title: "Timeline and integrity", say: "Close on the report timeline, the capsule signature and an intact ledger.", view: "trust" },
  { t: "1:28", title: "Restore", say: "End the WAN drill and return the fan to automatic.", view: "city", run: ["resilience/toggle", { offline: false }, "WAN drill ended"], demoOnly: true },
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
