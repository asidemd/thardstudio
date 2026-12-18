import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Loader2,
  Send,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { HeroSection } from '../components/HeroSection.tsx';
import { AppleIcon, DynamicIcon, PlayStoreIcon } from '../components/Icons.tsx';
import { OfferBar } from '../components/OfferBar.tsx';
import { ResilientImage } from '../components/ResilientImage.tsx';
import { SiteShell } from '../components/SiteShell.tsx';
import type { PublicSiteData } from '../types/cms.ts';

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function HomePage() {
  const [data, setData] = useState<PublicSiteData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openFaqId, setOpenFaqId] = useState<number | null>(null);

  // Contact form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/public/site')
      .then(async (res) => {
        if (!res.ok) throw new Error('Unable to load studio content');
        return (await res.json()) as PublicSiteData;
      })
      .then((payload) => {
        if (!active) return;
        setData(payload);
        if (payload.faq.length > 0) setOpenFaqId(payload.faq[0].id);
        if (payload.siteSettings?.seoTitle) {
          document.title = payload.siteSettings.seoTitle;
        }
        const metaDesc = document.querySelector('meta[name="description"]');
        if (metaDesc && payload.siteSettings?.seoDescription) {
          metaDesc.setAttribute('content', payload.siteSettings.seoDescription);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Something went wrong');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    fetch('/api/public/visit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: '/', referrer: document.referrer || null }),
    }).catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitStatus(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/public/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, subject, message }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Failed to send message');
      }
      setSubmitStatus({
        type: 'success',
        text: json.message || 'Thank you! We will get back to you soon.',
      });
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setSubmitStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not send message',
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#7c3aed] via-[#c026d3] to-[#f58a4f] py-8 px-4 sm:px-8">
        <div className="max-w-[1200px] mx-auto bg-white rounded-[32px] p-10 min-h-[720px] animate-pulse space-y-8">
          <div className="h-10 bg-neutral-100 rounded-xl w-48" />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
            <div className="space-y-4">
              <div className="h-12 bg-neutral-100 rounded-xl w-3/4" />
              <div className="h-12 bg-neutral-100 rounded-xl w-2/3" />
              <div className="h-24 bg-neutral-100 rounded-xl w-full" />
            </div>
            <div className="h-80 bg-[#fff0ea] rounded-3xl" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#7c3aed] via-[#c026d3] to-[#f58a4f] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-[28px] p-8 text-center shadow-2xl space-y-4">
          <AlertCircle className="w-10 h-10 text-red-500 mx-auto" />
          <h1 className="font-display text-xl font-bold text-neutral-950">
            Unable to load Thard Studio
          </h1>
          <p className="text-sm text-neutral-600">{error || 'Please refresh to try again.'}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-5 py-2.5 rounded-xl bg-neutral-950 text-white text-sm font-medium cursor-pointer"
          >
            Reload page
          </button>
        </div>
      </div>
    );
  }

  const {
    siteSettings,
    heroSettings,
    offerSettings,
    apps,
    howWeWork,
    services,
    faq,
    pricingPlans,
    latestPosts,
  } = data;

  const featuredApps = apps.filter((a) => a.featuredInHero);

  return (
    <SiteShell siteSettings={siteSettings} heroBgHeader>
      {/* 1. Hero Section */}
      <HeroSection hero={heroSettings} featuredApps={featuredApps.length ? featuredApps : apps} />

      {/* 2. Offer Bar */}
      <OfferBar offer={offerSettings} />

      {/* 3. App / Partner Logo Strip */}
      <section aria-label="Our application suite" className="bg-white px-6 sm:px-10 py-8 border-b border-neutral-100">
        <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-5">
          {apps.map((app) => (
            <a
              key={app.id}
              href="#apps"
              className="inline-flex items-center gap-2.5 grayscale opacity-65 hover:grayscale-0 hover:opacity-100 transition-all"
            >
              <span className="w-8 h-8 rounded-lg bg-neutral-900 text-white inline-flex items-center justify-center">
                <DynamicIcon name={app.iconKey} className="w-4 h-4" />
              </span>
              <span className="font-display text-sm font-bold tracking-tight text-neutral-900">
                {app.name}
              </span>
            </a>
          ))}
        </div>
      </section>

      {/* 4. Our Apps */}
      <section id="apps" className="px-6 sm:px-10 py-16 sm:py-20 bg-white">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-semibold tracking-wide text-[#7c3aed] mb-2">
            Built by {siteSettings.brandName}
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-neutral-950 text-balance">
            Thoughtful apps for everyday moments
          </h2>
          <p className="mt-3 text-base text-neutral-600 leading-relaxed">
            Every product in our suite is crafted to feel fast, calm, and intuitive from the very first tap.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {apps.map((app) => (
            <article
              key={app.id}
              className="rounded-[20px] border border-neutral-200/90 bg-white p-6 sm:p-7 hover:border-neutral-300 hover:shadow-[0_14px_34px_-16px_rgba(17,24,39,0.16)] transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-4 mb-4">
                  <div className="flex items-center gap-3.5">
                    {app.iconUrl ? (
                      <img
                        src={app.iconUrl}
                        alt={`${app.name} icon`}
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-2xl object-cover shrink-0"
                      />
                    ) : (
                      <span
                        className="w-12 h-12 rounded-2xl text-white inline-flex items-center justify-center shrink-0 shadow-sm"
                        style={{ backgroundColor: app.accentColor }}
                      >
                        <DynamicIcon name={app.iconKey} className="w-6 h-6" />
                      </span>
                    )}
                    <div>
                      <span className="text-xs font-medium text-neutral-500 block">
                        {app.category}
                      </span>
                      <h3 className="font-display text-xl font-bold tracking-tight text-neutral-950">
                        {app.name}
                      </h3>
                    </div>
                  </div>
                </div>

                <p className="text-sm sm:text-[15px] text-neutral-600 leading-relaxed mb-6">
                  {app.shortDescription}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                <a
                  href={app.appStoreUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-neutral-950 text-white text-xs font-semibold hover:bg-neutral-800 transition-colors whitespace-nowrap shrink-0"
                >
                  <AppleIcon className="w-3.5 h-3.5" />
                  <span>App Store</span>
                </a>
                <a
                  href={app.playStoreUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-neutral-100 text-neutral-900 border border-neutral-200 text-xs font-semibold hover:bg-neutral-200/70 transition-colors whitespace-nowrap shrink-0"
                >
                  <PlayStoreIcon className="w-3.5 h-3.5" />
                  <span>Google Play</span>
                </a>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 5. How We Work */}
      <section id="how-we-work" className="px-6 sm:px-10 py-16 sm:py-20 bg-[#fff9f6] border-y border-neutral-100">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-semibold tracking-wide text-[#f58a4f] mb-2">
            Our Process
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-neutral-950 text-balance">
            How we turn ideas into daily favorites
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {howWeWork.map((step, idx) => (
            <div
              key={step.id}
              className="rounded-[20px] bg-white border border-neutral-200/80 p-6 sm:p-7 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-6">
                  <span className="w-11 h-11 rounded-2xl bg-[#fff0ea] text-[#7c3aed] inline-flex items-center justify-center">
                    <DynamicIcon name={step.iconKey} className="w-5 h-5" />
                  </span>
                  <span className="font-mono text-xs font-semibold text-neutral-400 tabular-nums">
                    {step.stepLabel || `0${idx + 1}`}
                  </span>
                </div>
                <h3 className="font-display text-lg font-bold tracking-tight text-neutral-950 mb-2.5">
                  {step.title}
                </h3>
                <p className="text-sm text-neutral-600 leading-relaxed">
                  {step.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 6. Services */}
      <section id="services" className="px-6 sm:px-10 py-16 sm:py-20 bg-white">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 lg:sticky lg:top-8">
            <p className="text-xs font-semibold tracking-wide text-[#7c3aed] mb-2">
              Studio Services
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-neutral-950 text-balance">
              Partner with our mobile product team
            </h2>
            <p className="mt-4 text-base text-neutral-600 leading-relaxed">
              Need the same craft behind your own mobile product? We design, engineer, and care for iOS and Android apps for ambitious teams.
            </p>
            <a
              href="#contact"
              className="mt-6 inline-flex items-center gap-2 text-sm font-display font-semibold text-[#7c3aed] hover:text-[#f58a4f] transition-colors"
            >
              <span>Discuss a project</span>
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>

          <div className="lg:col-span-7 space-y-4">
            {services.map((srv, idx) => (
              <div
                key={srv.id}
                className="rounded-[20px] border border-neutral-200/90 bg-white p-6 flex items-start gap-4 hover:border-neutral-300 transition-colors"
              >
                <span className="w-11 h-11 rounded-2xl bg-neutral-950 text-white inline-flex items-center justify-center shrink-0">
                  <DynamicIcon name={srv.iconKey} className="w-5 h-5" />
                </span>
                <div>
                  <div className="flex items-center gap-2.5 mb-1">
                    <span className="font-mono text-xs text-neutral-400 tabular-nums">
                      {srv.stepLabel || `0${idx + 1}`}.
                    </span>
                    <h3 className="font-display text-lg font-bold tracking-tight text-neutral-950">
                      {srv.title}
                    </h3>
                  </div>
                  <p className="text-sm text-neutral-600 leading-relaxed">
                    {srv.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Pricing (toggleable from Admin) */}
      {siteSettings.pricingVisible && pricingPlans.length > 0 && (
        <section id="pricing" className="px-6 sm:px-10 py-16 sm:py-20 bg-neutral-50/70 border-y border-neutral-100">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs font-semibold tracking-wide text-[#7c3aed] mb-2">
              Transparent Packages
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-neutral-950 text-balance">
              Flexible studio plans for every stage
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {pricingPlans.map((plan) => (
              <div
                key={plan.id}
                className={`rounded-[22px] p-7 flex flex-col justify-between transition-all ${
                  plan.highlighted
                    ? 'bg-neutral-950 text-white shadow-[0_24px_60px_-15px_rgba(124,58,237,0.35)] border border-neutral-800'
                    : 'bg-white text-neutral-950 border border-neutral-200/90'
                }`}
              >
                <div>
                  <p
                    className={`text-xs font-medium mb-1 ${
                      plan.highlighted ? 'text-neutral-300' : 'text-neutral-500'
                    }`}
                  >
                    {plan.audience}
                  </p>
                  <h3 className="font-display text-xl font-bold tracking-tight">
                    {plan.name}
                  </h3>

                  <div className="mt-5 mb-4 flex items-baseline gap-2">
                    <span className="font-display text-4xl font-extrabold tracking-tight tabular-nums">
                      {plan.price}
                    </span>
                    <span
                      className={`text-xs ${
                        plan.highlighted ? 'text-neutral-400' : 'text-neutral-500'
                      }`}
                    >
                      {plan.period}
                    </span>
                  </div>

                  <p
                    className={`text-sm leading-relaxed mb-6 ${
                      plan.highlighted ? 'text-neutral-300' : 'text-neutral-600'
                    }`}
                  >
                    {plan.description}
                  </p>

                  <ul className="space-y-3 mb-8 text-sm">
                    {plan.featuresJson.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <Check
                          className={`w-4 h-4 mt-0.5 shrink-0 ${
                            plan.highlighted ? 'text-[#f58a4f]' : 'text-[#7c3aed]'
                          }`}
                        />
                        <span className={plan.highlighted ? 'text-neutral-200' : 'text-neutral-700'}>
                          {feat}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <a
                  href={plan.ctaHref}
                  className={`w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-display text-sm font-semibold transition-all ${
                    plan.highlighted
                      ? 'bg-gradient-to-r from-[#7c3aed] via-[#c026d3] to-[#f58a4f] text-white hover:opacity-95'
                      : 'bg-neutral-950 text-white hover:bg-neutral-800'
                  }`}
                >
                  <span>{plan.ctaLabel}</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 8. FAQ Accordion */}
      <section id="faq" className="px-6 sm:px-10 py-16 sm:py-20 bg-white">
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-10">
            <p className="text-xs font-semibold tracking-wide text-[#7c3aed] mb-2">
              Questions & Answers
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-neutral-950">
              Frequently asked questions
            </h2>
          </div>

          <div className="space-y-3">
            {faq.map((item) => {
              const isOpen = openFaqId === item.id;
              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-neutral-200/90 bg-white overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                    className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 hover:bg-neutral-50/70 transition-colors cursor-pointer"
                  >
                    <span className="font-display text-base font-semibold text-neutral-950">
                      {item.title}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-neutral-500 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 pt-1 text-sm text-neutral-600 leading-relaxed border-t border-neutral-100">
                      {item.description}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 9. Latest Blog Posts */}
      <section id="blog" className="px-6 sm:px-10 py-16 sm:py-20 bg-[#fff9f6] border-t border-neutral-100">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-semibold tracking-wide text-[#f58a4f] mb-2">
              Studio Journal
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-neutral-950">
              Latest blog posts
            </h2>
          </div>
          <Link
            to="/blog"
            className="inline-flex items-center gap-1.5 font-display text-sm font-semibold text-[#7c3aed] hover:text-[#f58a4f] transition-colors whitespace-nowrap shrink-0"
          >
            <span>View all posts</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {latestPosts.map((post) => (
            <Link
              key={post.id}
              to={`/blog/${post.slug}`}
              className="group rounded-[20px] bg-white border border-neutral-200/90 overflow-hidden hover:border-neutral-300 hover:shadow-[0_14px_34px_-16px_rgba(17,24,39,0.16)] transition-all flex flex-col"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-neutral-100">
                <ResilientImage
                  src={post.coverImage}
                  alt={post.title}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  fallbackClassName="w-full h-full"
                />
              </div>
              <div className="p-6 flex flex-col flex-1">
                <div className="flex items-center gap-2 text-xs text-neutral-500 mb-2.5">
                  <span className="font-medium text-neutral-700">{post.category}</span>
                  <span aria-hidden="true">·</span>
                  <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>
                </div>
                <h3 className="font-display text-lg font-bold tracking-tight text-neutral-950 group-hover:text-[#7c3aed] transition-colors mb-2 line-clamp-2">
                  {post.title}
                </h3>
                <p className="text-sm text-neutral-600 leading-relaxed line-clamp-3">
                  {post.excerpt}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 10. Contact Form */}
      <section id="contact" className="px-6 sm:px-10 py-16 sm:py-20 bg-white border-t border-neutral-100">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs font-semibold tracking-wide text-[#7c3aed]">
              Get in touch
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-neutral-950 text-balance">
              Have an app idea or feedback?
            </h2>
            <p className="text-base text-neutral-600 leading-relaxed">
              Whether you want to collaborate on a new mobile product or share feedback on one of our apps, our team reads every note.
            </p>
          </div>

          <form
            onSubmit={handleContactSubmit}
            className="lg:col-span-7 rounded-[24px] border border-neutral-200 bg-neutral-50/50 p-6 sm:p-8 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="contact-name" className="block text-xs font-semibold text-neutral-800 mb-1.5">
                  Your name
                </label>
                <input
                  id="contact-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full px-4 py-2.5 rounded-xl bg-white border border-neutral-200 text-sm text-neutral-950 focus:border-[#7c3aed] outline-none"
                />
              </div>
              <div>
                <label htmlFor="contact-email" className="block text-xs font-semibold text-neutral-800 mb-1.5">
                  Email address
                </label>
                <input
                  id="contact-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@company.com"
                  className="w-full px-4 py-2.5 rounded-xl bg-white border border-neutral-200 text-sm text-neutral-950 focus:border-[#7c3aed] outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="contact-subject" className="block text-xs font-semibold text-neutral-800 mb-1.5">
                Subject
              </label>
              <input
                id="contact-subject"
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="New app project or studio inquiry"
                className="w-full px-4 py-2.5 rounded-xl bg-white border border-neutral-200 text-sm text-neutral-950 focus:border-[#7c3aed] outline-none"
              />
            </div>

            <div>
              <label htmlFor="contact-message" className="block text-xs font-semibold text-neutral-800 mb-1.5">
                Message
              </label>
              <textarea
                id="contact-message"
                rows={4}
                required
                minLength={10}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Tell us about your idea, timeline, or question..."
                className="w-full px-4 py-2.5 rounded-xl bg-white border border-neutral-200 text-sm text-neutral-950 focus:border-[#7c3aed] outline-none resize-y"
              />
            </div>

            {submitStatus && (
              <div
                role="status"
                className={`flex items-center gap-2.5 px-4 py-3 rounded-xl text-sm ${
                  submitStatus.type === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-red-50 text-red-800 border border-red-200'
                }`}
              >
                {submitStatus.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{submitStatus.text}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-display text-sm font-semibold text-white bg-gradient-to-r from-[#7c3aed] via-[#c026d3] to-[#f58a4f] hover:opacity-95 disabled:opacity-60 transition-opacity cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span>{submitting ? 'Sending...' : 'Send message'}</span>
            </button>
          </form>
        </div>
      </section>
    </SiteShell>
  );
}
