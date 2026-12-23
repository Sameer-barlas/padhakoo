import { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    setIsInstalled(standalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handlePrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handlePrompt);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handlePrompt);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
    }
  };

  if (isInstalled) {
    return (
      <p className="text-sm text-[#227A52] font-semibold">
        Padhakoo is installed on this device.
      </p>
    );
  }

  if (deferredPrompt) {
    return (
      <button
        type="button"
        onClick={() => void handleInstall()}
        className={`inline-flex items-center justify-center gap-2 rounded-xl bg-[#227A52] text-white font-semibold hover:bg-[#1B6443] transition-colors cursor-pointer min-h-[44px] ${
          compact ? 'px-4 py-2 text-sm' : 'px-5 py-2.5 text-sm'
        }`}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>Install app</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#E6F4EC] text-[#227A52] font-semibold px-4 py-2.5 text-sm hover:bg-[#d7ecdf] transition-colors cursor-pointer min-h-[44px]"
        >
          <Share className="w-4 h-4 shrink-0" />
          <span>How to install on iPhone</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
          >
            <div className="card-surface w-full max-w-sm p-6 relative animate-gentle-in">
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Close install instructions"
                className="absolute right-4 top-4 w-9 h-9 inline-flex items-center justify-center rounded-lg text-[#5F6B63] hover:bg-[#E6F4EC] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <h3 id="ios-install-title" className="text-lg font-bold text-[#1F2A24]">
                Add to Home Screen
              </h3>
              <ol className="mt-3 space-y-2.5 text-sm text-[#5F6B63] list-decimal list-inside leading-relaxed">
                <li>
                  Tap the <strong className="text-[#1F2A24]">Share</strong> button in Safari&apos;s toolbar.
                </li>
                <li>
                  Scroll down and choose <strong className="text-[#1F2A24]">Add to Home Screen</strong>.
                </li>
                <li>
                  Tap <strong className="text-[#1F2A24]">Add</strong>. Notifications on iPhone work only after adding it here.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-[#227A52] text-white font-semibold text-sm hover:bg-[#1B6443] transition-colors cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <p className="text-sm text-[#5F6B63] leading-relaxed">
      Open this page in Chrome, Edge, or Safari and choose &ldquo;Install app&rdquo; or &ldquo;Add to Home Screen&rdquo; from your browser menu to use Padhakoo like a native app.
    </p>
  );
}
