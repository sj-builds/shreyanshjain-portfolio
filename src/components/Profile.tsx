import profile from "@/data/profile.json";
import certs from "@/data/certifications.json";
import skills from "@/data/skills.json";
import projects from "@/data/projects.json";
import lab from "@/data/lab.json";
import { ResumeLink } from "./Identity";
import type { Demo, SetDemo } from "@/lib/flight";
const sockets = [
  ["Backend", "resumeiq", "Prisma · PostgreSQL · REST APIs"],
  ["AI", "city", "Human review · Role-based access"],
  ["Data", "air", "Python · Pandas · Streamlit"],
  ["Interfaces", "eco", "React · TypeScript · Responsive design"],
];
export function Profile({ d, set }: { d: Demo; set: SetDemo }) {
  const [topic, id, decision] = sockets[d.skill],
    item = projects.find((p) => p.id === id)!;
  const role = profile.experience[d.role];
  return (
    <>
      <section className="stop" id="about">
        <div className="copy">
          <small className="kicker">About / New Delhi</small>
          <h2 tabIndex={-1}>Behind the suit</h2>
          <p>
            I’m Shreyansh Jain, a BCA student at Maharaja Agrasen Institute of Management Studies
            (MAIMS).
          </p>
          <p>{profile.about}</p>
          <div className="row">
            <button aria-expanded={d.note} onClick={() => set({ note: !d.note })}>
              Campus notebook
            </button>
            <ResumeLink />
          </div>
          {d.note && <p>{profile.leadership}</p>}
        </div>
      </section>
      <section className="stop" id="skills">
        <div className="copy">
          <small className="kicker">Skills / Workbench</small>
          <h2 tabIndex={-1}>How I build</h2>
          <div className="switches">
            {sockets.map(([title], i) => (
              <button key={title} aria-pressed={d.skill === i} onClick={() => set({ skill: i })}>
                {title}
              </button>
            ))}
          </div>
          <div className="evidence-note">
            <h3>
              {topic} · {item.title}
            </h3>
            <p>{decision}</p>
            <a href={"#" + id}>View project ↓</a>
          </div>
          <details>
            <summary>Full toolkit</summary>
            {skills.map((s) => (
              <p key={s.category}>
                <strong>{s.category}</strong>
                <br />
                {s.items}
              </p>
            ))}
          </details>
          <details id="lab">
            <summary>Project lab</summary>
            {lab.map((p) => (
              <div key={p.id} id={p.id}>
                <h3>
                  {p.title} · {p.role}
                </h3>
                {p.repo && (
                  <a
                    className="lab-link"
                    href={"https://github.com/sj-builds/" + p.repo}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    GitHub ↗
                  </a>
                )}
              </div>
            ))}
          </details>
        </div>
      </section>
      <section className="stop" id="experience">
        <div className="copy">
          <small className="kicker">Experience & education</small>
          <h2 tabIndex={-1}>My timeline</h2>
          <div className="rail">
            {profile.experience.map((e, i) => (
              <button key={e.title} aria-pressed={i === d.role} onClick={() => set({ role: i })}>
                {e.org.split(" · ")[0]}
              </button>
            ))}
          </div>
          <div className="evidence-note" role="status">
            <small>
              {role.title.startsWith("Bachelor")
                ? "Education"
                : role.title.includes("Member")
                  ? "Student leadership"
                  : "Internship"}{" "}
              · {role.period}
            </small>
            <h3>{role.title}</h3>
            <p>{role.org}</p>
            <p>{role.summary}</p>
          </div>
          <details>
            <summary>Chronological list</summary>
            {[...profile.experience].reverse().map((e) => (
              <p key={e.title}>
                {e.period} · {e.title} · {e.org}
              </p>
            ))}
          </details>
          <details id="certs">
            <summary>Certifications</summary>
            {certs.map((c) => (
              <p key={c.title}>
                {c.title} · {c.issuer} · {c.year}
              </p>
            ))}
          </details>
          <ResumeLink />
        </div>
      </section>
    </>
  );
}
