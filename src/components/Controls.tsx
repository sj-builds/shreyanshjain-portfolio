import { useEffect, useState, useRef } from "react";
import { Activity, Check, Orbit, Smartphone, Volume2, VolumeX, X } from "lucide-react";
import { dismissDialog } from "@/lib/dialog";
import { useOfflineCopy, useOnline, prepareOfflineCopy } from "@/lib/offline";
const palettes = ["Aurora", "Mars", "Tokyo"];
import { effectsLevel, adjustEffects } from "@/lib/effects";
type Props = {
  close: () => void;
  theme: string;
  setTheme: (theme: string) => void;
  sound: boolean;
  setSound: () => void;
  getVolume: () => number;
  setVolume: (v: number) => void;
  audioError: boolean;
  motion: boolean;
  toggle: () => void;
  haptics: boolean;
  setHaptics: (v: boolean) => void;
};
function MusicLevel({
  getVolume,
  setVolume,
  label,
}: Pick<Props, "getVolume" | "setVolume"> & { label: string }) {
  const [level, setLevel] = useState(getVolume);
  return (
    <label className="music-level">
      {label}
      <input
        type="range"
        min={0}
        max={100}
        aria-label={label + " volume"}
        aria-valuetext={level + "%"}
        value={level}
        onChange={(e) => {
          const next = e.currentTarget.valueAsNumber;
          setLevel(next);
          setVolume(next);
        }}
      />
      <span>{level}%</span>
    </label>
  );
}

function OfflineStatus() {
  const state = useOfflineCopy();
  const online = useOnline();
  const labels = {
    ready: "Available offline",
    reopen: "Close all portfolio tabs and reopen to finish the offline update.",
    preparing: "Preparing offline copy…",
    incomplete: "Offline copy incomplete",
    unavailable: "Offline storage unavailable",
  };
  return (
    <div className="offline-copy" role="status">
      <span data-ready={state === "ready"}>{labels[state]}</span>
      {state === "incomplete" && online && (
        <button type="button" onClick={() => void prepareOfflineCopy()}>
          Retry
        </button>
      )}
    </div>
  );
}

export function Controls(props: Props) {
  const { close, motion, toggle, theme, setTheme, sound, setSound, haptics, setHaptics } = props;
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    if (matchMedia("(pointer:fine)").matches)
      dialog.querySelector("input")?.focus({ preventScroll: true });
    return () => dialog.close();
  }, []);
  const dismiss = () => dismissDialog(ref.current, close);
  return (
    <dialog
      ref={ref}
      className="panel"
      aria-labelledby="controls-label"
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
      onClick={(e) => {
        if (e.target === ref.current) dismiss();
      }}
    >
      <div className="panel-inner">
        <button className="dismiss" aria-label="Close" onClick={dismiss}>
          <X size={20} />
        </button>
        <h3 id="controls-label">
          <Orbit size={25} />
          Settings
        </h3>
        <>
          <p>Choose a theme</p>
          <div className="palettes">
            {palettes.map((t) => (
              <button key={t} aria-pressed={theme === t} onClick={() => setTheme(t)}>
                <i />
                {t}
                {theme === t && <Check size={16} />}
              </button>
            ))}
          </div>
          <button className="setting" role="switch" aria-checked={motion} onClick={toggle}>
            <Activity />
            Motion <i />
          </button>
          <button
            className="setting"
            role="switch"
            aria-checked={sound}
            aria-label="Master sound"
            onClick={setSound}
          >
            {sound ? <Volume2 /> : <VolumeX />}
            <span className="track-title">
              Sound<small>Blue Hour in Orbit</small>
            </span>
            <i />
          </button>
          {props.audioError && <p role="status">Music unavailable. Tap Sound to retry.</p>}
          <MusicLevel label="Effects" getVolume={effectsLevel} setVolume={adjustEffects} />
          <MusicLevel label="Music" getVolume={props.getVolume} setVolume={props.setVolume} />
          <OfflineStatus />
          {"vibrate" in navigator && (
            <button
              className="setting"
              role="switch"
              aria-checked={haptics}
              onClick={() => setHaptics(!haptics)}
            >
              <Smartphone />
              Touch feedback <i />
            </button>
          )}
        </>
      </div>
    </dialog>
  );
}
