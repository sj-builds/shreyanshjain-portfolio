import { Menu, ArrowUpRight, SlidersHorizontal, X, VolumeX, AudioLines } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Logo } from "./Identity";

const items = [
  ["hero", "Home"],
  ["projects", "Projects"],
  ["about", "About"],
  ["experience", "Experience"],
];
export function NavBar({
  settings,
  sound,
  toggleSound,
}: {
  settings: () => void;
  sound: boolean;
  toggleSound: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [solid, setSolid] = useState(false);
  const [active, setActive] = useState("hero");
  const bar = useRef<HTMLElement>(null);
  const menu = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const sections = [...document.querySelectorAll("main > section")];
    const header = bar.current!;
    const nav = header.querySelector("nav")!;
    const links = Array.from(nav.querySelectorAll("a"));
    const tabs = new Map<string, { x: number; scale: number }>();
    function moveTab(id: string) {
      const tab = tabs.get(id);
      if (tab) nav.style.setProperty("--tab-x", tab.x + "px");
      nav.style.setProperty("--tab-scale", String(tab?.scale ?? 0));
    }
    let starts: number[] = [];
    let bottom = Infinity;
    let flythrough = Infinity;
    let current = "";
    let filled = false;
    let frame = 0;
    function mark() {
      const y = window.scrollY;
      const nextFilled = y > 32;
      if (filled !== nextFilled) {
        filled = nextFilled;
        setSolid(filled);
      }
      let section = "hero";
      for (let i = 0; i < starts.length; i++) {
        if (y >= starts[i]) section = sections[i].id;
      }
      if (section === "hero" && y >= flythrough) section = "projects";
      if (y >= bottom) section = "contact";
      if (section !== current) {
        current = section;
        moveTab(section);
        setActive(section);
      }
    }
    // Cache section boundaries. No layout reads on the scrolling path.
    function measure() {
      frame = 0;
      const line = innerHeight * 0.29;
      const track = document.querySelector<HTMLElement>(".flight-track .flight-stage");
      flythrough = track ? track.offsetHeight * 0.9 : Infinity;
      starts = sections.map((section) => section.getBoundingClientRect().top + scrollY - line);
      bottom = document.documentElement.scrollHeight - innerHeight - 2;
      for (const link of links) {
        tabs.set(link.hash.slice(1), { x: link.offsetLeft, scale: link.offsetWidth / 100 });
      }
      const previous = current;
      mark();
      if (current === previous) moveTab(current);
    }
    // A rotation can resize the header, tabs and several sections together.
    // Read the resulting layout only once during each paint cycle.
    function scheduleMeasure() {
      if (!frame) frame = requestAnimationFrame(measure);
    }
    const layout = new ResizeObserver(scheduleMeasure);
    for (const element of [...sections, document.body, nav, ...links]) layout.observe(element);
    window.addEventListener("scroll", mark, { passive: true });
    window.addEventListener("resize", scheduleMeasure);
    measure();
    function close(e: KeyboardEvent) {
      if (e.key === "Escape" && header.contains(document.activeElement)) {
        setOpen(false);
        menu.current?.focus();
      }
    }
    function outside(e: Event) {
      if (!header.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("keydown", close);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      layout.disconnect();
      window.removeEventListener("resize", scheduleMeasure);
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", mark);
      document.removeEventListener("keydown", close);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, []);
  const label = "Display and music settings";
  return (
    <header
      ref={bar}
      className={"topbar" + (solid ? " filled" : "") + (open ? " expanded" : "")}
      onClick={(e) => {
        if ((e.target as Element).closest("a")) setOpen(false);
      }}
    >
      <div className="wrap bar-inner">
        <Logo />
        <nav aria-label="Main" id="site-links">
          {items.map(([id, title]) => (
            <a key={id} href={"#" + id} aria-current={active === id ? "location" : undefined}>
              {title}
            </a>
          ))}
        </nav>
        <div className="bar-controls">
          <button
            type="button"
            className="motion-switch sound-toggle"
            aria-label="Background music"
            title={sound ? "Mute music · Blue Hour in Orbit" : "Play music · Blue Hour in Orbit"}
            aria-pressed={sound}
            onClick={toggleSound}
          >
            {sound ? <AudioLines size={18} /> : <VolumeX size={18} />}
          </button>
          <button
            className="motion-switch"
            aria-label={label}
            title={label}
            aria-haspopup="dialog"
            onClick={() => {
              setOpen(false);
              settings();
            }}
          >
            <SlidersHorizontal size={18} />
          </button>
          <a
            className="btn glass-btn talk"
            aria-current={active === "contact" ? "location" : undefined}
            href="#contact"
          >
            Contact <ArrowUpRight size={17} />
          </a>
          <button
            className="menu"
            ref={menu}
            aria-controls="site-links"
            aria-expanded={open}
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  );
}
