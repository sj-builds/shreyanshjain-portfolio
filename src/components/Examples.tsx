import { useId, useState } from "react";
import { ChevronLeft, ChevronRight, RotateCcw, Table2, ArrowUpRight } from "lucide-react";
import air from "@/data/ncrairlens-2024.json";

const months =
  "January February March April May June July August September October November December".split(
    " ",
  );
const metrics = { pm25: "PM2.5", pm10: "PM10" };
const pct = (index: number) => (index * 100) / 11;
export function AirChart({ feature = false }: { feature?: boolean }) {
  const [month, select] = useState(7);
  const [metric, change] = useState<keyof typeof metrics>("pm25");
  const id = useId();
  const value = air.months[month][metric].toFixed(1);
  const line = air.months.map((m, i) => [pct(i) * 6, 200 - m[metric] / 2].join(",")).join(" ");
  return (
    <div className="air-chart" aria-label="Monthly particulate matter in Delhi, 2024" role="group">
      <div className="chart-bar">
        <div className="choice">
          {(["pm25", "pm10"] as const).map((k) => (
            <button key={k} aria-pressed={metric === k} onClick={() => change(k)}>
              {metrics[k]}
            </button>
          ))}
        </div>
        <div className="month-readout">
          <button aria-label="Previous month" onClick={() => select((month + 11) % 12)}>
            <ChevronLeft size={17} />
          </button>
          <output aria-label={months[month] + " " + metrics[metric] + " " + value + " " + air.unit}>
            <b>{months[month]}</b> {value} {air.unit}
          </output>
          <button aria-label="Next month" onClick={() => select((month + 1) % 12)}>
            <ChevronRight size={17} />
          </button>
        </div>
      </div>
      <div className="plot" data-feature={feature || undefined}>
        {[400, 300, 200, 100, 0].map((v) => (
          <div className="gridline" key={v} style={{ top: 100 - v / 4 + "%" }}>
            <span>{v}</span>
          </div>
        ))}
        <div className="series">
          <svg preserveAspectRatio="none" viewBox="0 0 600 200" aria-hidden="true">
            <defs>
              <linearGradient id={id} x2="0" y2="1">
                <stop stopColor="currentColor" stopOpacity=".36" />
                <stop offset="1" stopColor="currentColor" stopOpacity=".02" />
              </linearGradient>
            </defs>
            <polygon points={"0,200 " + line + " 600,200"} fill={"url(#" + id + ")"} />
            <polyline
              points={line}
              stroke="currentColor"
              strokeWidth="2.5"
              fill="none"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {air.months.map((m, i) => (
            <i
              key={m.month}
              className={month === i ? "chosen" : ""}
              style={{ left: pct(i) + "%", top: 100 - m[metric] / 4 + "%" }}
            />
          ))}
        </div>
        {months.map((m, i) => (
          <span aria-hidden="true" className="tick" key={m} style={{ left: pct(i) + "%" }}>
            {m.slice(0, 3)}
          </span>
        ))}
        <input
          type="range"
          aria-label="Select month"
          aria-valuetext={months[month] + " · " + value + " " + air.unit}
          min="0"
          max="11"
          value={month}
          onChange={(event) => select(event.target.valueAsNumber)}
          onPointerMove={(event) => {
            if (event.pointerType === "mouse" && !event.buttons) {
              const r = event.currentTarget.parentElement!.getBoundingClientRect();
              select(
                Math.min(11, Math.max(0, Math.round(((event.clientX - r.left) * 11) / r.width))),
              );
            }
          }}
        />
      </div>
      <div className="chart-foot">
        <a href={air.source} target="_blank" rel="noreferrer">
          Monthly report <ArrowUpRight size={14} />
        </a>
        <details>
          <summary>
            <Table2 size={16} /> Data table
          </summary>
          <table>
            <caption>Delhi 2024 · monthly means in {air.unit}</caption>
            <thead>
              <tr>
                <th>Month</th>
                <th>PM2.5</th>
                <th>PM10</th>
              </tr>
            </thead>
            <tbody>
              {air.months.map((m, i) => (
                <tr key={m.month}>
                  <th scope="row">{months[i]}</th>
                  <td>{m.pm25.toFixed(1)}</td>
                  <td>{m.pm10.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </div>
    </div>
  );
}
function Vault() {
  const [open, turn] = useState(false);
  return (
    <div className="example vault-demo">
      <button className="dial" aria-pressed={open} onClick={() => turn(!open)}>
        <i aria-hidden="true" />
        {open ? "Reset dial" : "Turn dial"}
      </button>
      {open ? (
        <pre role="status">{`1. Add Credential
Website : studio.example
Username : luna
Password (leave blank to generate): ↵
Generated Password : ••••••••••••
Credential added successfully.`}</pre>
      ) : (
        <p>Turn the dial to follow a fictional entry through the Java console.</p>
      )}
      <small>Illustration only. No password is collected or stored.</small>
      <a
        className="github-link"
        href="https://github.com/sj-builds/secure-password-vault-java/blob/main/.github/assets/screenshots/password-generator.png"
        target="_blank"
        rel="noreferrer"
      >
        Generator screenshot <ArrowUpRight size={15} />
      </a>
    </div>
  );
}
function Reports() {
  const [choice, review] = useState("");
  return (
    <div className="example reports">
      <strong>Review a suggested group</strong>
      <p>“The handpump by the school gate has stopped working.”</p>
      <p>“No water from the pump outside the school since Monday.”</p>
      <div role="status">
        {choice || "These reports may refer to the same pump. How would you file them?"}
      </div>
      <div className="choice">
        {choice ? (
          <button onClick={() => review("")}>
            <RotateCcw size={16} /> Reset
          </button>
        ) : (
          <>
            <button
              onClick={() => review("One issue with two reports. Both accounts stay on file.")}
            >
              Group reports
            </button>
            <button onClick={() => review("Two issues remain open for separate review.")}>
              Keep separate
            </button>
          </>
        )}
      </div>
      <small>Local illustration using hackathon demo data. No government affiliation.</small>
    </div>
  );
}
// From sj-builds/ecotwin-ai, src/data/campusData.ts. These are simulated snapshots.
const buildings = [
  ["Engineering", 1450, 78, "Overload"],
  ["Library", 820, 55, "Normal"],
  ["Hostel", 1100, 65, "Moderate"],
  ["Admin", 600, 30, "Low"],
  ["Cafeteria", 950, 85, "High"],
] as const;
function Campus() {
  const [active, pick] = useState(1);
  const [name, energy, occupancy, hvac] = buildings[active];
  return (
    <div className="example campus">
      <strong>Campus electricity use</strong>
      <div className="blocks">
        {buildings.map(([label, kwh], i) => (
          <button aria-pressed={active === i} key={label} onClick={() => pick(i)}>
            {label}
            <i style={{ width: kwh / 14.5 + "%" }} />
          </button>
        ))}
      </div>
      <output>
        <b>
          {name} · {energy.toLocaleString("en-US")} kWh
        </b>{" "}
        {occupancy}% occupied · HVAC {hvac.toLowerCase()}
      </output>
      <a
        className="github-link"
        href="https://github.com/sj-builds/ecotwin-ai/blob/main/src/data/campusData.ts"
        target="_blank"
        rel="noreferrer"
      >
        Simulated readings <ArrowUpRight size={15} />
      </a>
    </div>
  );
}
export function Example({ art }: { art: string }) {
  switch (art) {
    case "air":
      return <AirChart />;
    case "vault":
      return <Vault />;
    case "city":
      return <Reports />;
    case "eco":
      return <Campus />;
    default:
      return null;
  }
}
