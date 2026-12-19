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
  const bar = useRef<HTMLElement>(null);
  const menu = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const sections = [...document.querySelectorAll("main > section")];
    const header = bar.current!;
    const nav = header.querySelector("nav")!;
    const links = Array.from(nav.querySelectorAll("a"));
    const contact = header.querySelector<HTMLAnchorElement>(".talk")!;
    const bySection = new Map([...links, contact].map((link) => [link.hash.slice(1), link]));
    const marker = header.querySelector<HTMLElement>(".nav-marker")!;
    const pill = marker.querySelector("i")!;
    const tabs = new Map<string, { x: number; scale: number }>();
    function moveTab(id: string) {
      const tab = tabs.get(id);
      if (tab && !tab.scale) return;
      marker.style.opacity = tab ? "1" : "0";
      if (tab) {
        marker.style.transform = "translateX(" + tab.x + "px)";
        pill.style.transform = "scaleX(" + tab.scale + ")";
      }
    }
    let starts: number[] = [];
    let height = window.innerHeight;
    let documentHeight = Infinity;
    let current = "";
    let filled = header.hasAttribute("data-filled");
    let frame = 0;
    function mark() {
      const y = window.scrollY;
      const line = y + height * 0.29;
      const nextFilled = y > 32;
      if (filled !== nextFilled) {
        filled = nextFilled;
        header.toggleAttribute("data-filled", filled);
      }
      let section = "hero";
      for (let i = 0; i < starts.length; i++) {
        if (line >= starts[i]) section = sections[i].id;
      }
      if (y + height >= documentHeight - 2) section = "contact";
      if (section !== current) {
        // Only the two links and their indicator change during a scroll.
        // Keep menu and settings renders independent of scroll position.
        bySection.get(current)?.removeAttribute("aria-current");
        bySection.get(section)?.setAttribute("aria-current", "location");
        current = section;
        moveTab(section);
      }
    }
    // Cache section boundaries. No layout reads on the scrolling path.
    function measure() {
      frame = 0;
      const y = window.scrollY;
      starts = sections.map((section) => section.getBoundingClientRect().top + y);
      documentHeight = document.documentElement.scrollHeight;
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
    // Browser toolbars often resize only the viewport during a fling.
    // ResizeObserver reports actual section or tab geometry changes.
    function resize() {
      height = window.innerHeight;
      mark();
    }
    window.addEventListener("resize", resize);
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
      window.removeEventListener("resize", resize);
      bySection.get(current)?.removeAttribute("aria-current");
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", mark);
      document.removeEventListener("keydown", close);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, []);
  const label = "Display and sound settings";
  return (
    <header
      ref={bar}
      className={open ? "topbar expanded" : "topbar"}
      onClick={(e) => {
        if ((e.target as Element).closest("a")) setOpen(false);
      }}
    >
      <div className="wrap bar-inner">
        <Logo />
        <nav aria-label="Main" id="site-links">
          <span className="nav-marker" aria-hidden="true">
            <i />
          </span>
          {items.map(([id, title]) => (
            <a key={id} href={"#" + id}>
              {title}
            </a>
          ))}
        </nav>
        <div className="bar-controls">
          <button
            type="button"
            className="motion-switch sound-toggle"
            aria-label="Sound effects"
            title={sound ? "Mute sound effects" : "Enable sound effects"}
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
          <a className="btn glass-btn talk" href="#contact">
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
