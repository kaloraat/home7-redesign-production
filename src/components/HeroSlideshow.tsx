"use client";

import Image from "next/image";
import { useEffect, useState, type CSSProperties } from "react";

/**
 * Photo slideshow that moves like a background video: each photo slowly
 * zooms/pans (Ken Burns) and crossfades into the next. Built as a test
 * alternative to HeroVideo (see /hero-preview) using the six photos in
 * public/images/video-slider.
 *
 * Only the active slide and the one fading out are animated; every other
 * slide sits invisible with its transform reset, so it starts fresh next
 * time round. With prefers-reduced-motion the zoom/pan is dropped and the
 * photos simply crossfade.
 */

type Slide = {
  src: string;
  alt: string;
  // Where to anchor the crop on narrow (portrait) screens.
  focus: string;
  // Where to anchor the crop from lg up, where the hero is a short, wide
  // strip (440px tall) and only a horizontal band of each photo shows.
  // The zoom/pan also scales from this point so that edge stays in frame.
  focusLg?: string;
  motion: "zoom-in" | "zoom-in-left" | "zoom-out" | "pan-left" | "pan-right";
};

const SLIDES: Slide[] = [
  { src: "/images/video-slider/1.jpg", alt: "Luxury apartment overlooking Sydney Harbour and the Opera House", focus: "60% 50%", motion: "zoom-in-left" },
  { src: "/images/video-slider/2.jpg", alt: "Home7 agent signing a property agreement", focus: "45% 40%", focusLg: "50% 0%", motion: "pan-left" },
  { src: "/images/video-slider/3.jpg", alt: "Home7 agents celebrating a successful auction", focus: "52% 40%", motion: "zoom-out" },
  { src: "/images/video-slider/4.jpg", alt: "Home7 Real Estate office reception in Liverpool", focus: "62% 50%", motion: "pan-right" },
  { src: "/images/video-slider/5.jpg", alt: "Aerial view of the Liverpool CBD, South West Sydney", focus: "50% 50%", motion: "zoom-in" },
  { src: "/images/video-slider/6.jpg", alt: "Handshake in front of a family home after a sale", focus: "50% 55%", focusLg: "50% 100%", motion: "zoom-out" },
];

const HOLD_MS = 2750; // how long each photo is the active one
const FADE_MS = 750; // crossfade length
// Each photo keeps moving through its fade-out, so the motion lasts a
// little longer than its turn.
const MOTION_MS = HOLD_MS + FADE_MS + 200;

export default function HeroSlideshow() {
  const [{ active, prev }, setState] = useState<{ active: number; prev: number | null }>({
    active: 0,
    prev: null,
  });

  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setState(({ active: a }) => ({ active: (a + 1) % SLIDES.length, prev: a }));
    }, HOLD_MS);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="absolute inset-0 isolate overflow-hidden" aria-hidden="true">
      {SLIDES.map((s, i) => {
        const isActive = i === active;
        const moving = isActive || i === prev;
        return (
          <div
            key={s.src}
            className="absolute inset-0 transition-opacity ease-in-out"
            style={{
              opacity: isActive ? 1 : 0,
              transitionDuration: `${FADE_MS}ms`,
              zIndex: isActive ? 2 : i === prev ? 1 : 0,
            }}
          >
            <Image
              src={s.src}
              alt={s.alt}
              fill
              sizes="100vw"
              quality={80}
              priority={i === 0}
              loading={i === 0 ? undefined : "eager"}
              fetchPriority={i === 0 ? "high" : "low"}
              className={`object-cover [object-position:var(--focus)] lg:[object-position:var(--focus-lg)] lg:[transform-origin:var(--focus-lg)] will-change-transform motion-reduce:animate-none! ${
                moving ? `kb-${s.motion}` : ""
              }`}
              style={
                {
                  "--focus": s.focus,
                  "--focus-lg": s.focusLg ?? "50% 50%",
                  animationDuration: `${MOTION_MS}ms`,
                } as CSSProperties
              }
            />
          </div>
        );
      })}
    </div>
  );
}
