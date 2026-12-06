import { useEffect, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import { SPOTS } from '../../data/spots';
import { useTourStore } from '../../store/useTourStore';

export interface PassModalProps {
  className?: string;
}

/**
 * Ilustrasi wireframe arsitektur 11 atap gonjong Istano Basa Pagaruyung.
 */
function IstanoElevenGonjongWireframe() {
  return (
    <svg
      viewBox="0 0 320 190"
      className="h-auto w-full"
      fill="none"
      aria-label="Ilustrasi garis arsitektur Istano Basa Pagaruyung dengan sebelas atap gonjong"
      role="img"
    >
      {/* Garis datum latar halus */}
      <path
        d="M16 170H304"
        stroke="#D4AF37"
        strokeOpacity="0.45"
        strokeWidth="1"
      />
      <path
        d="M24 170V174M80 170V173M160 170V175M240 170V173M296 170V174"
        stroke="#D4AF37"
        strokeOpacity="0.55"
        strokeWidth="0.9"
      />

      {/* Lapis atap paling atas: puncak mahligai tengah (#6) & pengapit (#5, #7) */}
      <path
        d="M126 30Q143 44 160 14Q177 44 194 30"
        stroke="#D4AF37"
        strokeWidth="1.45"
        strokeLinejoin="miter"
      />
      <path
        d="M126 30Q123 52 114 66H206Q197 52 194 30"
        stroke="#D4AF37"
        strokeWidth="1.2"
      />

      {/* Lapis atap tingkat kedua (#4, #8) & bentang tengah (#3, #9) */}
      <path
        d="M72 50Q85 62 98 42Q108 58 117 56M203 56Q212 58 222 42Q235 62 248 50"
        stroke="#D4AF37"
        strokeWidth="1.35"
        strokeLinejoin="miter"
      />
      <path
        d="M72 50Q67 74 58 88H262Q253 74 248 50"
        stroke="#D4AF37"
        strokeWidth="1.15"
      />

      {/* Lapis atap anjuang luar (#1, #2 dan #10, #11) */}
      <path
        d="M20 68Q33 80 46 56Q55 74 63 72M257 72Q265 74 274 56Q287 80 300 68"
        stroke="#D4AF37"
        strokeWidth="1.35"
        strokeLinejoin="miter"
      />

      {/* Garis cucuran atap tingkat 1 */}
      <path
        d="M20 68Q26 90 36 104H284Q294 90 300 68"
        stroke="#D4AF37"
        strokeWidth="1.15"
      />

      {/* Dinding dan kolom bertingkat Istano (#F4F3EE) */}
      <path
        d="M122 66V88M198 66V88M138 68V88M160 68V88M182 68V88"
        stroke="#F4F3EE"
        strokeOpacity="0.72"
        strokeWidth="0.9"
      />
      <path
        d="M64 88V104M256 88V104M48 104V148M272 104V148M44 132H276M44 148H276"
        stroke="#F4F3EE"
        strokeOpacity="0.82"
        strokeWidth="1"
      />

      {/* Kolom fasad & bilah ukiran dinding */}
      <path
        d="M78 104V148M104 104V148M130 104V148M190 104V148M216 104V148M242 104V148"
        stroke="#F4F3EE"
        strokeOpacity="0.65"
        strokeWidth="0.85"
      />

      {/* Jendela lengkung/persegi di lantai 1 & 2 */}
      <rect
        x="86"
        y="112"
        width="10"
        height="13"
        stroke="#D4AF37"
        strokeOpacity="0.75"
        strokeWidth="0.85"
      />
      <rect
        x="112"
        y="112"
        width="10"
        height="13"
        stroke="#D4AF37"
        strokeOpacity="0.75"
        strokeWidth="0.85"
      />
      <rect
        x="198"
        y="112"
        width="10"
        height="13"
        stroke="#D4AF37"
        strokeOpacity="0.75"
        strokeWidth="0.85"
      />
      <rect
        x="224"
        y="112"
        width="10"
        height="13"
        stroke="#D4AF37"
        strokeOpacity="0.75"
        strokeWidth="0.85"
      />

      {/* Tangga serambi depan & tiang kolong */}
      <path
        d="M54 148V170M82 148V170M110 148V170M210 148V170M238 148V170M266 148V170"
        stroke="#F4F3EE"
        strokeOpacity="0.6"
        strokeWidth="0.9"
      />
      <path
        d="M144 132H176V170H144V132Z"
        stroke="#D4AF37"
        strokeWidth="1.05"
      />
      <path
        d="M140 155H180M136 162H184M132 169H188"
        stroke="#F4F3EE"
        strokeOpacity="0.85"
        strokeWidth="0.95"
      />
    </svg>
  );
}

/**
 * Ilustrasi wireframe arsitektur Rangkiang bertiang dengan atap gonjong melengkung.
 */
function RangkiangWireframe() {
  return (
    <svg
      viewBox="0 0 320 190"
      className="h-auto w-full"
      fill="none"
      aria-label="Ilustrasi garis arsitektur Rangkiang dengan atap gonjong melengkung"
      role="img"
    >
      {/* Garis dasar halaman batu */}
      <path
        d="M28 170H292"
        stroke="#D4AF37"
        strokeOpacity="0.45"
        strokeWidth="1"
      />
      <path
        d="M40 170V174M160 170V175M280 170V174"
        stroke="#D4AF37"
        strokeOpacity="0.55"
        strokeWidth="0.9"
      />

      {/* Atap gonjong rangkiang melengkung tajam */}
      <path
        d="M74 24C108 62 136 66 160 66C184 66 212 62 246 24"
        stroke="#D4AF37"
        strokeWidth="1.5"
        strokeLinejoin="miter"
      />
      <path
        d="M74 24L62 84C106 86 214 86 258 84L246 24"
        stroke="#D4AF37"
        strokeWidth="1.25"
      />
      {/* Garis rusuk ijuk atap */}
      <path
        d="M90 54C122 72 198 72 230 54M78 72C120 79 200 79 242 72"
        stroke="#D4AF37"
        strokeOpacity="0.5"
        strokeWidth="0.85"
      />

      {/* Badan lumbung kayu melebar ke atas */}
      <path
        d="M94 84L104 128H216L226 84"
        stroke="#F4F3EE"
        strokeOpacity="0.9"
        strokeWidth="1.2"
      />
      <path
        d="M98 98H222M101 113H219"
        stroke="#F4F3EE"
        strokeOpacity="0.55"
        strokeWidth="0.85"
      />

      {/* Pintu kecil lumbung di bagian atas tengah */}
      <rect
        x="146"
        y="90"
        width="28"
        height="22"
        stroke="#D4AF37"
        strokeWidth="1.1"
      />
      <path
        d="M160 90V112"
        stroke="#D4AF37"
        strokeOpacity="0.7"
        strokeWidth="0.85"
      />

      {/* Empat tiang penopang & balok pengikat */}
      <path
        d="M112 128L108 166M144 128L142 166M176 128L178 166M208 128L212 166"
        stroke="#F4F3EE"
        strokeOpacity="0.85"
        strokeWidth="1.15"
      />
      <path
        d="M109 147H211"
        stroke="#D4AF37"
        strokeOpacity="0.65"
        strokeWidth="0.9"
      />

      {/* Umpak batu sandi */}
      <path
        d="M102 166H114M136 166H148M172 166H184M206 166H218"
        stroke="#D4AF37"
        strokeWidth="1.4"
      />
    </svg>
  );
}

/**
 * Ikon panah geometris tajam.
 */
function SharpArrowIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="h-3.5 w-3.5 shrink-0"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M2.5 8H12.5M9 4L13 8L9 12"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
    </svg>
  );
}

