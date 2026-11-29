import React from 'react';
import type { DesignTemplate, FontFamilyId } from '../../../shared/types';

interface MiniDesignThumbnailProps {
  design: DesignTemplate;
  accentOverride?: string;
  bgOverride?: string;
  titleOverride?: string;
  tall?: boolean;
}

function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.58;
}

function getFontClass(font: FontFamilyId): string {
  switch (font) {
    case 'Plus Jakarta Sans':
      return 'cfg-font-jakarta';
    case 'Space Grotesk':
      return 'cfg-font-space';
    case 'Syne':
      return 'cfg-font-syne';
    case 'Playfair Display':
      return 'cfg-font-playfair';
    case 'Cormorant Garamond':
      return 'cfg-font-cormorant';
    case 'DM Sans':
      return 'cfg-font-dmsans';
    case 'JetBrains Mono':
      return 'cfg-font-mono';
    default:
      return 'cfg-font-inter';
  }
}

export const MiniDesignThumbnail: React.FC<MiniDesignThumbnailProps> = ({
  design,
  accentOverride,
  bgOverride,
  titleOverride,
  tall = false,
}) => {
  const background = bgOverride || design.previewColors.background;
  const primary = accentOverride || design.previewColors.primary;
  const secondary = design.previewColors.secondary;
  const button = accentOverride || design.previewColors.button;
  const light = isLightHex(background);
  const text = bgOverride ? (light ? '#0F172A' : '#F8FAFC') : design.previewColors.text;

  const surface = light ? 'rgba(15,23,42,0.045)' : 'rgba(255,255,255,0.055)';
  const surfaceStrong = light ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.09)';
  const border = light ? 'rgba(15,23,42,0.11)' : 'rgba(255,255,255,0.11)';
  const radius = Math.min(14, Math.max(0, Math.round(design.suggestedRadius * 0.65)));
  const btnRadius =
    design.suggestedButtonShape === 'pill'
      ? 999
      : design.suggestedButtonShape === 'square'
      ? 0
      : design.suggestedButtonShape === 'soft'
      ? 4
      : Math.max(6, radius);
  const btnText = isLightHex(button) ? '#09090B' : '#FFFFFF';
  const fontCls = getFontClass(design.suggestedFont);
  const labelTitle = titleOverride || design.name;

  return (
    <div
      className={`w-full ${tall ? 'h-48 sm:h-52' : 'h-44'} rounded-xl overflow-hidden relative select-none border border-white/10 flex flex-col ${fontCls}`}
      style={{ backgroundColor: background, color: text }}
      aria-hidden="true"
    >
      {/* Subtle Browser Window Top Bar */}
      <div
        className="px-2.5 py-1.5 flex items-center justify-between border-b shrink-0"
        style={{
          borderColor: border,
          backgroundColor: light ? 'rgba(15,23,42,0.03)' : 'rgba(0,0,0,0.28)',
        }}
      >
        <div className="flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full opacity-40 bg-current" />
          <span className="w-1.5 h-1.5 rounded-full opacity-25 bg-current" />
          <span className="w-1.5 h-1.5 rounded-full opacity-25 bg-current" />
        </div>
        <div
          className="px-2 py-0.5 rounded text-[7px] font-mono-tech opacity-60 truncate max-w-[130px]"
          style={{ backgroundColor: surface }}
        >
          www.{labelTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.fr
        </div>
        <span className="text-[7px] opacity-45 font-mono-tech">{design.suggestedFont.split(' ')[0]}</span>
      </div>

      {/* Simulated Site Header */}
      <div
        className={`px-3 py-1.5 flex items-center justify-between text-[8px] shrink-0 ${
          design.suggestedMenu === 'floating' ? 'mx-2.5 mt-1.5 rounded-full border' : 'border-b'
        }`}
        style={{
          borderColor: border,
          backgroundColor: design.suggestedMenu === 'floating' ? surface : 'transparent',
        }}
      >
        {design.suggestedMenu === 'centered' ? (
          <div className="w-full flex items-center justify-between">
            <span className="w-8 h-1 rounded-full opacity-40 bg-current" />
            <span className="font-bold tracking-[0.18em] uppercase text-[8px]">{labelTitle}</span>
            <span
              className="px-1.5 py-0.5 text-[6.5px] font-semibold"
              style={{ backgroundColor: button, color: btnText, borderRadius: btnRadius }}
            >
              RDV
            </span>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className="w-2 h-2 shrink-0 inline-block"
                style={{ backgroundColor: primary, borderRadius: Math.max(1, radius / 2) }}
              />
              <span className="font-bold tracking-wide truncate max-w-[85px]">{labelTitle}</span>
            </div>
            {design.suggestedMenu === 'minimal' ? (
              <div className="flex flex-col gap-0.5 opacity-75">
                <span className="w-3.5 h-[1.5px] bg-current" />
                <span className="w-2.5 h-[1.5px] bg-current ml-auto" />
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <span className="w-4 h-1 rounded-full bg-current opacity-40" />
                <span className="w-4 h-1 rounded-full bg-current opacity-40" />
                <span
                  className="w-6 h-2.5 inline-block"
                  style={{ backgroundColor: button, borderRadius: btnRadius }}
                />
              </div>
            )}
          </>
        )}
      </div>

      {/* Distinct Architectural Body Per Template */}
      <div className="flex-1 p-3 overflow-hidden flex flex-col justify-between relative">
        {/* 1. LUXE: Centered haute-couture serif composition + triptych */}
        {design.id === 'luxe' && (
          <div className="flex flex-col items-center text-center justify-between h-full">
            <div className="space-y-1 pt-0.5">
              <div
                className="text-[6.5px] uppercase tracking-[0.26em] font-mono-tech"
                style={{ color: primary }}
              >
                Maison d’Excellence
              </div>
              <div className="text-[12px] leading-tight font-semibold tracking-wide">
                L’Art du Détail &amp; du Sur-Mesure
              </div>
              <div className="w-12 h-[1px] mx-auto opacity-70" style={{ backgroundColor: primary }} />
            </div>
            <div className="grid grid-cols-3 gap-1.5 w-full pt-1.5">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-11 border p-1.5 flex flex-col justify-end"
                  style={{
                    borderColor: `${primary}45`,
                    background:
                      i === 2
                        ? `linear-gradient(180deg, ${primary}22 0%, transparent 100%)`
                        : surface,
                  }}
                >
                  <div className="w-full h-1 opacity-60 bg-current" />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 2. MINIMALISTE: Pure editorial asymmetry + generous negative space */}
        {design.id === 'minimaliste' && (
          <div className="flex flex-col justify-between h-full">
            <div className="space-y-1.5 max-w-[82%]">
              <div className="text-[12px] font-semibold leading-[1.15] tracking-tight">
                Clarté essentielle, impact immédiat.
              </div>
              <div className="w-28 h-1 bg-current opacity-30 rounded-full" />
            </div>
            <div className="grid grid-cols-12 gap-2 items-end pt-1">
              <div className="col-span-5">
                <span
                  className="inline-block px-2.5 py-1 text-[7px] font-semibold"
                  style={{ backgroundColor: button, color: btnText, borderRadius: btnRadius }}
                >
                  Explorer →
                </span>
              </div>
              <div
                className="col-span-7 h-11 border p-2 flex flex-col justify-between"
                style={{ backgroundColor: surface, borderColor: border, borderRadius: radius }}
              >
                <span className="text-[6.5px] opacity-50 font-mono-tech">01 / Studio</span>
                <div className="w-4/5 h-1.5 bg-current opacity-65" />
              </div>
            </div>
          </div>
        )}

        {/* 3. INDUSTRIEL: Swiss technical grid with orange accent & numbered cells */}
        {design.id === 'industriel' && (
          <div className="grid grid-cols-12 gap-1.5 h-full">
            <div
              className="col-span-7 border p-2 flex flex-col justify-between"
              style={{ borderColor: `${primary}66`, backgroundColor: surface }}
            >
              <div className="flex items-center justify-between text-[6.5px] font-mono-tech">
                <span style={{ color: primary }}>SYS // 01</span>
                <span className="opacity-50">ISO</span>
              </div>
              <div className="text-[10.5px] font-bold uppercase leading-tight tracking-tight">
                Précision &amp; Chantiers
              </div>
              <div
                className="w-14 h-3.5 flex items-center justify-center text-[6.5px] font-bold uppercase"
                style={{ backgroundColor: button, color: btnText }}
              >
                Devis
              </div>
            </div>
            <div className="col-span-5 flex flex-col gap-1.5">
              <div
                className="flex-1 border p-1.5 flex flex-col justify-between"
                style={{ borderColor: border, backgroundColor: surfaceStrong }}
              >
                <span className="text-[6px] font-mono-tech opacity-55">02</span>
                <span className="text-[9px] font-mono-tech font-bold" style={{ color: primary }}>
                  24h/7j
                </span>
              </div>
              <div
                className="flex-1 border p-1.5 flex flex-col justify-between"
                style={{ borderColor: border, backgroundColor: surface }}
              >
                <span className="text-[6px] font-mono-tech opacity-55">03</span>
                <div className="w-full h-1.5" style={{ backgroundColor: primary }} />
              </div>
            </div>
          </div>
        )}

        {/* 4. ECOMMERCE: Product grid with price pills & conversion header */}
        {design.id === 'ecommerce' && (
          <div className="flex flex-col justify-between h-full gap-1.5">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[9.5px] font-bold leading-none">Collection Signature</div>
                <div className="text-[6.5px] opacity-55 mt-0.5">Livraison suivie &amp; paiement CB</div>
              </div>
              <span
                className="px-2 py-0.5 text-[6.5px] font-semibold"
                style={{ backgroundColor: button, color: btnText, borderRadius: btnRadius }}
              >
                Boutique
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {['49 €', '85 €', '62 €'].map((price, idx) => (
                <div
                  key={price}
                  className="p-1.5 border space-y-1"
                  style={{ backgroundColor: surface, borderColor: border, borderRadius: radius }}
                >
                  <div
                    className="h-8 w-full flex items-end justify-end p-1"
                    style={{
                      background:
                        idx === 0
                          ? `linear-gradient(135deg, ${primary}38, ${secondary}18)`
                          : surfaceStrong,
                      borderRadius: Math.max(2, radius - 2),
                    }}
                  >
                    <span
                      className="text-[6px] font-mono-tech font-bold px-1 rounded-xs"
                      style={{ backgroundColor: background, color: text }}
                    >
                      {price}
                    </span>
                  </div>
                  <div className="w-4/5 h-1 bg-current opacity-70 rounded-full" />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 5. CORPORATE: Institutional split hero + KPI strip */}
        {design.id === 'corporate' && (
          <div className="flex flex-col justify-between h-full">
            <div className="grid grid-cols-12 gap-2 items-center">
              <div className="col-span-7 space-y-1">
                <span
                  className="inline-block px-1.5 py-0.5 text-[6px] font-semibold uppercase rounded-xs"
                  style={{ backgroundColor: `${primary}18`, color: primary }}
                >
                  Conseil &amp; Expertise
                </span>
                <div className="text-[10.5px] font-bold leading-tight">
                  Accompagner vos décisions clés
                </div>
                <div
                  className="inline-block px-2 py-0.5 text-[6.5px] font-semibold"
                  style={{ backgroundColor: button, color: btnText, borderRadius: btnRadius }}
                >
                  Prendre RDV
                </div>
              </div>
              <div
                className="col-span-5 h-14 border p-1.5 flex flex-col justify-between"
                style={{ backgroundColor: surface, borderColor: border, borderRadius: radius }}
              >
                <div className="w-6 h-1.5 rounded-xs" style={{ backgroundColor: primary }} />
                <div className="space-y-1">
                  <div className="w-full h-1 bg-current opacity-40" />
                  <div className="w-2/3 h-1 bg-current opacity-25" />
                </div>
              </div>
            </div>
            <div
              className="grid grid-cols-3 gap-1 pt-1.5 border-t text-[6.5px]"
              style={{ borderColor: border }}
            >
              <span className="opacity-70 font-semibold">• Audit dédié</span>
              <span className="opacity-70 font-semibold">• Équipe senior</span>
              <span className="opacity-70 font-semibold">• Suivi direct</span>
            </div>
          </div>
        )}

        {/* 6. ELEGANT: Warm mineral editorial split with arched frame */}
        {design.id === 'elegant' && (
          <div className="grid grid-cols-12 gap-2.5 items-center h-full">
            <div className="col-span-7 space-y-1.5">
              <div className="text-[6.5px] uppercase tracking-[0.18em] opacity-60">
                Art de vivre &amp; Saison
              </div>
              <div className="text-[11.5px] leading-tight italic font-medium">
                Harmonie naturelle &amp; accueil sur mesure.
              </div>
              <span
                className="inline-block px-2.5 py-0.5 text-[6.5px] font-medium"
                style={{ backgroundColor: button, color: btnText, borderRadius: 999 }}
              >
                Réserver
              </span>
            </div>
            <div className="col-span-5 h-full flex items-center justify-center">
              <div
                className="w-full h-20 rounded-t-full border p-2 flex items-end justify-center"
                style={{
                  borderColor: `${primary}45`,
                  background: `linear-gradient(180deg, ${primary}28 0%, ${secondary}22 100%)`,
                }}
              >
                <div className="w-8 h-[1.5px]" style={{ backgroundColor: primary }} />
              </div>
            </div>
          </div>
        )}

        {/* 7. FUTURISTE: Obsidian glow + Bento telemetry */}
        {design.id === 'futuriste' && (
          <div className="grid grid-cols-12 gap-1.5 h-full relative">
            <div
              className="col-span-7 p-2 border flex flex-col justify-between relative overflow-hidden"
              style={{
                backgroundColor: surface,
                borderColor: `${primary}45`,
                borderRadius: radius,
              }}
            >
              <div
                className="w-16 h-16 rounded-full blur-xl absolute -top-6 -right-4 opacity-45"
                style={{ backgroundColor: primary }}
              />
              <span className="text-[6.5px] font-mono-tech" style={{ color: primary }}>
                ● ARCHITECTURE NEXT
              </span>
              <div className="text-[10.5px] font-bold leading-tight">
                Plateforme Haute Précision
              </div>
              <span
                className="w-fit px-2 py-0.5 text-[6.5px] font-semibold"
                style={{ backgroundColor: button, color: btnText, borderRadius: btnRadius }}
              >
                Lancer
              </span>
            </div>
            <div className="col-span-5 flex flex-col gap-1.5">
              <div
                className="flex-1 p-1.5 border flex flex-col justify-between"
                style={{
                  background: `linear-gradient(135deg, ${primary}28, ${secondary}24)`,
                  borderColor: border,
                  borderRadius: radius,
                }}
              >
                <span className="text-[6px] font-mono-tech opacity-75">SSL / VITESSE</span>
                <div className="w-4/5 h-1.5 rounded-full" style={{ backgroundColor: primary }} />
              </div>
              <div
                className="flex-1 p-1.5 border flex items-center justify-between"
                style={{ backgroundColor: surface, borderColor: border, borderRadius: radius }}
              >
                <span className="text-[6.5px] opacity-70">Portail</span>
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: secondary }} />
              </div>
            </div>
          </div>
        )}

        {/* 8. CREATIF: Expressive bold studio poster cards */}
        {design.id === 'creatif' && (
          <div className="flex flex-col justify-between h-full">
            <div className="flex items-start justify-between gap-2">
              <div className="text-[12px] font-extrabold leading-[1.08] tracking-tight">
                Direction Visuelle Singulière.
              </div>
              <span
                className="shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-[8px] font-bold"
                style={{ backgroundColor: primary, color: btnText }}
              >
                ↗
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <div
                className="h-10 p-1.5 flex items-end"
                style={{
                  background: `linear-gradient(135deg, ${primary}55, ${secondary}45)`,
                  borderRadius: radius,
                }}
              >
                <span className="text-[6.5px] font-bold">Portfolio</span>
              </div>
              <div
                className="h-10 p-1.5 border flex items-end justify-between"
                style={{ backgroundColor: surface, borderColor: border, borderRadius: radius }}
              >
                <span className="text-[6.5px] opacity-75">Scénographie</span>
              </div>
            </div>
          </div>
        )}

        {/* 9. MODERNE / CLASSIQUE / CUSTOM FALLBACK: Balanced Bento SaaS or Classic */}
        {![
          'luxe',
          'minimaliste',
          'industriel',
          'ecommerce',
          'corporate',
          'elegant',
          'futuriste',
          'creatif',
        ].includes(design.id) && (
          <div className="grid grid-cols-12 gap-1.5 h-full">
            <div
              className="col-span-7 p-2 border flex flex-col justify-between"
              style={{ backgroundColor: surface, borderColor: border, borderRadius: radius }}
            >
              <div className="space-y-1">
                <div className="w-8 h-1 rounded-full" style={{ backgroundColor: primary }} />
                <div className="text-[10.5px] font-bold leading-tight">
                  {design.id === 'classique'
                    ? 'Institution & Pérennité'
                    : 'Présence Moderne & Fluide'}
                </div>
              </div>
              <span
                className="w-fit px-2.5 py-0.5 text-[6.5px] font-semibold"
                style={{ backgroundColor: button, color: btnText, borderRadius: btnRadius }}
              >
                Découvrir
              </span>
            </div>
            <div className="col-span-5 flex flex-col gap-1.5">
              <div
                className="flex-1 border p-1.5"
                style={{
                  background: `linear-gradient(135deg, ${primary}30, ${secondary}22)`,
                  borderColor: border,
                  borderRadius: radius,
                }}
              />
              <div
                className="flex-1 border p-1.5 flex items-center gap-1"
                style={{ backgroundColor: surface, borderColor: border, borderRadius: radius }}
              >
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: primary }} />
                <span className="w-10 h-1 bg-current opacity-50 rounded-full" />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
