import { lazy, Suspense, useEffect } from "react";
import { arcadeGames } from "../../data/arcade";
import { navigate } from "../../hooks/useHashRoute";
import { assetPath } from "../../utils/assetPath";
import { SectionDivider } from "../SectionDivider/SectionDivider";
import { GamePlayer } from "./GamePlayer";
import "./Arcade.css";

// The Perl game pulls in a terminal, a code editor and a WebAssembly Perl:
// load it only when someone opens it.
const OutpostGame = lazy(() => import("../../arcade/outpost/OutpostGame").then((m) => ({ default: m.OutpostGame })));

/** Renders `code` spans inside a short text. */
function Inline({ text }: { text: string }) {
  return (
    <>
      {text.split(/(`[^`]+`)/).map((part, i) =>
        part.startsWith("`") ? <code key={i}>{part.slice(1, -1)}</code> : <span key={i}>{part}</span>,
      )}
    </>
  );
}

interface ArcadeProps {
  /** Id of the game being played, if any (from the route #/arcade/<id>). */
  playing?: string;
}

export function Arcade({ playing }: ArcadeProps) {
  const game = arcadeGames.find((g) => g.id === playing);

  useEffect(() => {
    if (!game) window.scrollTo({ top: 0 });
  }, [game]);

  return (
    <section id="arcade" className="arcade container" aria-labelledby="arcade-heading">
      <SectionDivider index="05" label="ARCADE" />
      <header className="arcade__intro">
        <h1 id="arcade-heading" className="section-heading">
          Arcade
        </h1>
        <p className="arcade__lede">
          Two games I built, running entirely in your browser. Nothing to install, and there's no server
          behind them: the original Python and Perl programs run as WebAssembly.
        </p>
      </header>

      <div className="arcade__list">
        {arcadeGames.map((g) => (
          <article key={g.id} className="arcade-card">
            <button
              type="button"
              className="arcade-card__cover"
              onClick={() => navigate(`/arcade/${g.id}`)}
              aria-label={`Play ${g.title}`}
            >
              <img src={assetPath(g.cover)} alt="" loading="lazy" />
              <span className="arcade-card__play" aria-hidden="true">
                ▶ Play
              </span>
            </button>
            <div className="arcade-card__body">
              <h2 className="arcade-card__title">{g.title}</h2>
              <p className="arcade-card__tagline">{g.tagline}</p>
              <ul className="arcade-card__skills" aria-label="Built with">
                {g.skills.map((s) => (
                  <li key={s} className="arcade-card__skill">
                    {s}
                  </li>
                ))}
              </ul>
              <p className="arcade-card__description">{g.description}</p>
              <ul className="arcade-card__howto">
                {g.howTo.map((h) => (
                  <li key={h}>
                    <Inline text={h} />
                  </li>
                ))}
              </ul>
              <p className="arcade-card__tech">{g.tech}</p>
              <div className="arcade-card__meta">
                <button type="button" className="arcade-card__button" onClick={() => navigate(`/arcade/${g.id}`)}>
                  Play {g.title}
                </button>
                <span className="arcade-card__best">Best on: {g.bestOn}</span>
              </div>
            </div>
          </article>
        ))}
      </div>

      {game && (
        <GamePlayer game={game} onClose={() => navigate("/arcade")}>
          {game.src ? undefined : (
            <Suspense fallback={<div className="game-player__loading">Loading…</div>}>
              {game.id === "outpost" && <OutpostGame />}
            </Suspense>
          )}
        </GamePlayer>
      )}
    </section>
  );
}
