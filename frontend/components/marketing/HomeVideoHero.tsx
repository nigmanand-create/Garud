'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import '@/app/styles/home-video-hero.css';
import { StatStripReveal } from '@/components/marketing/StatStripReveal';

export type HomeVideoHeroProps = {
  videoSrc?: string;
  poster?: string;
  headingLine1?: string;
  headingLine2?: string;
  sub?: string;
  primaryCta?: { href: string; label: string };
  secondaryCta?: { href: string; label: string };
  tag?: string;
  statItems?: Array<{
    iconClass: string;
    bold: string;
    label: string;
  }>;
  statStripClassName?: string;
};

export function HomeVideoHero({
  videoSrc = 'https://cdn.pixabay.com/video/2022/06/04/119278-717347141_large.mp4',
  poster = 'https://i.ibb.co/tphSghzT/image-3.webp',
  headingLine1 = 'Shaping the future',
  headingLine2 = 'of drone technology.',
  sub = 'We connect buyers, pilots and service providers across one accountable drone ecosystem.',
  primaryCta = { href: '/services', label: 'Explore Services' },
  secondaryCta = { href: '/enquiry', label: 'Get a Quote' },
  tag = 'Buy · Train · Maintain.',
  statItems = [],
  statStripClassName,
}: HomeVideoHeroProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const applyPreference = (matches: boolean) => {
      setPrefersReducedMotion(matches);
      const video = videoRef.current;
      if (!video) return;
      if (matches) {
        video.pause();
      } else {
        video.play().catch(() => {});
      }
    };

    applyPreference(mq.matches);
    const onChange = (event: MediaQueryListEvent) => applyPreference(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return (
    <>
      <section className="fw hero-sec" aria-label="GarudHub hero">
        <video
          ref={videoRef}
          className="hero-raw-video"
          id="heroVideo"
          autoPlay={!prefersReducedMotion}
          muted
          loop
          playsInline
          preload="metadata"
          poster={poster}
        >
          <source src={videoSrc} type="video/mp4" />
        </video>

        <div className="hero-content">
          <div className="hero-grid">
            <div className="hero-left-block">
              <h1 className="vhero-heading" id="vheroHeading">
                <span className="vhero-line">{headingLine1}</span>
                <br />
                <span className="vhero-line">{headingLine2}</span>
              </h1>
              <p className="vhero-sub vhero-fade" data-delay="800">
                {sub}
              </p>
              <div className="vhero-btn-row vhero-fade" data-delay="1200">
                <Link href={primaryCta.href} className="vhero-btn-white">
                  {primaryCta.label}
                </Link>
                <Link href={secondaryCta.href} className="vhero-btn-glass liquid-glass">
                  {secondaryCta.label}
                </Link>
              </div>
            </div>
            <div className="vhero-tag-wrap vhero-fade" data-delay="1400">
              <div className="vhero-tag liquid-glass">{tag}</div>
            </div>
          </div>
        </div>
      </section>

      {statItems.length > 0 && (
        <StatStripReveal>
          <div
            className={`stat-strip-row${statStripClassName ? ` ${statStripClassName}` : ''}`}
          >
            {statItems.map((item) => (
              <div key={item.label} className="stat-item">
                <i className={item.iconClass} aria-hidden="true" />
                <b>{item.bold}</b>
                <span>{item.label}</span>
              </div>
            ))}
          </div>
        </StatStripReveal>
      )}
    </>
  );
}
