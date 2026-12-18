import { useId } from "react";
import { ChevronLeft, ChevronRight, Table2, ArrowUpRight, RotateCcw } from "lucide-react";
import air from "@/data/ncrairlens-2024.json";
import sample from "@/data/resumeiq-sample.json";
import type { Demo, SetDemo } from "@/lib/flight";
export type ExampleProps = { d: Demo; set: SetDemo };
function Bench({ d, set }: ExampleProps) {
  const { step, invalid } = d,
    reset = () => set({ step: -1, invalid: false });
  const task = sample.workflow[step];
  const failed = invalid && step === 0;
  return (
    <div className="bench">
      <p>{sample.notice}</p>
      <div className="switches">
        {sample.inputChoices.map((f) => (
          <button
            key={f.id}
            aria-pressed={invalid === !f.simulatedSignatureValid}
            onClick={() => set({ step: -1, invalid: !f.simulatedSignatureValid })}
          >
            {f.id === "valid" ? "Valid PDF" : "Invalid file"}
          </button>
        ))}
      </div>
      <ol className="steps">
        {sample.workflow.map((stage, i) => (
          <li key={stage.id}>
            <button
              aria-current={step === i ? "step" : undefined}
              disabled={invalid && i > 0}
              onClick={() => set({ step: i })}
            >
              {["Validate", "Extract", "Clean", "Protect"][i]}
            </button>
          </li>
        ))}
      </ol>
      <div className="paper" role="status">
        <strong>{task ? task.label : sample.inputChoices[Number(invalid)].displayName}</strong>
        <p>
          {failed
            ? task.onInvalid
            : (task?.explanation ?? "Run the sample to see which information survives each step.")}
        </p>
        {step === 1 && <pre>{task.sampleText}</pre>}
        {step === 2 && (
          <div className="diff">
            {sample.workflow.slice(1, 3).map((it, i) => (
              <div key={it.id}>
                <small>{i ? "After" : "Before"}</small>
                <pre>{it.sampleText}</pre>
              </div>
            ))}
          </div>
        )}
        {step === 3 && (
          <small>
            {task.display} Saved records can be managed separately from the uploaded file.
          </small>
        )}
      </div>
      <div className="row">
        {step > 0 && <button onClick={() => set({ step: step - 1 })}>Back</button>}
        {step < 3 && !failed && (
          <button className="mint run" onClick={() => set({ step: step + 1 })}>
            {step < 0 ? "Run sample" : "Next step"}
          </button>
        )}
        <button onClick={reset}>
          <RotateCcw size={15} /> Reset
        </button>
      </div>
    </div>
  );
}
function Reports({ d, set }: ExampleProps) {
  return (
    <div className="reports">
      <p>Two people reported a problem near a school. Should a reviewer group the reports?</p>
      <blockquote>“The handpump by the school gate has stopped working.”</blockquote>
      <blockquote>“No water from the pump outside the school since Monday.”</blockquote>
      <div className="row">
        <button
          className="mint"
          aria-pressed={d.group === "group"}
          onClick={() => set({ group: "group" })}
        >
          Group reports
        </button>
        <button aria-pressed={d.group === "separate"} onClick={() => set({ group: "separate" })}>
          Keep separate
        </button>
        {d.group && <button onClick={() => set({ group: "" })}>Undo</button>}
      </div>
      <p role="status">
        {d.group === "group"
          ? "1 issue · 2 accounts kept"
          : d.group === "separate"
            ? "2 issues · 2 accounts kept"
            : "2 reports · awaiting review"}
      </p>
      <small>
        Only a reviewer can confirm a match. Demo data from a hackathon prototype. No government
        affiliation.
      </small>
    </div>
  );
}
const months =
  "January February March April May June July August September October November December".split(
    " ",
  );
const metrics = { pm25: "PM2.5", pm10: "PM10" };
const pct = (index: number) => (index * 100) / 11;
function AirChart({ d, set }: ExampleProps) {
  const { month, series: metric } = d;
  const change = (series: Demo["series"]) => set({ series }),
    select = (month: number) => set({ month, compare: false });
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
      <div className="plot">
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
              className={month === i ? "chosen" : d.compare && (i === 7 || i === 10) ? "also" : ""}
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
      <button aria-pressed={d.compare} onClick={() => set({ month: 10, compare: !d.compare })}>
        Compare August and November
      </button>
      {d.compare && (
        <p role="status">
          August {air.months[7][metric].toFixed(1)} · November {air.months[10][metric].toFixed(1)}{" "}
          {air.unit}
        </p>
      )}
      <small>
        Delhi, 2024. Each monthly mean uses the available historical station observations.
      </small>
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

import { buildings } from "@/data/campus";
function Campus({ d, set }: ExampleProps) {
  return (
    <div className="campus">
      <p>Select a roof or a building. Compare simulated readings for two buildings.</p>
      <div className="switches">
        {buildings.map(([label], i) => (
          <button
            key={label}
            aria-pressed={d.building === i}
            onClick={() => set({ building: i, other: d.other === i ? d.building : d.other })}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="meter-pair" role="status">
        {[d.building, d.other]
          .filter((i) => i >= 0)
          .map((i) => {
            const [name, energy, occupancy, hvac] = buildings[i];
            return (
              <div key={name}>
                <strong>{name}</strong>
                <b>{energy.toLocaleString("en-US")} kWh</b>
                <span>{occupancy}% occupied</span>
                <span>HVAC · {hvac}</span>
              </div>
            );
          })}
      </div>
      <div className="row">
        <label>
          Compare with{" "}
          <select value={d.other} onChange={(e) => set({ other: Number(e.target.value) })}>
            <option value={-1}>Choose building</option>
            {buildings.map(
              ([name], i) =>
                i !== d.building && (
                  <option key={name} value={i}>
                    {name}
                  </option>
                ),
            )}
          </select>
        </label>
        <button onClick={() => set({ building: 1, other: -1 })}>Reset</button>
      </div>
      <a
        target="_blank"
        rel="noreferrer"
        href="https://github.com/sj-builds/ecotwin-ai/blob/main/src/data/campusData.ts"
      >
        Simulated readings ↗
      </a>
    </div>
  );
}
export function Example({ id, ...props }: ExampleProps & { id: string }) {
  switch (id) {
    case "resumeiq":
      return <Bench {...props} />;
    case "city":
      return <Reports {...props} />;
    case "air":
      return <AirChart {...props} />;
    case "eco":
      return <Campus {...props} />;
    default:
      return null;
  }
}
