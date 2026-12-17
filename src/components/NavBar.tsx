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
  const [active, setActive] = useState("hero");
  const bar = useRef<HTMLElement>(null);
  const menu = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const sections = [...document.querySelectorAll("main > section")];
    const header = bar.current!;
    let frame = 0;
    function mark() {
      frame = 0;
      header.classList.toggle("filled", window.scrollY > 32);
      let current = "hero";
      for (const section of sections) {
        if (section.getBoundingClientRect().top <= innerHeight * 0.29) current = section.id;
      }
      if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) current = "contact";
      setActive(current);
    }
    const scroll = () => {
      if (!frame) frame = requestAnimationFrame(mark);
    };
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("resize", scroll);
    mark();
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
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", scroll);
      window.removeEventListener("scroll", scroll);
      document.removeEventListener("keydown", close);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, []);
  useEffect(() => {
    const nav = bar.current!.querySelector("nav")!;
    const update = () => {
      const current = nav.querySelector<HTMLElement>("[aria-current]");
      nav.style.setProperty("--tab-x", (current?.offsetLeft ?? 0) + "px");
      nav.style.setProperty("--tab-w", (current?.offsetWidth ?? 0) + "px");
    };
    const sizes = new ResizeObserver(update);
    sizes.observe(nav);
    update();
    return () => sizes.disconnect();
  }, [active]);
  const label = "Display and sound settings";
  return (
    <header
      ref={bar}
      className={"topbar" + (open ? " expanded" : "")}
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
