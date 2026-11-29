import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Mail, MapPin, Phone, ShieldCheck, Sparkles, X } from 'lucide-react';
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
      <footer className="border-t border-white/[0.08] bg-[#05060A] text-slate-400">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8">
            <div className="lg:col-span-4 space-y-5">
              <BrandMark />
              <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
                {settings.heroMainTitle} Nous concevons et développons des sites Internet sur mesure
                alliant direction artistique exigeante, performances techniques et impact commercial.
              </p>
              <div className="pt-1">
                <Link
                  to="/configurateur"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-sm font-medium text-white transition-colors"
                >
                  <Sparkles className="w-4 h-4 text-indigo-400" />
                  Ouvrir le configurateur interactif
                </Link>
              </div>
            </div>

            <div className="lg:col-span-2 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-widest text-slate-200">
                Plateforme
              </h3>
              <ul className="space-y-2.5 text-sm">
                <li>
                  <Link to="/" className="hover:text-white transition-colors">
                    Accueil
                  </Link>
                </li>
                <li>
                  <Link to="/configurateur" className="hover:text-white transition-colors">
                    Configurateur 7 étapes
                  </Link>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => goSection('realisations')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Réalisations
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => goSection('tarifs')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Formules & Tarifs
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => goSection('faq')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Questions fréquentes
                  </button>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-3 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-widest text-slate-200">
                Espaces dédiés
              </h3>
              <ul className="space-y-2.5 text-sm">
                <li>
                  <Link to="/espace-client" className="hover:text-white transition-colors">
                    Espace client & suivi de projet
                  </Link>
                </li>
                <li>
                  <Link to="/connexion" className="hover:text-white transition-colors">
                    Connexion / Créer un compte
                  </Link>
                </li>
                <li>
                  <Link
                    to="/admin"
                    className="inline-flex items-center gap-1.5 hover:text-amber-300 transition-colors"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-amber-400/80" />
                    Administration privée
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
                    Confidentialité & RGPD
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setLegalModal('cgv')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Conditions de commande
                  </button>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-3 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-widest text-slate-200">
                Coordonnées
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
                <li className="flex items-start gap-2.5">
                  <Phone className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                  <a
                    href={`tel:${settings.contactPhone.replace(/\s+/g, '')}`}
                    className="hover:text-white transition-colors"
                  >
                    {settings.contactPhone}
                  </a>
                </li>
                <li className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                  <span>{settings.contactAddress}</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-12 pt-8 border-t border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
            <p>{settings.footerLegalNote}</p>
            <p className="font-mono-tech">
              © {new Date().getFullYear()} {settings.brandName} — Tous droits réservés.
            </p>
          </div>
        </div>
      </footer>

      {/* Legal Information Modal */}
      {legalModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLegalModal(null)}
        >
          <div
            className="max-w-2xl w-full bg-[#0E121E] border border-white/15 rounded-2xl p-6 sm:p-8 max-h-[85vh] overflow-y-auto space-y-4 text-slate-300 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <h3 className="text-lg font-display font-bold text-white">
                {legalModal === 'mentions' && 'Mentions légales'}
                {legalModal === 'privacy' && 'Politique de confidentialité & Protection des données'}
                {legalModal === 'cgv' && 'Conditions générales de conception & commande'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {legalModal === 'mentions' && (
              <div className="space-y-3 text-sm leading-relaxed">
                <p>
                  <strong>Éditeur de la plateforme :</strong> {settings.brandName} —{' '}
                  {settings.brandTagline}.
                </p>
                <p>
                  <strong>Siège & correspondance :</strong> {settings.contactAddress}
                </p>
                <p>
                  <strong>Contact :</strong> {settings.contactEmail} • {settings.contactPhone}
                </p>
                <p>
                  L’ensemble des éléments graphiques, architectures logicielles et textes présents
                  sur la plateforme sont protégés au titre de la propriété intellectuelle. Ces
                  informations sont librement personnalisables par l’administrateur depuis le
                  tableau de bord privé.
                </p>
              </div>
            )}

            {legalModal === 'privacy' && (
              <div className="space-y-3 text-sm leading-relaxed">
                <p>
                  Les données transmises via le configurateur et l’espace client (coordonnées
                  professionnelles, configurations de site, logos et documents joints) sont
                  strictement utilisées pour l’étude technique, l’établissement de votre devis et la
                  réalisation de votre projet web.
                </p>
                <p>
                  Vos mots de passe sont chiffrés de manière irréversible (hachage cryptographique
                  scrypt avec sel aléatoire) et vos sessions sont protégées par jetons HTTP-Only.
                </p>
                <p>
                  Vous pouvez consulter, modifier ou supprimer vos configurations à tout moment
                  depuis votre espace client ou en écrivant à {settings.contactEmail}.
                </p>
              </div>
            )}

            {legalModal === 'cgv' && (
              <div className="space-y-3 text-sm leading-relaxed">
                <p>
                  <strong>1. Conception & Estimation :</strong> Le configurateur interactif fournit
                  une estimation tarifaire calculée selon l’arborescence et les fonctionnalités
                  sélectionnées.
                </p>
                <p>
                  <strong>2. Devis personnalisé :</strong> Chaque demande fait l’objet d’une revue
                  par l’équipe technique afin de confirmer la faisabilité, le planning et le tarif
                  définitif dans votre espace client.
                </p>
                <p>
                  <strong>3. Commande & Réalisation :</strong> La validation du devis par le client
                  crée la commande officielle et ouvre le suivi de production jalonné jusqu’à la
                  mise en ligne. Le règlement en ligne est assuré via l’intégration sécurisée Stripe
                  dès son activation par l’agence.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
