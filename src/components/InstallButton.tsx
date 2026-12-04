import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';

interface InstallPrompt extends Event {
  prompt(): Promise<unknown>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let pendingPrompt: InstallPrompt | null = null;
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  pendingPrompt = event as InstallPrompt;
});

export function InstallButton() {
  const [prompt, setPrompt] = useState(pendingPrompt);
  const [showHelp, setShowHelp] = useState(false);
  const [installed, setInstalled] = useState(() =>
    window.matchMedia('(display-mode: standalone)').matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
  );

  useEffect(() => {
    function onPrompt() {
      setPrompt(pendingPrompt);
    }
    function onInstalled() {
      pendingPrompt = null;
      setPrompt(null);
      setInstalled(true);
    }
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    onPrompt();
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  async function install() {
    if (!prompt) {
      setShowHelp((visible) => !visible);
      return;
    }
    pendingPrompt = null;
    setPrompt(null);
    try {
      await prompt.prompt();
      const { outcome } = await prompt.userChoice;
      setInstalled(outcome === 'accepted');
    } catch {
      setShowHelp(true);
    }
  }

  if (installed) return null;
  return (
    <div className="relative no-print">
      <button
        type="button"
        onClick={install}
        aria-label="Uygulamayı yükle"
        aria-expanded={prompt ? undefined : showHelp}
        title="Uygulamayı yükle"
        className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-indigo-200 bg-white px-3.5 py-2 text-sm font-semibold leading-none text-indigo-950 hover:bg-indigo-50 cursor-pointer transition-colors"
      >
        <Download className="size-4 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">Yükle</span>
      </button>
      {showHelp && (
        <div className="absolute right-0 top-full z-50 mt-2 w-56 rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-700 shadow-lg">
          iPhone’da Safari’nin Paylaş menüsünden <strong>Ana Ekrana Ekle</strong> seçeneğini kullanın. Android’de veya bilgisayarda tarayıcı menüsünden <strong>Uygulamayı yükle</strong> seçeneğini arayın.
        </div>
      )}
    </div>
  );
}
