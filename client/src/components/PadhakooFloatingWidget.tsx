import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ExternalLink, Minimize2, Play } from 'lucide-react';
import { BIRD_CUTOUT_IMAGES, FIRE_ICON_IMAGES, resolveFireTier } from '@shared/notifications';
import { useApp } from '@/context/AppContext';
import { FireIcon3D } from './FireIcon3D';
import { PadhakooAnimatedBird } from './PadhakooAnimatedBird';

interface DocumentPiPWindow {
  document: Document;
  addEventListener: (type: string, cb: () => void) => void;
  close: () => void;
}

interface DocumentPiP {
  requestWindow: (opts: { width: number; height: number }) => Promise<DocumentPiPWindow>;
}

/**
 * Opens a standalone floating mini-widget window with the transparent no-background
 * Padhakoo bird + live 3D/4D streak flame so students can pin it over PDFs/videos.
 */
export async function launchPopoutWidget(params: {
  streak: number;
  todayMinutes: number;
  goalMinutes: number;
  fireTier: 'idle' | 'lit' | 'super' | 'risk';
  bird: 'wave' | 'dramatic' | 'party' | 'sleepy';
}): Promise<boolean> {
  const origin = window.location.origin;
  const birdUrl = `${origin}${BIRD_CUTOUT_IMAGES[params.bird]}`;
  const fireUrl = `${origin}${FIRE_ICON_IMAGES[params.fireTier]}`;
  const timerUrl = `${origin}/timer`;

  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>Padhakoo Widget</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; font-family: system-ui, -apple-system, sans-serif; }
  body {
    background: linear-gradient(145deg, #E6F4EC 0%, #FAFBF7 55%, #FFF4E0 100%);
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 12px;
    overflow: hidden;
  }
  .card {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    background: rgba(255,255,255,0.82);
    backdrop-filter: blur(12px);
    border: 1.5px solid rgba(255,255,255,0.95);
    border-radius: 22px;
    padding: 10px 14px 10px 8px;
    box-shadow: 0 12px 30px rgba(31,42,36,0.14);
  }
  @keyframes bob { 0%,100% { transform: translateY(0) rotate(-2deg); } 50% { transform: translateY(-6px) rotate(3deg); } }
  @keyframes flick { 0%,100% { transform: scale(1); } 50% { transform: scale(1.1); } }
  .bird { width: 78px; height: 78px; object-fit: contain; animation: bob 2.8s ease-in-out infinite; filter: drop-shadow(0 8px 12px rgba(31,42,36,0.2)); flex-shrink: 0; }
  .info { flex: 1; min-width: 0; }
  .streak { display: inline-flex; align-items: center; gap: 4px; font-weight: 900; font-size: 20px; color: #1F2A24; }
  .fire { width: 28px; height: 28px; object-fit: contain; animation: flick 1.8s ease-in-out infinite; }
  .meta { font-size: 12px; font-weight: 700; color: #5F6B63; margin-top: 2px; }
  .btn {
    display: inline-block; margin-top: 7px; padding: 6px 12px; border-radius: 10px;
    background: #227A52; color: #fff; font-size: 12px; font-weight: 800; text-decoration: none;
  }
</style>
</head>
<body>
  <div class="card">
    <img class="bird" src="${birdUrl}" alt="Padhakoo" />
    <div class="info">
      <div class="streak"><img class="fire" src="${fireUrl}" alt="" /><span>${params.streak} day streak</span></div>
      <div class="meta">${params.todayMinutes} / ${params.goalMinutes} min today</div>
      <a class="btn" href="${timerUrl}" target="_blank" rel="noopener">Start Focus</a>
    </div>
  </div>
</body>
</html>`;

  const docPiP = (window as Window & { documentPictureInPicture?: DocumentPiP }).documentPictureInPicture;
  if (docPiP) {
    try {
      const pipWin = await docPiP.requestWindow({ width: 320, height: 150 });
      pipWin.document.open();
      pipWin.document.write(html);
      pipWin.document.close();
      return true;
    } catch {
      // Fallback below
    }
  }

  const popup = window.open(
    '',
    'padhakoo-widget',
    'width=320,height=165,menubar=no,toolbar=no,location=no,status=no,resizable=yes'
  );
  if (!popup) return false;
  popup.document.open();
  popup.document.write(html);
  popup.document.close();
  return true;
}

/**
 * Floating transparent-background Padhakoo bird mini-widget inside the app.
 * Toggleable in Settings -> Home & Floating Widget.
 */
export function PadhakooFloatingWidget() {
  const navigate = useNavigate();
  const location = useLocation();
  const { data, stats, selectTechnique, showToast } = useApp();
  const [collapsed, setCollapsed] = useState(false);

  const widgetEnabled = data.settings.widgetEnabled ?? true;
  if (!widgetEnabled) return null;
  // Hide on Timer page so focus sessions stay calm & distraction-free
  if (location.pathname === '/timer') return null;

  const { streak, status } = stats.streak;
  const fireTier = resolveFireTier(streak, status, stats.todayBonusMinutes > 0);
  const bird =
    fireTier === 'risk'
      ? 'dramatic'
      : fireTier === 'super' || status === 'done_today'
        ? 'party'
        : 'wave';
  const anim =
    fireTier === 'risk'
      ? 'wiggle'
      : fireTier === 'super' || status === 'done_today'
        ? 'bounce'
        : 'peek';

  const handlePopout = async () => {
    const ok = await launchPopoutWidget({
      streak,
      todayMinutes: stats.todayMinutes,
      goalMinutes: stats.dailyGoalMinutes,
      fireTier,
      bird,
    });
    if (!ok) {
      showToast('Pop-up blocked — allow pop-ups to open the desktop floating widget.');
    }
  };

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={() => setCollapsed(false)}
        aria-label="Open Padhakoo floating widget"
        title="Open Padhakoo widget"
        className="fixed bottom-20 md:bottom-5 right-4 md:right-5 z-30 w-16 h-16 flex items-end justify-center cursor-pointer transition-transform hover:scale-110 active:scale-95"
      >
        <PadhakooAnimatedBird bird={bird} animation={anim} size={64} withShadow />
        <span className="absolute top-0 right-0">
          <FireIcon3D tier={fireTier} size={22} />
        </span>
      </button>
    );
  }

  return (
    <aside
      aria-label="Padhakoo floating streak widget"
      className="hidden sm:flex fixed bottom-5 right-5 z-30 items-end gap-2 animate-gentle-in"
    >
      <div className="relative flex items-center gap-3 rounded-[22px] bg-white/88 backdrop-blur-xl border border-white shadow-[0_14px_38px_rgba(31,42,36,0.16)] pl-2 pr-3.5 py-2.5 max-w-[270px]">
        {/* Transparent no-background bird popping ABOVE the glass card */}
        <div className="-mt-11 -ml-1 shrink-0 pointer-events-none">
          <PadhakooAnimatedBird bird={bird} animation={anim} size={78} withShadow={false} />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <FireIcon3D tier={fireTier} size={24} withSparks={fireTier === 'super' || fireTier === 'risk'} />
            <span className="text-sm font-extrabold text-[#1F2A24] tabular-nums">
              {streak}d streak
            </span>
          </div>
          <p className="text-[11px] font-bold text-[#5F6B63] tabular-nums mt-0.5">
            {stats.todayMinutes}/{stats.dailyGoalMinutes} min today
          </p>
          <div className="mt-2 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                selectTechnique('pomodoro');
                navigate('/timer');
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-[#227A52] text-white px-2.5 py-1 text-[11px] font-extrabold hover:bg-[#1B6443] cursor-pointer"
            >
              <Play className="w-3 h-3 fill-current" />
              <span>Focus</span>
            </button>
            <button
              type="button"
              onClick={() => void handlePopout()}
              title="Pop out floating window"
              aria-label="Pop out floating widget window"
              className="w-7 h-7 inline-flex items-center justify-center rounded-lg bg-[#F1F5F2] text-[#5F6B63] hover:text-[#1F2A24] cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              title="Minimize widget"
              aria-label="Minimize Padhakoo widget"
              className="w-7 h-7 inline-flex items-center justify-center rounded-lg bg-[#F1F5F2] text-[#5F6B63] hover:text-[#1F2A24] cursor-pointer"
            >
              <Minimize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
