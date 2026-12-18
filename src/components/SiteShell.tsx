import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Mail, Menu, X, Globe, Github, Linkedin, Instagram } from 'lucide-react';
import type { CustomPage, SiteSettings } from '../types/cms.ts';
import { ThardLogoMark } from './Icons.tsx';

function SocialIcon({ platform }: { platform: string }) {
  const key = platform.toLowerCase();
  if (key.includes('github')) return <Github className="w-4 h-4" />;
  if (key.includes('linkedin')) return <Linkedin className="w-4 h-4" />;
  if (key.includes('instagram')) return <Instagram className="w-4 h-4" />;
  if (key === 'x' || key.includes('twitter')) {
    return (
      <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    );
  }
  return <Globe className="w-4 h-4" />;
}

export function SiteShell({
  siteSettings,
  customPages = [],
  heroBgHeader = false,
  children,
}: {
  siteSettings: SiteSettings;
  customPages?: CustomPage[];
  heroBgHeader?: boolean;
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const baseNavLinks = siteSettings.navLinksJson.filter((link) => {
    if (!siteSettings.pricingVisible && link.href === '#pricing') return false;
    if (link.href === '/admin') return false;
    return true;
  });

  const existingHrefs = new Set(baseNavLinks.map((l) => l.href.toLowerCase()));
  const extraPageLinks = customPages
    .filter(
      (p) =>
        p.status === 'published' &&
        p.showInNav &&
        !existingHrefs.has(`/${p.slug}`.toLowerCase()),
    )
    .map((p) => ({ label: p.title, href: `/${p.slug}` }));

  const visibleNavLinks = [...baseNavLinks, ...extraPageLinks];

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    setMobileOpen(false);
    if (href.startsWith('#')) {
      e.preventDefault();
      if (location.pathname !== '/') {
        navigate(`/${href}`);
      } else if (href.length > 1) {
        try {
          document.querySelector(href)?.scrollIntoView({ behavior: 'smooth' });
        } catch {
          // Ignore invalid selector
        }
      }
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#7c3aed] via-[#c026d3] to-[#f58a4f] py-4 px-3 sm:py-8 sm:px-6 lg:py-10 lg:px-8">
      <div className="max-w-[1200px] mx-auto bg-white rounded-[32px] shadow-[0_32px_90px_-20px_rgba(30,10,60,0.35)] overflow-hidden">
        {/* Top Navbar */}
        <header
          className={`${
            heroBgHeader ? 'bg-[#fff0ea]' : 'bg-white border-b border-neutral-100'
          } px-5 sm:px-10 py-5`}
        >
          <div className="flex items-center justify-between gap-6">
            {/* Brand Logo */}
            <Link
              to="/"
              className="flex items-center gap-3 whitespace-nowrap shrink-0 group"
              aria-label={`${siteSettings.brandName} home`}
            >
              <ThardLogoMark
                logoUrl={siteSettings.logoUrl}
                brandName={siteSettings.brandName}
              />
              <span className="font-display text-lg font-bold tracking-tight text-neutral-950">
                {siteSettings.brandName}
              </span>
            </Link>

            {/* Center Links */}
            <nav
              aria-label="Main navigation"
              className="hidden md:flex items-center gap-6 lg:gap-7 text-sm font-medium text-neutral-700"
            >
              {visibleNavLinks.map((item, idx) =>
                item.href.startsWith('/') && !item.href.startsWith('//') ? (
                  <Link
                    key={`${item.label}-${item.href}-${idx}`}
                    to={item.href}
                    className="whitespace-nowrap shrink-0 hover:text-neutral-950 hover:underline underline-offset-4 transition-colors"
                  >
                    {item.label}
                  </Link>
                ) : (
                  <a
                    key={`${item.label}-${item.href}-${idx}`}
                    href={item.href}
                    onClick={(e) => handleNavClick(e, item.href)}
                    className="whitespace-nowrap shrink-0 hover:text-neutral-950 hover:underline underline-offset-4 transition-colors"
                  >
                    {item.label}
                  </a>
                ),
              )}
            </nav>

            {/* Right Round Icon Buttons */}
            <div className="flex items-center gap-2.5 shrink-0">
              <a
                href="#contact"
                onClick={(e) => handleNavClick(e, '#contact')}
                aria-label="Contact us"
                title="Contact us"
                className="w-10 h-10 rounded-full bg-white border border-neutral-200/90 text-neutral-800 inline-flex items-center justify-center hover:border-neutral-300 hover:bg-neutral-50 transition-colors shadow-xs"
              >
                <Mail className="w-4 h-4" />
              </a>
              <button
                type="button"
                onClick={() => setMobileOpen((v) => !v)}
                aria-expanded={mobileOpen}
                aria-label="Toggle navigation menu"
                className="md:hidden w-10 h-10 rounded-full bg-white border border-neutral-200 text-neutral-800 inline-flex items-center justify-center"
              >
                {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Mobile Drawer */}
          {mobileOpen && (
            <nav
              aria-label="Mobile navigation"
              className="md:hidden mt-4 pt-4 border-t border-neutral-200/70 flex flex-col gap-3 pb-2"
            >
              {visibleNavLinks.map((item, idx) =>
                item.href.startsWith('/') && !item.href.startsWith('//') ? (
                  <Link
                    key={`${item.label}-${item.href}-${idx}`}
                    to={item.href}
                    onClick={() => setMobileOpen(false)}
                    className="text-sm font-medium text-neutral-800 py-1.5"
                  >
                    {item.label}
                  </Link>
                ) : (
                  <a
                    key={`${item.label}-${item.href}-${idx}`}
                    href={item.href}
                    onClick={(e) => handleNavClick(e, item.href)}
                    className="text-sm font-medium text-neutral-800 py-1.5"
                  >
                    {item.label}
                  </a>
                ),
              )}
            </nav>
          )}
        </header>

        <main>{children}</main>

        {/* Footer */}
        <footer className="border-t border-neutral-100 bg-neutral-50/70 px-6 sm:px-10 py-12 sm:py-14">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
            <div className="md:col-span-5 space-y-4">
              <Link to="/" className="inline-flex items-center gap-3">
                <ThardLogoMark
                  logoUrl={siteSettings.logoUrl}
                  brandName={siteSettings.brandName}
                  size="sm"
                />
                <span className="font-display text-lg font-bold tracking-tight text-neutral-950">
                  {siteSettings.brandName}
                </span>
              </Link>
              <p className="text-sm text-neutral-600 leading-relaxed max-w-sm">
                {siteSettings.description}
              </p>
              <div className="flex items-center gap-2.5 pt-1">
                {siteSettings.socialLinksJson.map((s) => (
                  <a
                    key={s.platform}
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={s.platform}
                    className="w-9 h-9 rounded-full bg-white border border-neutral-200 text-neutral-700 inline-flex items-center justify-center hover:text-[#7c3aed] hover:border-[#7c3aed]/40 transition-colors"
                  >
                    <SocialIcon platform={s.platform} />
                  </a>
                ))}
              </div>
            </div>

            <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8">
              {siteSettings.footerLinksJson.map((group) => (
                <div key={group.title}>
                  <h3 className="font-display text-sm font-semibold text-neutral-950 mb-3.5">
                    {group.title}
                  </h3>
                  <ul className="space-y-2.5 text-sm text-neutral-600">
                    {group.links
                      .filter((link) => link.href !== '/admin')
                      .map((link) => (
                        <li key={link.label}>
                          {link.href.startsWith('/') ? (
                            <Link
                              to={link.href}
                              className="hover:text-neutral-950 transition-colors"
                            >
                              {link.label}
                            </Link>
                          ) : (
                            <a
                              href={link.href}
                              onClick={(e) => handleNavClick(e, link.href)}
                              className="hover:text-neutral-950 transition-colors"
                            >
                              {link.label}
                            </a>
                          )}
                        </li>
                      ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-neutral-200/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-neutral-500">
            <span>
              © {new Date().getFullYear()} {siteSettings.brandName}. All rights reserved.
            </span>
            <span>{siteSettings.tagline}</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
