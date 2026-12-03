import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ArcadeGame } from "../../types";
import { assetPath } from "../../utils/assetPath";

interface GamePlayerProps {
  game: ArcadeGame;
  onClose: () => void;
  /** Built-in games render here; iframe games use game.src instead. */
  children?: ReactNode;
}

/** Full-window player for one arcade game. */
export function GamePlayer({ game, onClose, children }: GamePlayerProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  // Iframe games post "<id>:ready" once their runtime has loaded.
  const [ready, setReady] = useState(!game.src);
  const [slow, setSlow] = useState(false);

  // Lock page scrolling behind the player.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Embedded games can ask to close (Choppy Waters' "Exit" button).
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frameRef.current?.contentWindow || typeof e.data !== "string") return;
      if (e.data.endsWith(":quit")) onClose();
      if (e.data.endsWith(":ready")) {
        setReady(true);
        frameRef.current?.focus();
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [onClose]);

  // Don't hide the game forever if the ready message never arrives.
  useEffect(() => {
    if (ready) return;
    const slowTimer = setTimeout(() => setSlow(true), 30000);
    const giveUp = setTimeout(() => setReady(true), 120000);
    return () => {
      clearTimeout(slowTimer);
      clearTimeout(giveUp);
    };
  }, [ready]);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void rootRef.current?.requestFullscreen?.();
  };

  return (
    <div ref={rootRef} className="game-player" role="dialog" aria-modal="true" aria-label={game.title}>
      <div className="game-player__bar">
        <button type="button" className="game-player__back" onClick={onClose}>
          ← Arcade
        </button>
        <span className="game-player__title">
          {game.title}
          <span className="game-player__tagline"> · {game.tagline}</span>
        </span>
        <button type="button" className="game-player__fs" onClick={toggleFullscreen}>
          Fullscreen
        </button>
      </div>
      <div className="game-player__stage">
        {game.src ? (
          <iframe
            ref={frameRef}
            className="game-player__frame"
            src={assetPath(game.src)}
            title={game.title}
            allow="fullscreen; autoplay; gamepad"
            onLoad={() => frameRef.current?.focus()}
          />
        ) : (
          children
        )}
        {game.src && !ready && (
          <div className="game-player__loader" role="status">
            <div className="game-player__spinner" aria-hidden="true" />
            <p>Loading {game.title}…</p>
            {game.loadingNote && <p className="game-player__note">{game.loadingNote}</p>}
            {slow && (
              <p className="game-player__note">
                Still loading. On a slow connection the first visit can take a minute.{" "}
                <button type="button" className="game-player__skip" onClick={() => setReady(true)}>
                  Show the game anyway
                </button>
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
