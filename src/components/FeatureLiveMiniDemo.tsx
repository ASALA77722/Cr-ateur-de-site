import React from 'react';

export const SIGNATURE_FEATURES = ['hero-video-hd', '3d-interactive-cards', 'parallax-immersive'] as const;

/** Illustrations are simulations, not a sample video or a finished client site. */
export const FeatureLiveMiniDemo: React.FC<{ slug: string }> = ({ slug }) => {
  if (!SIGNATURE_FEATURES.some((item) => item === slug)) return null;
  return (
    <div className={`signature-demo signature-demo--${slug}`} aria-hidden="true">
      {slug === 'hero-video-hd' ? (
        <><div className="signature-orb" /><div className="signature-horizon" /><div className="signature-video-ui"><span>▶</span><b>VOTRE HISTOIRE</b><small>FILM DE MARQUE · HD</small></div><div className="signature-progress"><i /></div></>
      ) : slug === '3d-interactive-cards' ? (
        <><div className="signature-rings" /><div className="signature-tilt"><span>✦</span><b>VOTRE MARQUE</b><small>UNE AUTRE DIMENSION</small></div></>
      ) : (
        <><div className="signature-moon" /><div className="signature-hill signature-hill-back" /><div className="signature-hill signature-hill-front" /><div className="signature-parallax-label"><small>EXPLOREZ</small><b>En profondeur.</b></div></>
      )}
      <span className="signature-demo-badge">APERÇU CRÉATIF</span>
    </div>
  );
};
