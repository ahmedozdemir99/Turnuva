import { useState } from 'react';
import { ExternalLink, PlayCircle, X } from 'lucide-react';

export type YouTubeSource = {
  id: string;
  publisher: string;
  language?: 'İngilizce';
};

export function YouTubeVideo({ video, title, defaultOpen = false }: {
  video: YouTubeSource;
  title: string;
  defaultOpen?: boolean;
}) {
  const [isOpen, setOpen] = useState(defaultOpen);
  const watchUrl = `https://www.youtube.com/watch?v=${video.id}`;
  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-indigo-950">{title}</h4>
          <p className="text-xs text-slate-600">{video.publisher}{video.language && ` · ${video.language}`}</p>
        </div>
        <a
          href={watchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs font-semibold text-sky-800 hover:text-sky-950 underline whitespace-nowrap"
        >
          YouTube’da izle <ExternalLink className="size-3" aria-hidden="true" />
        </a>
      </div>
      {isOpen && (
        <iframe
          title={`${title} · ${video.publisher}`}
          className="aspect-video w-full rounded-xl bg-slate-950 shadow-sm"
          src={`https://www.youtube-nocookie.com/embed/${video.id}?rel=0&hl=tr&playsinline=1&autoplay=${defaultOpen ? 1 : 0}`}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      )}
      <button
        type="button"
        onClick={() => setOpen(!isOpen)}
        aria-expanded={isOpen}
        className="flex min-h-10 w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-sky-300 bg-sky-100 px-3.5 py-2 text-sm font-semibold leading-none text-sky-950 hover:bg-sky-200 transition-colors cursor-pointer"
      >
        {isOpen ? (
          <>
            <X className="size-4 shrink-0" aria-hidden="true" /> Videoyu kapat
          </>
        ) : (
          <>
            <PlayCircle className="size-5 shrink-0" aria-hidden="true" /> Videoyu hemen aç
          </>
        )}
      </button>
    </div>
  );
}
