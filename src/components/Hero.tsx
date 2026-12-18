import { ArrowDown, ArrowUpRight, Play } from "lucide-react";
import { SocialLinks } from "./Identity";
import profile from "@/data/profile.json";
export function Hero({
  brief,
  play,
  motion,
}: {
  brief: () => void;
  play: () => void;
  motion: boolean;
}) {
  return (
    <section className="stop" id="hero" aria-labelledby="name">
      <div className="intro-wrap">
        <div className="copy opening">
          <div className="kicker available">
            <i /> Open to internships
          </div>
          <h1 tabIndex={-1} id="name" aria-label="Shreyansh Jain">
            Shreyansh <br />
            Jain<span id="name-period">.</span>
          </h1>
          <p>{profile.bio}</p>
          <div className="row start">
            <a className="mint follow" href="#resumeiq">
              Follow the astronaut <ArrowDown size={17} />
            </a>
            <a href="#projects">
              View projects <ArrowUpRight size={16} />
            </a>
          </div>
          <div className="links">
            <a target="_blank" rel="noreferrer" href={profile.resume.url}>
              Résumé ↗
            </a>
            <button className="brief" onClick={brief}>
              Recruiter brief
            </button>
            {motion && (
              <button onClick={play}>
                <Play size={14} /> Play tour
              </button>
            )}
          </div>
          <SocialLinks />
        </div>
      </div>
    </section>
  );
}
