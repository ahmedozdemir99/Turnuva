import { useState } from 'react';
import { PlayCircle } from 'lucide-react';

export type YouTubeSource = {
  id: string;
  publisher: string;
  language?: 'İngilizce';
};

export function YouTubeVideo({ video, title }: { video: YouTubeSource; title: string }) {
  const [isOpen, setOpen] = useState(false);
  const watchUrl = `https://www.youtube.com/watch?v=${video.id}`;
  return <div className="space-y-2">
    <h4 className="text-sm font-semibold text-indigo-950">{title}</h4>
    <p className="text-xs text-slate-600">{video.publisher}{video.language && ` · ${video.language}`}</p>
    {isOpen && <iframe title={`${title} · ${video.publisher}`}
      className="aspect-video w-full rounded-xl bg-slate-950"
      src={`https://www.youtube-nocookie.com/embed/${video.id}?rel=0&hl=tr&playsinline=1`}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />}
    <button type="button" onClick={() => setOpen(!isOpen)} aria-expanded={isOpen}
      className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#781e48] px-3 py-3 text-sm font-semibold text-white">
      <PlayCircle className="size-5 shrink-0" aria-hidden="true" /> {isOpen ? 'Videoyu kapat' : 'Videoyu aç'}
    </button>
    <a href={watchUrl} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-sky-800 underline">YouTube’da izle</a>
  </div>;
}