/**
 * Modal melayang Digital Heritage Pass (Stage 4: CARD_PREVIEW & PASS_CONFIRMED).
 */
export function PassModal({ className = '' }: PassModalProps) {
  const mode = useTourStore((state) => state.mode);
  const selectedSpotId = useTourStore((state) => state.selectedSpotId);
  const bookingCode = useTourStore((state) => state.bookingCode);
  const isTransitioning = useTourStore((state) => state.isTransitioning);

  const selectSpot = useTourStore((state) => state.selectSpot);
  const confirmPass = useTourStore((state) => state.confirmPass);
  const resetSelection = useTourStore((state) => state.resetSelection);
  const goToAerial = useTourStore((state) => state.goToAerial);

  const shouldReduceMotion = useReducedMotion();
  const dialogRef = useRef<HTMLDivElement | null>(null);

  const isOpen =
    (mode === 'CARD_PREVIEW' || mode === 'PASS_CONFIRMED') &&
    selectedSpotId !== null;

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    dialogRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === 'Escape' &&
        mode === 'CARD_PREVIEW' &&
        selectedSpotId &&
        !isTransitioning
      ) {
        event.preventDefault();
        selectSpot(selectedSpotId);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, mode, selectedSpotId, isTransitioning, selectSpot]);

  const spot = selectedSpotId ? SPOTS[selectedSpotId] : null;
  const isConfirmed = mode === 'PASS_CONFIRMED';

  return (
    <AnimatePresence>
      {isOpen && spot && (
        <motion.div
          key="pass-modal-backdrop"
          ref={dialogRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-labelledby="pass-modal-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: shouldReduceMotion ? 0.01 : 0.24 }}
          onClick={(event) => {
            if (
              event.target === event.currentTarget &&
              mode === 'CARD_PREVIEW' &&
              selectedSpotId &&
              !isTransitioning
            ) {
              selectSpot(selectedSpotId);
            }
          }}
          className={`pointer-events-auto fixed inset-0 z-30 flex items-start justify-center overflow-y-auto bg-black/60 p-3 backdrop-blur-md focus:outline-none sm:items-center sm:p-4 ${className}`}
        >
          <motion.div
            key={`pass-card-${spot.id}`}
            initial={
              shouldReduceMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.96, y: 12 }
            }
            animate={
              shouldReduceMotion
                ? { opacity: 1 }
                : { opacity: 1, scale: 1, y: 0 }
            }
            exit={
              shouldReduceMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.97, y: 8 }
            }
            transition={{
              duration: shouldReduceMotion ? 0.01 : 0.3,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="my-auto flex w-full max-w-[680px] flex-col items-center py-2 sm:py-0"
          >
            {/* Kartu Horizontal Digital Heritage Pass */}
            <article
              className={`relative w-full overflow-hidden rounded-[14px] border border-gonjong-gold/70 shadow-[0_24px_64px_rgba(0,0,0,0.65)] ${
                spot.theme === 'MAHLIGAI_DUSK'
                  ? 'card-mahligai-dusk'
                  : 'card-laman-adat'
              }`}
            >
              {/* Detail sudut arsitektural halus */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-2.5 left-2.5 h-3 w-3 border-t border-l border-gonjong-gold/80"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-2.5 right-2.5 h-3 w-3 border-t border-r border-gonjong-gold/80"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-2.5 left-2.5 h-3 w-3 border-b border-l border-gonjong-gold/80"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-2.5 bottom-2.5 h-3 w-3 border-r border-b border-gonjong-gold/80"
              />

              <div className="grid grid-cols-1 sm:grid-cols-[44%_56%]">
                {/* Sisi Kiri Kartu: Wireframe SVG Arsitektur & Metadata Lokasi */}
                <div className="flex flex-col justify-between border-b border-gonjong-gold/25 p-4 sm:border-r sm:border-b-0 sm:p-6">
                  <div className="flex items-center justify-between font-mono text-[10px] tracking-[0.16em] text-text-muted uppercase">
                    <span>ARSIP ARSITEKTUR</span>
                    <span className="text-gonjong-gold">
                      {spot.zone === 'ISTANO_UTAMA' ? '11 GONJONG' : 'LAMAN ADAT'}
                    </span>
                  </div>

                  <div className="my-2 flex items-center justify-center sm:my-4">
                    <div className="w-full max-w-[230px] sm:max-w-none">
                      {spot.zone === 'ISTANO_UTAMA' ? (
                        <IstanoElevenGonjongWireframe />
                      ) : (
                        <RangkiangWireframe />
                      )}
                    </div>
                  </div>

                  <p className="border-t border-gonjong-gold/25 pt-2.5 font-mono text-[10px] tracking-[0.16em] text-text-muted uppercase sm:pt-3">
                    TANAH DATAR · SUMATERA BARAT
                  </p>
                </div>

                {/* Sisi Kanan Kartu: Detail Pass & QR Code */}
                <div className="flex flex-col justify-between gap-3.5 p-4 sm:gap-5 sm:p-6">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-medium tracking-[0.18em] text-gonjong-gold uppercase">
                        DIGITAL HERITAGE PASS
                      </span>

                      {isConfirmed && (
                        <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-gonjong-gold/80 bg-marawa-red/80 px-2 py-0.5 font-mono text-[10px] font-medium tracking-[0.1em] text-white uppercase">
                          <svg
                            viewBox="0 0 12 12"
                            className="h-3 w-3 shrink-0"
                            fill="none"
                            aria-hidden="true"
                          >
                            <path
                              d="M2.25 6.25L4.75 8.75L9.75 3.5"
                              stroke="#D4AF37"
                              strokeWidth="1.5"
                              strokeLinecap="square"
                            />
                          </svg>
                          <span>PASS TERKONFIRMASI · SIAP DIPINDAI</span>
                        </span>
                      )}
                    </div>

                    <h2
                      id="pass-modal-title"
                      className="mt-3 font-display text-3xl leading-[0.94] font-bold tracking-[-0.01em] text-text-primary uppercase sm:text-4xl"
                    >
                      {spot.cardTitle}
                    </h2>

                    <p className="mt-2 font-sans text-xs font-semibold tracking-[0.06em] text-text-muted uppercase">
                      {spot.title}
                    </p>
                  </div>

                  <div className="flex items-end justify-between gap-4 border-t border-white/10 pt-4">
                    <div className="min-w-0">
                      <span className="block font-mono text-[10px] tracking-[0.16em] text-text-muted uppercase">
                        KODE BOOKING
                      </span>
                      <p className="mt-1 font-mono text-sm font-semibold tracking-[0.14em] text-gonjong-gold uppercase sm:text-base">
                        {bookingCode}
                      </p>
                    </div>

                    <div className="shrink-0 rounded bg-white p-1.5 shadow-sm">
                      <QRCodeSVG
                        value={`PAGARUYUNG-PASS|${bookingCode}|${spot.id}|${spot.title}`}
                        size={84}
                        level="M"
                        bgColor="#FFFFFF"
                        fgColor="#07090D"
                        title={`Kode QR verifikasi Digital Heritage Pass ${bookingCode}`}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </article>

            {/* Tombol Aksi Pill di Bawah Kartu */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              {mode === 'CARD_PREVIEW' ? (
                <>
                  <button
                    type="button"
                    disabled={isTransitioning}
                    onClick={resetSelection}
                    className="inline-flex min-h-[44px] items-center rounded-full px-5 py-2.5 font-mono text-xs tracking-[0.12em] text-text-primary uppercase hud-glass transition-colors hover:border-gonjong-gold hover:text-gonjong-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gonjong-gold disabled:opacity-40"
                  >
                    PILIH SPOT LAIN
                  </button>

                  <button
                    type="button"
                    disabled={isTransitioning}
                    onClick={confirmPass}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-marawa-red px-6 py-2.5 font-mono text-xs font-semibold tracking-[0.12em] text-white uppercase transition-colors hover:bg-marawa-red-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gonjong-gold disabled:opacity-40"
                  >
                    <span>KONFIRMASI PASS</span>
                    <SharpArrowIcon />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={isTransitioning}
                  onClick={goToAerial}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-marawa-red px-6 py-2.5 font-mono text-xs font-semibold tracking-[0.12em] text-white uppercase transition-colors hover:bg-marawa-red-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gonjong-gold disabled:opacity-40"
                >
                  <span>SELESAI &amp; KEMBALI KE UDARA</span>
                  <SharpArrowIcon />
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
