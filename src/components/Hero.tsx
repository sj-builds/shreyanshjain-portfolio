import { useScrollMotion } from "@/lib/scrollMotion";
import { useEffect, useState } from "react";
import { ArrowDownRight, MapPin } from "lucide-react";
import { ResumeLink, SocialLinks } from "./Identity";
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
    const timer = window.setInterval(() => setNow(new Date()), 30000);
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
  launch: (index: number, bubble: HTMLButtonElement) => void;
  ask: () => void;
}) {
  const scene = useScrollMotion(motion);
  return (
    <section ref={scene} id="hero" aria-labelledby="name">
      <div className="visor-stage">
        <Orbit launch={launch} />
        <div className="wrap inside">
          <div className="intro">
            <div className="availability">
              <i />
              Open to internships
            </div>
            <h1 id="name" aria-label={profile.name}>
              <b>Shreyansh</b>
              <br />
              <b>
                Jain
                <span aria-hidden="true" />
              </b>
            </h1>
            <p>
              Full-stack developer building <em>AI tools</em> and <em>secure web apps</em> in New
              Delhi.
            </p>
            <div className="actions">
              <a href="#projects" className="btn primary">
                Explore projects <ArrowDownRight size={19} />
              </a>
              <ResumeLink />
            </div>
          </div>
          <div className="ground">
            <SocialLinks />
            <button
              className="ask"
              onClick={ask}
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
            <LocalTime />
          </div>
        </div>
        <div className="entry-shade" aria-hidden="true" />
      </div>
    </section>
  );
}
