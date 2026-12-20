import { BadgeCheck, FileText } from "lucide-react";
import profile from "@/data/profile.json";
import certs from "@/data/certifications.json";
import skills from "@/data/skills.json";
import { ResumeLink } from "./Identity";

export function About() {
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
          <p className="lead">
            I’m Shreyansh, a BCA student at Maharaja Agrasen Institute of Management Studies in New
            Delhi.
          </p>
          <p>{profile.about}</p>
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
      <span className="journey-rail" aria-hidden="true">
        <span className="journey-light" />
      </span>
      <h2 className="reveal" id="experience-title">
        Experience<span>.</span>
      </h2>
      {profile.experience.map((job) => (
        <article className="position reveal" key={job.title}>
          <div>{job.period}</div>
          <div>
            <h3>{job.title}</h3>
            <strong>{job.org}</strong>
          </div>
          <p>{job.summary}</p>
        </article>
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
