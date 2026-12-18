import { useEffect, useState } from "react";
import { ArrowDownRight, MapPin, Download, ArrowUpRight } from "lucide-react";
import { SocialLinks } from "./Identity";
import { Orbit } from "./Orbit";

import profile from "@/data/profile.json";

const clock = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Kolkata",
  hour: "2-digit",
  minute: "2-digit",
  hour12: true,
});
function LocalTime() {
  const [now, setNow] = useState<Date>();
  useEffect(() => {
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="city">
      <MapPin size={16} />
      {profile.location}
      <span />
      <time dateTime={now?.toISOString()}>{now ? clock.format(now) + " IST" : "IST"}</time>
    </div>
  );
}
export function Hero({
  motion,
  launch,
  ask,
}: {
  motion: boolean;
  launch: (index: number, bubble?: HTMLButtonElement) => void;
  ask: (brief: boolean, el: HTMLButtonElement) => void;
}) {
  return (
    <section id="hero" aria-labelledby="name">
      <Orbit motion={motion} launch={launch} />
      <div className="wrap inside">
        <div className="intro">
          <div className="availability">
            <i />
            Open to internships
          </div>
          <h1 id="name">
            <b>Shreyansh</b> <br />
            <b>
              Jain
              <span aria-hidden="true" />
            </b>
          </h1>
          <p>
            I build <em>full-stack apps</em> and <em>AI tools</em> in New Delhi, with a focus on how
            they handle your data.
          </p>
          <div className="actions">
            <a href="#projects" className="btn primary">
              Explore projects <ArrowDownRight size={19} />
            </a>
            <div className="resume-actions">
              <a href={profile.resume.url} target="_blank" rel="noreferrer">
                View résumé <ArrowUpRight size={16} />
              </a>
              <a
                href={profile.resume.url}
                download={profile.resume.fileName}
                aria-label="Download résumé PDF"
                title="Download PDF"
              >
                <Download size={17} />
              </a>
            </div>
          </div>
        </div>
        <div className="ground">
          <SocialLinks />
          <div className="utilities">
            <button
              className="ask"
              onClick={(e) => ask(false, e.currentTarget)}
              aria-haspopup="dialog"
              aria-label="Ask Orbit AI about my work"
            >
              <span className="waveform" aria-hidden="true">
                {Array.from({ length: 7 }, (_, i) => (
                  <i key={i} />
                ))}
              </span>
              <span>Ask Orbit AI</span>
              <kbd>/</kbd>
            </button>
            <button
              className="brief"
              aria-haspopup="dialog"
              onClick={(e) => ask(true, e.currentTarget)}
            >
              Recruiter brief <ArrowUpRight size={15} />
            </button>
          </div>
          <LocalTime />
        </div>
      </div>
    </section>
  );
}
