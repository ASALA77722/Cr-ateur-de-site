import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Mail, MapPin, Phone, ShieldCheck, X } from 'lucide-react';
import { BrandMark } from './BrandMark';
import { usePlatform } from '../context/PlatformContext';

type LegalDocType = 'mentions' | 'privacy' | 'cgv' | null;

export const Footer: React.FC = () => {
  const { catalog } = usePlatform();
  const { settings } = catalog;
  const location = useLocation();
  const navigate = useNavigate();
  const [legalModal, setLegalModal] = useState<LegalDocType>(null);

  const goSection = (id: string) => {
    if (location.pathname === '/') {
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    navigate(`/#${id}`);
  };

  return (
    <>
      <footer className="border-t border-white/[0.06] bg-[#040508] text-slate-400">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8">
            <div className="lg:col-span-4 space-y-5">
              <BrandMark />
              <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
                Conception et développement de sites Internet sur mesure pour artisans, commerçants,
                indépendants et entreprises exigeantes.
              </p>
              <div className="pt-1">
                <Link
                  to="/configurateur"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/10 text-sm font-medium text-white transition-colors"
                >
                  <span>Créer mon site</span>
                  <ArrowRight className="w-4 h-4 text-indigo-400" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-3 space-y-3.5">
              <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-200">
                Navigation
              </h3>
              <ul className="space-y-2.5 text-sm">
                <li>
                  <Link to="/" className="hover:text-white transition-colors">
                    Accueil
                  </Link>
                </li>
                <li>
                  <Link to="/fonctionnalites" className="hover:text-white transition-colors">Fonctionnalités disponibles</Link>
                </li>
                <li>
                  <Link to="/tarifs" className="hover:text-white transition-colors">Tarifs et simulateur</Link>
                </li>
                <li>
                  <Link to="/configurateur" className="hover:text-white transition-colors">
                    Créer mon site (Configurateur)
                  </Link>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => goSection('realisations')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Nos réalisations & démonstrations
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => goSection('services')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Nos services
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => goSection('methode')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Notre méthode
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => goSection('tarifs')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Nos tarifs
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => goSection('faq')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    FAQ
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => goSection('contact')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Contact
                  </button>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-2 space-y-3.5">
              <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-200">
                Accès & Légal
              </h3>
              <ul className="space-y-2.5 text-sm">
                <li>
                  <Link to="/espace-client" className="hover:text-white transition-colors">
                    Espace client
                  </Link>
                </li>
                <li>
                  <Link to="/connexion" className="hover:text-white transition-colors">
                    Connexion
                  </Link>
                </li>
                <li>
                  <Link
                    to="/admin"
                    className="inline-flex items-center gap-1.5 hover:text-slate-200 transition-colors text-slate-500"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Administration</span>
                  </Link>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setLegalModal('mentions')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Mentions légales
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setLegalModal('privacy')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Confidentialité
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setLegalModal('cgv')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Conditions générales
                  </button>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-3 space-y-3.5">
              <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-200">
                Nous contacter
              </h3>
              <ul className="space-y-3 text-sm">
                <li className="flex items-start gap-2.5">
                  <Mail className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                  <a
                    href={`mailto:${settings.contactEmail}`}
                    className="hover:text-white transition-colors break-all"
                  >
                    {settings.contactEmail}
                  </a>
                </li>
                {settings.contactPhone?.trim() && (
                  <li className="flex items-start gap-2.5">
                    <Phone className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                    <a
                      href={`tel:${settings.contactPhone.replace(/\s+/g, '')}`}
                      className="hover:text-white transition-colors"
                    >
                      {settings.contactPhone}
                    </a>
                  </li>
                )}
                {settings.contactAddress?.trim() && (
                  <li className="flex items-start gap-2.5">
                    <MapPin className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                    <span>{settings.contactAddress}</span>
                  </li>
                )}
              </ul>
            </div>
          </div>

          <div className="mt-12 pt-8 border-t border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
            <p>{settings.footerLegalNote}</p>
            <p className="font-mono-tech">
              © {new Date().getFullYear()} {settings.brandName}
            </p>
          </div>
        </div>
      </footer>

      {legalModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLegalModal(null)}
        >
          <div
            className="max-w-2xl w-full bg-[#0C0F19] border border-white/12 rounded-2xl p-6 sm:p-8 max-h-[85vh] overflow-y-auto space-y-4 text-slate-300 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <h3 className="text-lg font-display font-bold text-white">
                {legalModal === 'mentions' && 'Mentions légales'}
                {legalModal === 'privacy' && 'Politique de confidentialité & RGPD'}
                {legalModal === 'cgv' && 'Conditions générales de commande'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {legalModal === 'mentions' && (
              <div className="space-y-3 text-sm leading-relaxed">
                <p>
                  <strong className="text-white">Éditeur de la plateforme :</strong>{' '}
                  {settings.brandName} — {settings.contactAddress}.
                </p>
                <p>
                  <strong className="text-white">Contact :</strong> {settings.contactEmail}
                  {settings.contactPhone?.trim() ? ` • ${settings.contactPhone}` : ''}.
                </p>
                <p>
                  <strong className="text-white">Propriété intellectuelle :</strong> L’ensemble de
                  l’interface, du configurateur interactif, des textes et des démonstrations
                  présentées relève de la propriété exclusive de {settings.brandName}. Tout site
                  réalisé et intégralement réglé devient la pleine propriété du client commanditaire.
                </p>
              </div>
            )}

            {legalModal === 'privacy' && (
              <div className="space-y-3 text-sm leading-relaxed">
                <p>
                  Les informations saisies dans le configurateur, le formulaire de contact et
                  l’espace client sont collectées uniquement pour étudier votre projet, établir
                  votre devis et assurer le suivi de création de votre site Internet.
                </p>
                <p>
                  Aucune donnée personnelle ni aucun document transmis n’est cédé ou revendu à des
                  tiers. Vous pouvez demander la modification ou la suppression de vos données à tout
                  moment par simple message à{' '}
                  <span className="text-white">{settings.contactEmail}</span>.
                </p>
              </div>
            )}

            {legalModal === 'cgv' && (
              <div className="space-y-3 text-sm leading-relaxed">
                <p>
                  <strong className="text-white">1. Configuration & Devis :</strong> La simulation
                  tarifaire du configurateur permet d’obtenir une estimation détaillée et
                  transparente. Chaque demande fait l’objet d’une vérification par notre équipe avant
                  validation définitive.
                </p>
                <p>
                  <strong className="text-white">2. Aperçu & Livraison :</strong> Un aperçu
                  temporaire vous est présenté avant la mise en ligne finale sur votre nom de domaine
                  officiel (.fr, .com ou domaine existant).
                </p>
                <p>
                  <strong className="text-white">3. Règlement & Propriété :</strong> Le règlement
                  s’effectue simplement en Euros par Carte Bancaire (aucun compte crypto requis),
                  virement ou option crypto-actifs sur demande. À complet règlement de la prestation
                  convenue, le client dispose de la pleine propriété de son site Internet.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
