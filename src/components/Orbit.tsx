import { useEffect, useRef } from "react";
import { Hand } from "lucide-react";
import { camera, type State } from "@/lib/camera";
export function Orbit({ state, change }: { state: State; change: (i: number) => void }) {
  const el = useRef<HTMLDivElement>(null),
    current = useRef(state),
    ref = useRef<ReturnType<typeof camera> | null>(null);
  useEffect(() => {
    current.current = state;
    ref.current?.refresh();
  }, [state]);
  useEffect(() => {
    const instance = camera(el.current!, () => current.current, change);
    ref.current = instance;
    return () => {
      instance.close();
      ref.current = null;
    };
  }, [change]);
  const wave = () => window.dispatchEvent(new Event("sj-wave"));
  return (
    <div ref={el} className="world">
      <div className="tour-sky" />
      <div className="nebula" aria-hidden="true" />
      <div className="sunrise" aria-hidden="true" />
      <div className="deck" aria-hidden="true">
        <div />
        <i />
      </div>
      <div className="suit-poster" aria-hidden="true">
        <img src="/orbit/pilot.webp" width="1248" height="1248" alt="" />
      </div>
      <canvas className="camera" aria-hidden="true" />
      <i hidden className="spark" />
      <button className="greet" onFocus={wave} onMouseEnter={wave} onClick={wave}>
        <Hand size={16} /> Say hello
      </button>
    </div>
  );
}
