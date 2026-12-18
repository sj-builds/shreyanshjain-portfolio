import { BadgeCheck, FileText } from "lucide-react";
import profile from "@/data/profile.json";
import certs from "@/data/certifications.json";
import skills from "@/data/skills.json";
import { ResumeLink } from "./Identity";

import type { RefObject } from "react";
import type { ProjectDialogHandle } from "./Projects";
import projects from "@/data/projects.json";
export function About({ viewer }: { viewer: RefObject<ProjectDialogHandle | null> }) {
  return (
    <section className="band" id="about" aria-labelledby="about-title">
      <div className="eclipse" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <div className="wrap block-section split">
        <div className="reveal">
          <h2 id="about-title">
            About me<span>.</span>
          </h2>
          <p className="lead">{profile.about.split("?")[0]}?</p>
          <p>{profile.about.split("?")[1]}</p>
          <p>
            I’m Shreyansh Jain, a BCA student at Maharaja Agrasen Institute of Management Studies in
            New Delhi.
          </p>
          <p>{profile.leadership}</p>
          <div id="resume" className="actions">
            <ResumeLink />
            <a className="github-link" href={profile.resume.url} target="_blank" rel="noreferrer">
              <FileText size={17} />
              View PDF
            </a>
          </div>
        </div>
        <div id="skills" className="skill-list reveal">
          <h3>My toolkit</h3>
          <div className="proof">
            {["air", "vault"].map((key) => {
              const work = projects.find((p) => p.art === key)!;
              return (
                <a
                  key={key}
                  href={"#case/" + key}
                  aria-haspopup="dialog"
                  onClick={(event) => {
                    if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
                      event.preventDefault();
                      viewer.current?.open(work, event.currentTarget);
                    }
                  }}
                >
                  {work.tech[0]} → {work.title}
                </a>
              );
            })}
          </div>
          {skills.map((skill) => (
            <div className="skill" key={skill.category}>
              <h4>{skill.category}</h4>
              <p>{skill.items}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Experience() {
  return (
    <section
      className="block-section wrap journey"
      id="experience"
      aria-labelledby="experience-title"
    >
      <h2 className="reveal" id="experience-title">
        Experience<span>.</span>
      </h2>
      {["Experience", "Education"].map((group) => (
        <div key={group} className="timeline">
          {group === "Education" && <h3>Education</h3>}
          {profile.experience
            .filter((job) => job.title.startsWith("Bachelor") === (group === "Education"))
            .map((job) => (
              <article className="position reveal" key={job.title}>
                <div>{job.period}</div>
                <div>
                  <h3>{job.title}</h3>
                  <strong>{job.org}</strong>
                </div>
                <p>{job.summary}</p>
              </article>
            ))}
        </div>
      ))}
      <details id="certs" className="credentials reveal">
        <summary>
          <BadgeCheck />
          Certifications
          <span />
        </summary>
        <ul>
          {certs.map((cert) => (
            <li key={cert.title}>
              <strong>{cert.title}</strong>
              <span>{cert.issuer}</span>
              <span>{cert.year}</span>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
