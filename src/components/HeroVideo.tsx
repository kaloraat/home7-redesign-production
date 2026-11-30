"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Decorative background video for the homepage hero, layered over the hero's
 * still image (which stays the LCP element and what crawlers see).
 *
 * Nothing is fetched until the page's `load` event has fired: the <video>
 * starts with no src and preload="none", so the video never competes with
 * the HTML, CSS, fonts or the LCP image. It fades in only once it's actually
 * playing, and until then (or forever, if it never plays) the still image
 * shows underneath, so a failed or blocked autoplay looks identical to the
 * old static hero.
 *
 * Skipped entirely (the still image is all anyone sees) when:
 *   - viewport is below `lg` (1024px): mobile/tablet keep the image-only
 *     hero, which is where most of the Core Web Vitals field data comes from
 *   - prefers-reduced-motion is set
 *   - Save-Data is on, or the connection reports as 2g/slow-2g
 *
 * Source files were cropped (CapCut zoom left dark edges on some clips),
 * stripped of audio and re-encoded as H.264 for universal playback. The
 * 720p file is used unless the screen actually has the pixels for 1080p.
 */
const SRC_1080 = "/videos/home-hero-1080.mp4";
const SRC_720 = "/videos/home-hero-720.mp4";

type NetworkInformation = { saveData?: boolean; effectiveType?: string };

function shouldPlay(): boolean {
  if (!window.matchMedia("(min-width: 1024px)").matches) return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  const conn = (navigator as Navigator & { connection?: NetworkInformation }).connection;
  if (conn?.saveData) return false;
  if (conn?.effectiveType && /(^|-)2g$/.test(conn.effectiveType)) return false;
  return true;
}

export default function HeroVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video || !shouldPlay()) return;

    let observer: IntersectionObserver | undefined;

    const start = () => {
      const physicalWidth = window.innerWidth * (window.devicePixelRatio || 1);
      video.src = physicalWidth > 1600 ? SRC_1080 : SRC_720;
      video.play().catch(() => {
        // Autoplay blocked (e.g. low-power mode): the still image stays.
      });

      // Pause while scrolled out of view so it isn't burning CPU/battery
      // behind the listings.
      observer = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) video.play().catch(() => {});
        else video.pause();
      });
      observer.observe(video);
    };

    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });

    return () => {
      window.removeEventListener("load", start);
      observer?.disconnect();
    };
  }, []);

  return (
    <video
      ref={ref}
      muted
      loop
      playsInline
      preload="none"
      disablePictureInPicture
      aria-hidden="true"
      tabIndex={-1}
      onPlaying={() => setVisible(true)}
      className={`absolute inset-0 hidden lg:block h-full w-full object-cover transition-opacity duration-1000 ${
        visible ? "opacity-100" : "opacity-0"
      }`}
    />
  );
}
