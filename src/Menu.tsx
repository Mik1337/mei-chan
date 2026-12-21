import { useEffect, useState } from "react";
import "./menu.css";

const CONTROLS: { keys: string[]; label: string }[] = [
  { keys: ["W", "A", "S", "D"], label: "Move" },
  { keys: ["Shift"], label: "Sprint" },
  { keys: ["Space"], label: "Jump" },
  { keys: ["C"], label: "Crouch" },
  { keys: ["Mouse"], label: "Look" },
  { keys: ["Scroll"], label: "Zoom" },
];

export function Menu() {
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    const onChange = () => setLocked(document.pointerLockElement instanceof HTMLCanvasElement);
    document.addEventListener("pointerlockchange", onChange);
    return () => document.removeEventListener("pointerlockchange", onChange);
  }, []);

  return (
    <aside className="controls" aria-label="Controls">
      <h2 className="controls-title">Controls</h2>
      <ul className="controls-list">
        {CONTROLS.map(({ keys, label }) => (
          <li key={label}>
            <span className="controls-label">{label}</span>
            <span className="controls-keys">
              {keys.map((k) => (
                <kbd key={k}>{k}</kbd>
              ))}
            </span>
          </li>
        ))}
      </ul>
      <p className="controls-status" data-locked={locked}>
        <span className="controls-dot" />
        {locked ? (
          <>
            Mouse locked · <kbd>Esc</kbd> to unlock
          </>
        ) : (
          "Click the game to lock mouse"
        )}
      </p>
    </aside>
  );
}
