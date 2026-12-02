import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Download, CheckCircle2, Copy, Check, Smartphone } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function InstallAppPage() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [copied, setCopied] = useState(false);

  const appUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/` : '/';

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(display-mode: standalone)').matches
    ) {
      setIsInstalled(true);
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
    }
    setDeferredPrompt(null);
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be unavailable on non-HTTPS origins
    }
  };

  return (
    <div className="space-y-5 max-w-lg mx-auto">
      <div className="rounded-3xl bg-[#E3EAE5] p-6 shadow-[8px_8px_16px_#B5C2BA,-8px_-8px_16px_#FFFFFF] text-center space-y-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#D7E1DB] text-[#0F6B53] text-xs font-bold">
          <Smartphone className="w-4 h-4" aria-hidden="true" />
          <span>Pasang di HP Warga</span>
        </div>

        <h1 className="text-xl font-bold text-[#1F2D27]">
          Pasang Aplikasi ZeroMikro
        </h1>
        <p className="text-sm text-[#4F6158] leading-relaxed">
          Pindai kode QR di bawah ini saat pertemuan RT agar warga bisa langsung
          membuka dan memasang ZeroMikro di layar utama HP.
        </p>

        <div className="inline-flex p-4 rounded-2xl bg-white shadow-inner">
          <QRCodeSVG
            value={appUrl}
            size={196}
            bgColor="#FFFFFF"
            fgColor="#1F2D27"
            level="M"
            title="QR Code ZeroMikro"
          />
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-2 pt-1">
          <code className="text-xs px-3 py-2 rounded-xl bg-[#D7E1DB] text-[#1F2D27] break-all">
            {appUrl}
          </code>
          <button
            type="button"
            onClick={handleCopyUrl}
            className="min-h-[48px] px-4 rounded-xl bg-[#E3EAE5] text-[#0F6B53] text-sm font-semibold shadow-[4px_4px_8px_#B5C2BA,-4px_-4px_8px_#FFFFFF] inline-flex items-center gap-1.5 hover:bg-[#D7E1DB]"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>Tersalin</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" aria-hidden="true" />
                <span>Salin Tautan</span>
              </>
            )}
          </button>
        </div>

        <div className="pt-2">
          {isInstalled ? (
            <div className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#D7E1DB] text-[#0F6B53] font-semibold text-sm">
              <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
              <span>ZeroMikro sudah terpasang di perangkat ini</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleInstall}
              disabled={!deferredPrompt}
              className={[
                'w-full min-h-[48px] px-6 py-3 rounded-2xl font-bold text-base inline-flex items-center justify-center gap-2 transition-colors',
                deferredPrompt
                  ? 'bg-[#0F6B53] text-white shadow-[4px_4px_10px_#B5C2BA,-4px_-4px_10px_#FFFFFF] hover:bg-[#0c5945]'
                  : 'bg-[#0F6B53]/75 text-white cursor-not-allowed',
              ].join(' ')}
            >
              <Download className="w-5 h-5" aria-hidden="true" />
              <span>
                {deferredPrompt
                  ? 'Pasang Aplikasi Sekarang'
                  : 'Pasang lewat Menu Browser'}
              </span>
            </button>
          )}
        </div>
      </div>

      <div className="rounded-3xl bg-[#E3EAE5] p-5 shadow-[8px_8px_16px_#B5C2BA,-8px_-8px_16px_#FFFFFF] space-y-3">
        <h2 className="text-base font-bold text-[#1F2D27]">
          Cara pasang manual jika tombol belum muncul
        </h2>
        <ul className="text-sm text-[#4F6158] space-y-2 list-disc pl-5">
          <li>
            <strong className="text-[#1F2D27]">HP Android (Chrome):</strong>{' '}
            ketuk menu titik tiga di kanan atas, lalu pilih{' '}
            <em>Instal aplikasi</em> atau <em>Tambahkan ke layar utama</em>.
          </li>
          <li>
            <strong className="text-[#1F2D27]">iPhone / iPad (Safari):</strong>{' '}
            ketuk tombol <em>Bagikan</em> (ikon kotak dengan panah ke atas),
            lalu pilih <em>Tambah ke Layar Utama</em>.
          </li>
        </ul>
      </div>
    </div>
  );
}
