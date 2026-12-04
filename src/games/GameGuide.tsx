import { useState } from 'react';
import { ArrowLeft, BookOpen, PlayCircle } from 'lucide-react';
import { GAME_LIST, GAMES } from '../constants/games';
import { GameThumbnail } from '../components/GameThumbnail';
import { gameGuides, guideSources, tableOnlyGames } from './gameGuides';
import { guideVideos, type GuideVideo } from './guideVideos';
import { primaryButton, secondaryButton } from './BoardDesk';

export type GuideGame = keyof typeof gameGuides;
const choices = GAME_LIST.flatMap(({ id }) => id === 'diger' ? [] : [id]);
const tabletop = new Set<GuideGame>(tableOnlyGames);

export function GameGuide({ selected, onSelect, onPlay, onClose }: {
  selected: GuideGame; onSelect: (game: GuideGame) => void;
  onPlay: (game: GuideGame) => void; onClose: () => void;
}) {
  const guide = gameGuides[selected];
  const details = GAMES[selected];
  const source = guideSources[selected];
  return <section id="oyun-rehberi" className="space-y-5 scroll-mt-4" aria-labelledby="guide-heading">
    <div className="zekalig-banner flex flex-wrap items-center justify-between gap-3 p-5 sm:p-8">
      <h2 id="guide-heading" tabIndex={-1} className="flex items-center gap-3 font-display text-3xl font-bold">
        <BookOpen className="size-6 shrink-0" aria-hidden="true" /> Nasıl Oynanır?
      </h2>
      <button type="button" onClick={onClose} className={`${secondaryButton} inline-flex items-center gap-2`}>
        <ArrowLeft className="size-4" aria-hidden="true" /> Oyun Salonu
      </button>
    </div>
    <div className="space-y-4 rounded-2xl border border-sky-200 bg-white p-4 sm:p-6">
      <label className="grid max-w-md gap-1 text-sm font-semibold">Rehberini açmak istediğin oyun
        <select className="w-full min-w-0 rounded-lg border border-indigo-200 bg-white px-3 py-2 text-base" value={selected}
          onChange={event => onSelect(event.target.value as GuideGame)}>
          <optgroup label="Oyun Salonu">{choices.filter(id => !tabletop.has(id)).map(id => <option key={id} value={id}>{GAMES[id].label}</option>)}</optgroup>
          <optgroup label="Masa oyunları">{choices.filter(id => tabletop.has(id)).map(id => <option key={id} value={id}>{GAMES[id].label}</option>)}</optgroup>
        </select>
      </label>
      <div className="grid gap-4 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <article className="space-y-4">
          <h3 className="font-display text-2xl font-bold text-indigo-950">{details.label}</h3>
          <p className="font-semibold text-[#781e48]">{guide.goal}</p>
          <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-slate-800 marker:font-bold marker:text-[#781e48]">
            {guide.steps.map(step => <li key={step}>{step}</li>)}
          </ol>
          <p className="rounded-lg bg-sky-50 p-3 text-sm leading-relaxed text-sky-950">{guide.tip}</p>
          <div className="flex flex-wrap items-center gap-3">
            {!tabletop.has(selected) && <button type="button" className={primaryButton} onClick={() => onPlay(selected)}>{details.label} oyna</button>}
            {source && <a href={source} target="_blank" rel="noreferrer" className="text-sm font-semibold text-sky-800 underline">Oyun kurallarının kaynağı</a>}
          </div>
        </article>
        <div className="space-y-3">
          <GameThumbnail gameType={selected} className="aspect-video w-full rounded-xl" />
          <GuidePlayer key={selected} video={guideVideos[selected]} poster={details.imagePath} game={details.label} />
        </div>
      </div>
    </div>
  </section>;
}

function GuidePlayer({ video, poster, game }: { video: GuideVideo; poster: string; game: string }) {
  const [showEmbed, setShowEmbed] = useState(false);
  if ('file' in video) {
    return <div className="space-y-1">
      <h4 className="text-sm font-semibold text-indigo-950">Yap Hamleni oynanış kaydı</h4>
      <video controls playsInline preload="none" className="aspect-video w-full rounded-xl bg-slate-950"
        poster={poster} aria-label={`${game} oynanış videosu`}>
        <source src={video.file} type="video/mp4" />
        <a href={video.file}>Oynanış kaydını aç</a>
      </video>
    </div>;
  }
  const href = `https://www.youtube.com/watch?v=${video.id}`;
  return <div className="space-y-2">
    <h4 className="text-sm font-semibold text-indigo-950">{game} anlatım videosu</h4>
    <p className="text-xs text-slate-600">{video.publisher}{video.language && ` · ${video.language}`}</p>
    {showEmbed ? <iframe title={`${game} nasıl oynanır? — ${video.publisher}`}
      className="aspect-video w-full rounded-xl bg-slate-950"
      src={`https://www.youtube-nocookie.com/embed/${video.id}?rel=0&hl=tr&playsinline=1`}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      referrerPolicy="strict-origin-when-cross-origin" allowFullScreen /> :
      <button type="button" onClick={() => setShowEmbed(true)}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#781e48] px-3 py-3 text-sm font-semibold text-white">
        <PlayCircle className="size-5 shrink-0" aria-hidden="true" /> Videoyu aç
      </button>}
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-sky-800 underline">YouTube’da izle</a>
  </div>;
}
