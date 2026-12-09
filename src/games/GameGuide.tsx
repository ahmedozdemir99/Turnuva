import { ArrowLeft, BookOpen, ExternalLink, PlayCircle } from 'lucide-react';
import { GAME_LIST, GAMES } from '../constants/games';
import { GameThumbnail } from '../components/GameThumbnail';
import { gameGuides, guideSources, tableOnlyGames } from './gameGuides';
import { guideVideos, type GuideVideo } from './guideVideos';
import { primaryButton, secondaryButton } from './BoardDesk';
import { YouTubeVideo } from './YouTubeVideo';

export type GuideGame = keyof typeof gameGuides;
const choices = GAME_LIST.flatMap(({ id }) => id === 'diger' ? [] : [id]);
const tabletop = new Set<GuideGame>(tableOnlyGames);

export function GameGuide({ selected, defaultOpenVideo = false, onSelect, onPlay, onClose }: {
  selected: GuideGame;
  defaultOpenVideo?: boolean;
  onSelect: (game: GuideGame) => void;
  onPlay: (game: GuideGame) => void;
  onClose: () => void;
}) {
  const guide = gameGuides[selected];
  const details = GAMES[selected];
  const source = guideSources[selected];
  return (
    <section id="oyun-rehberi" className="space-y-5 scroll-mt-4" aria-labelledby="guide-heading">
      <div className="zekalig-banner flex flex-wrap items-center justify-between gap-3 p-5 sm:p-8">
        <h2 id="guide-heading" tabIndex={-1} className="flex items-center gap-3 font-display text-3xl font-bold">
          <BookOpen className="size-6 shrink-0" aria-hidden="true" /> Nasıl Oynanır?
        </h2>
        <button type="button" onClick={onClose} className={`${secondaryButton} w-full sm:w-auto`}>
          <ArrowLeft className="size-4 shrink-0" aria-hidden="true" /> Oyun Salonuna Dön
        </button>
      </div>
      <div className="space-y-5 rounded-2xl border border-sky-200 bg-white p-4 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
          <label className="grid w-full max-w-md gap-1 text-sm font-semibold text-slate-800">
            Rehberini açmak istediğin oyun
            <select
              className="min-h-10 w-full min-w-0 rounded-lg border border-sky-200 bg-white px-3 py-2 text-sm font-normal"
              value={selected}
              onChange={event => onSelect(event.target.value as GuideGame)}
            >
              <optgroup label="Tarayıcıda oynanabilen oyunlar">{choices.filter(id => !tabletop.has(id)).map(id => <option key={id} value={id}>{GAMES[id].label}</option>)}</optgroup>
              <optgroup label="Fiziksel masa oyunları · Yalnızca rehber">{choices.filter(id => tabletop.has(id)).map(id => <option key={id} value={id}>{GAMES[id].label}</option>)}</optgroup>
            </select>
          </label>
          {tabletop.has(selected) && <p className="guide-physical-label">Fiziksel masa oyunu · Tarayıcıda oynanmaz</p>}
          {!tabletop.has(selected) && (
            <button type="button" className={`${primaryButton} w-full sm:w-auto`} onClick={() => onPlay(selected)}>
              {details.label} Oyna
            </button>
          )}
        </div>
        <div data-guide-video-first={defaultOpenVideo} className="guide-content grid gap-6 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] items-start">
          <article className="guide-written space-y-4">
            <h3 className="font-display text-2xl font-bold text-indigo-950">{details.label}</h3>
            <p className="font-semibold text-[#781e48]">{guide.goal}</p>
            <ol className="list-decimal space-y-2.5 pl-5 text-sm leading-relaxed text-slate-800 marker:font-bold marker:text-[#781e48]">
              {guide.steps.map(step => <li key={step}>{step}</li>)}
            </ol>
            <p className="rounded-lg border border-sky-200 bg-sky-50 p-3.5 text-sm leading-relaxed text-sky-950">{guide.tip}</p>
            {source && (
              <a href={source} target="_blank" rel="noreferrer" className="inline-block text-sm font-semibold text-sky-800 underline">
                Oyun kurallarının kaynağı
              </a>
            )}
          </article>
          <div id="video-anlatim" className="guide-video space-y-3 rounded-xl border border-sky-200 bg-sky-50/50 p-3.5">
            <GuidePlayer
              key={`${selected}-${defaultOpenVideo}`}
              video={guideVideos[selected]}
              poster={details.imagePath}
              game={details.label}
              defaultOpen={defaultOpenVideo}
            />
            {!defaultOpenVideo && !('file' in guideVideos[selected]) && (
              <GameThumbnail gameType={selected} className="aspect-video w-full rounded-xl" />
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function GuidePlayer({ video, poster, game, defaultOpen }: {
  video: GuideVideo;
  poster: string;
  game: string;
  defaultOpen: boolean;
}) {
  if ('file' in video) {
    return (
      <div className="space-y-2">
        <h4 className="flex items-center gap-1.5 text-sm font-semibold text-indigo-950">
          <PlayCircle className="size-4 text-sky-700" aria-hidden="true" /> Gerçek oyun ekranı kaydı
        </h4>
        <video
          controls
          playsInline
          preload={defaultOpen ? 'metadata' : 'none'}
          className="mx-auto h-auto w-full max-w-[33rem] rounded-xl bg-slate-950"
          width={640}
          height={728}
          poster={poster}
          aria-label={`${game} oynanış videosu`}
        >
          <source src={video.file} type="video/mp4" />
          <a href={video.file}>Oynanış kaydını aç</a>
        </video>
        <p className="text-xs text-slate-600">Oyun içinden kaydedildi; adımlar videoda Türkçe yazıyla gösteriliyor.</p>
        <a href={video.file} target="_blank" rel="noopener noreferrer" className="guide-watch-link"><ExternalLink size={15} aria-hidden="true"/> Videoyu doğrudan aç</a>
      </div>
    );
  }
  return <YouTubeVideo video={video} title={`${game} anlatım videosu`} defaultOpen={defaultOpen} />;
}
