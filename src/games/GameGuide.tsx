import { useState } from 'react';
import { ArrowLeft, BookOpen } from 'lucide-react';
import { GAME_LIST, GAMES } from '../constants/games';
import { GameThumbnail } from '../components/GameThumbnail';
import { gameGuides, guideSources, tableOnlyGames } from './gameGuides';
import { guideVideos, type GuideSeries, type GuideVideo } from './guideVideos';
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
  const video = guideVideos[selected];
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
        <div data-guide-video-first={defaultOpenVideo} className={`guide-content grid gap-6 items-start ${video?'md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]':''}`}>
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
          {video && <div id="video-anlatim" className="guide-video space-y-3 rounded-xl border border-sky-200 bg-sky-50/50 p-3.5">
            <GuidePlayer
              key={`${selected}-${defaultOpenVideo}`}
              video={video}
              game={details.label}
              defaultOpen={defaultOpenVideo}
            />
            {!defaultOpenVideo && 'id' in video && (
              <GameThumbnail gameType={selected} className="aspect-video w-full rounded-xl" />
            )}
          </div>}
        </div>
      </div>
    </section>
  );
}

function GuidePlayer({ video, game, defaultOpen }: { video: GuideVideo; game: string; defaultOpen: boolean }) {
  if ('lessons' in video) return <GuideSeriesPlayer series={video} />;
  return <YouTubeVideo video={video} title={`${game} anlatım videosu`} defaultOpen={defaultOpen} />;
}

function GuideSeriesPlayer({ series }: { series: GuideSeries }) {
  const [choice, setChoice] = useState({index:0, opened:false});
  const lesson = series.lessons[choice.index];
  return <div className="space-y-3">
    <div>
      <p className="text-xs font-bold uppercase tracking-wide text-[#781e48]">Başlangıç serisi · {series.lessons.length} ders</p>
      <h3 className="font-display text-lg font-bold text-indigo-950">Satranç Video Dersleri</h3>
      <p className="text-sm text-slate-600">Sırayla ilerle veya izlemek istediğin dersi seç.</p>
    </div>
    <ol className="grid grid-cols-1 gap-1.5 list-none m-0 p-0 sm:grid-cols-2" aria-label="Satranç video dersleri">
      {series.lessons.map((item, index) => <li key={item.id} className="min-w-0">
        <button type="button" aria-pressed={choice.index===index}
          className="flex min-h-11 w-full items-center gap-2 rounded-lg border border-[#dec8e3] bg-white px-2.5 py-2 text-left text-sm font-bold text-[#36264d] hover:bg-[#f6ebf5] aria-pressed:border-[#624675] aria-pressed:bg-[#eaddf0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#624675]"
          onClick={()=>setChoice({index,opened:true})}>
          <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-md bg-[#493561] text-xs font-bold text-white">{index+1}</span>
          <span className="min-w-0 break-words">{item.title}</span>
        </button>
      </li>)}
    </ol>
    <div className="min-w-0 rounded-lg border border-[#dec8e3] bg-white p-3">
      <p className="mb-2 text-sm text-slate-700">{lesson.description}</p>
      <YouTubeVideo key={lesson.id+String(choice.opened)} video={lesson}
        title={`${choice.index+1}. Ders: ${lesson.title}`} defaultOpen={choice.opened} />
    </div>
    <a href="/?satranc=ders" className="guide-watch-link"><BookOpen size={16} aria-hidden="true" /> Akademi’de Alıştırma Yap</a>
  </div>;
}
