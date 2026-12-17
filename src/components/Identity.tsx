import { emailOnly } from "@/lib/contactMode";
import { Github, Linkedin, Mail, Download } from "lucide-react";
import data from "@/data/socials.json";
import profile from "@/data/profile.json";

export function Logo() {
  return (
    <a className="brand" aria-label="Shreyansh Jain, home" href="#hero">
      <svg width="58" viewBox="0 0 59 34" fill="currentColor" aria-hidden="true">
        <path d="M6 6 13 0H37L33 7H14L11 12H29L33 17 27 28 20 34H0L4 27H19L23 21H6L2 16Z" />
        <path d="M44 0H54L39 28 32 34H23L32 25Z" />
        <circle cx="53" cy="29" r="5" fill="var(--accent)" />
      </svg>
    </a>
  );
}

function XIcon() {
  return (
    <svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor" aria-hidden="true">
      <path d="M18.9 2H22l-7.4 8.47L23.3 22h-6.8l-5.33-7L5 22H1.92l7.8-8.92L1.4 2h6.96l4.83 6.39L18.9 2Zm-1.1 18h1.75L7.38 3.9H5.51Z" />
    </svg>
  );
}
const networks = [
  { label: "GitHub", Icon: Github },
  { label: "LinkedIn", Icon: Linkedin },
  { label: "X", Icon: XIcon },
  { label: "Email", Icon: Mail },
];
export function SocialLinks() {
  return (
    <div className="socials">
      {networks.map(({ label, Icon }) => {
        const link = data.find((s) => s.label === label)!;
        return (
          <a
            key={label}
            href={label === "Email" && !emailOnly ? "#contact" : link.url}
            target={label === "Email" ? undefined : "_blank"}
            rel="noreferrer"
            aria-label={label}
            title={label}
          >
            <Icon size={21} strokeWidth={1.8} />
          </a>
        );
      })}
    </div>
  );
}
export function ResumeLink() {
  return (
    <a
      className="btn glass-btn"
      href={profile.resume.url}
      download={profile.resume.fileName}
      aria-label="Download résumé as PDF"
    >
      <Download size={18} />
      Résumé
    </a>
  );
}
