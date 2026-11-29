import React from 'react';
import type { DesignTemplate } from '../../../shared/types';

interface MiniDesignThumbnailProps {
  design: DesignTemplate;
}

function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.58;
}

export const MiniDesignThumbnail: React.FC<MiniDesignThumbnailProps> = ({ design }) => {
  const { background, primary, secondary, button, text } = design.previewColors;
  const light = isLightHex(background);
  const surface = light ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.07)';
  const border = light ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.12)';
  const radius = Math.min(12, Math.max(0, Math.round(design.suggestedRadius * 0.6)));
  const btnRadius =
    design.suggestedButtonShape === 'pill'
      ? 999
      : design.suggestedButtonShape === 'square'
      ? 0
      : radius;

  return (
    <div
      className="w-full h-32 rounded-lg overflow-hidden relative select-none border border-white/10"
      style={{ backgroundColor: background, color: text }}
      aria-hidden="true"
    >
      {/* Simulated mini navbar */}
      <div
        className={`px-3 py-2 flex items-center justify-between text-[8px] ${
          design.suggestedMenu === 'floating' ? 'mx-2 mt-1.5 rounded-full' : 'border-b'
        }`}
        style={{
          borderColor: border,
          backgroundColor: design.suggestedMenu === 'floating' ? surface : 'transparent',
        }}
      >
        <div className="flex items-center gap-1.5">
          <span
            className="w-2 h-2 inline-block"
            style={{ backgroundColor: primary, borderRadius: Math.max(2, radius / 2) }}
          />
          <span className="font-bold tracking-wider uppercase opacity-90">{design.name}</span>
        </div>
        {design.suggestedMenu !== 'minimal' ? (
          <div className="flex items-center gap-1.5 opacity-60">
            <span className="w-4 h-1 rounded-full bg-current" />
            <span className="w-4 h-1 rounded-full bg-current" />
            <span className="w-4 h-1 rounded-full bg-current" />
          </div>
        ) : (
          <div className="flex flex-col gap-0.5 opacity-80">
            <span className="w-3 h-0.5 bg-current" />
            <span className="w-2 h-0.5 bg-current ml-auto" />
          </div>
        )}
      </div>

      {/* Distinct Layout Variants */}
      {design.layoutVariant === 'centered' && (
        <div className="px-4 pt-3 flex flex-col items-center text-center gap-1.5">
          <span
            className="w-10 h-[2px]"
            style={{ backgroundColor: primary }}
          />
          <div className="w-32 h-2.5 rounded-sm bg-current opacity-90" />
          <div className="w-24 h-1.5 rounded-sm bg-current opacity-45" />
          <div
            className="mt-1 px-3 py-1 text-[7px] font-semibold"
            style={{
              backgroundColor: button,
              color: isLightHex(button) ? '#09090B' : '#FFFFFF',
              borderRadius: btnRadius,
            }}
          >
            Découvrir
          </div>
        </div>
      )}

      {(design.layoutVariant === 'bento' || design.layoutVariant === 'grid') && (
        <div className="p-2.5 grid grid-cols-12 gap-1.5 h-[92px]">
          <div
            className="col-span-7 p-2 flex flex-col justify-between border"
            style={{ backgroundColor: surface, borderColor: border, borderRadius: radius }}
          >
            <div className="space-y-1">
              <div className="w-16 h-2 bg-current opacity-90 rounded-xs" />
              <div className="w-20 h-1.5 bg-current opacity-45 rounded-xs" />
            </div>
            <div
              className="w-12 h-3.5"
              style={{ backgroundColor: button, borderRadius: btnRadius }}
            />
          </div>
          <div className="col-span-5 flex flex-col gap-1.5">
            <div
              className="flex-1 border"
              style={{
                background: `linear-gradient(135deg, ${primary}44, ${secondary}33)`,
                borderColor: border,
                borderRadius: radius,
              }}
            />
            <div
              className="flex-1 border"
              style={{ backgroundColor: surface, borderColor: border, borderRadius: radius }}
            />
          </div>
        </div>
      )}

      {(design.layoutVariant === 'editorial' || design.layoutVariant === 'classic') && (
        <div className="px-3.5 pt-3 space-y-2">
          <div className="w-8 h-1 rounded-full" style={{ backgroundColor: primary }} />
          <div className="w-36 h-2.5 bg-current opacity-85 rounded-xs" />
          <div className="grid grid-cols-2 gap-2 pt-1">
            <div className="space-y-1">
              <div className="w-full h-1.5 bg-current opacity-40 rounded-xs" />
              <div className="w-4/5 h-1.5 bg-current opacity-40 rounded-xs" />
              <div
                className="w-12 h-3 mt-1.5"
                style={{ backgroundColor: button, borderRadius: btnRadius }}
              />
            </div>
            <div
              className="h-11 border"
              style={{
                backgroundColor: surface,
                borderColor: border,
                borderRadius: radius,
              }}
            />
          </div>
        </div>
      )}

      {(design.layoutVariant === 'split' || design.layoutVariant === 'brutalist') && (
        <div className="p-2.5 grid grid-cols-2 gap-2 h-[92px]">
          <div className="flex flex-col justify-center gap-1.5 pl-1">
            <div
              className="w-10 h-1.5"
              style={{ backgroundColor: primary }}
            />
            <div className="w-24 h-2.5 bg-current opacity-90" />
            <div className="w-20 h-1.5 bg-current opacity-45" />
            <div
              className="w-14 h-3.5 mt-0.5"
              style={{ backgroundColor: button, borderRadius: btnRadius }}
            />
          </div>
          <div
            className="border flex items-end p-1.5"
            style={{
              backgroundColor: surface,
              borderColor: design.layoutVariant === 'brutalist' ? primary : border,
              borderRadius: radius,
            }}
          >
            <div className="w-full h-3 opacity-35" style={{ backgroundColor: secondary }} />
          </div>
        </div>
      )}

      {design.layoutVariant === 'commerce' && (
        <div className="p-2.5 space-y-1.5">
          <div className="flex items-center justify-between">
            <div className="w-20 h-2 bg-current opacity-85 rounded-xs" />
            <div
              className="w-10 h-3"
              style={{ backgroundColor: primary, borderRadius: btnRadius }}
            />
          </div>
          <div className="grid grid-cols-3 gap-1.5 pt-0.5">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="p-1.5 border space-y-1"
                style={{ backgroundColor: surface, borderColor: border, borderRadius: radius }}
              >
                <div
                  className="h-7 w-full"
                  style={{
                    backgroundColor: i === 1 ? `${primary}30` : `${secondary}20`,
                    borderRadius: Math.max(0, radius - 2),
                  }}
                />
                <div className="w-full h-1 bg-current opacity-65" />
                <div className="w-1/2 h-1" style={{ backgroundColor: primary }} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
