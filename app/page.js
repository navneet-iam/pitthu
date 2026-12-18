import '@fontsource/cinzel/latin-500.css'
import '@fontsource/manrope/latin-700.css'
import { ArrowDown, ArrowDownRight, ArrowUp, Play, Users } from 'lucide-react'
import { games } from '../portal/catalog'
import Cinematic from '../portal/Cinematic'
import Sound from '../portal/Sound'
import './portal.css'

function Brand() {
  return (
    <a className="np-brand" href="#top" aria-label="NavtronPlay home">
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <path
          fill="currentColor"
          d="M8 12h11l26 27V12h10v41H45L19 26v27H8zm17 0h11l5 6v11zm-2 23 17 18H29l-6-7z"
        />
      </svg>
      <span>
        Navtron<b>Play</b>
      </span>
    </a>
  )
}
function Cover({ game }) {
  const playable = game.status === 'playable'
  const Container = playable ? 'a' : 'article'
  return (
    <Container className="np-cover" href={playable ? game.route : undefined}>
      <picture>
        <source media="(max-width: 450px) and (prefers-reduced-data: reduce)" srcSet={game.thumbnail} />
        <img src={game.artwork} loading="lazy" alt="" />
      </picture>
      <div>
        <div className="np-meta">
          {game.genre} <i /> <Users size={15} /> {game.players}
        </div>
        <h3>
          {game.title}
          <span>{game.subtitle}</span>
        </h3>
        <p>{game.description}</p>
        <span className="np-action">
          {playable ? (
            <>
              <Play fill="currentColor" size={15} /> Play now
            </>
          ) : (
            'Coming soon'
          )}
        </span>
      </div>
    </Container>
  )
}
export default function Portal() {
  return (
    <div className="np" id="top">
      <div className="np-top">
        <Brand />
        <Sound />
      </div>
      <section className="np-hero" aria-label="NavtronPlay opening" data-phase="intro">
        <Cinematic />
        <div className="np-heading">
          <div className="np-rule">
            <i /> <span /> <i />
          </div>
          <h1>
            Worlds
            <br />
            <em>Awaken</em>
          </h1>
          <a href="#games" className="np-action">
            Explore games <ArrowDownRight size={18} />
          </a>
        </div>
        <a className="np-scroll" href="#games" aria-label="Scroll to game library">
          <ArrowDown size={18} />
        </a>
      </section>
      <section className="np-library" id="games" aria-labelledby="library-title">
        <div className="np-inner">
          <div className="np-section">
            <h2 id="library-title">Game library</h2>
            <span />
            <i />
          </div>
          <div className="np-grid">
            {games.map((game) => (
              <Cover key={game.id} game={game} />
            ))}
          </div>
          <div className="np-end">
            <Brand />
            <a href="#top">
              Back to top <ArrowUp size={15} />
            </a>
          </div>
        </div>
      </section>
    </div>
  )
}
