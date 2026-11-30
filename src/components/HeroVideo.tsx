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
 * Plays at every screen size. Because it only loads after `load`, it can't
 * affect LCP on mobile either; the cost there is data, so phones get a
 * 1.8MB 480p file. Skipped entirely (the still image is all anyone sees) when:
 *   - prefers-reduced-motion is set
 *   - Save-Data is on, or the connection reports as 2g/slow-2g
 *   - autoplay is refused (e.g. iOS Low Power Mode): play() rejects, the
 *     video never reaches `playing`, so it never fades in
 *
 * Source files were cropped (CapCut zoom left dark edges on some clips),
 * stripped of audio and re-encoded as H.264 for universal playback.
 * Size picked once at start: 480p below `md`, otherwise 720p unless the
 * screen actually has the pixels for 1080p.
 */
const SRC_1080 = "/videos/home-hero-1080.mp4";
const SRC_720 = "/videos/home-hero-720.mp4";
const SRC_480 = "/videos/home-hero-480.mp4";

type NetworkInformation = { saveData?: boolean; effectiveType?: string };

function pickSrc(): string {
  if (window.innerWidth < 768) return SRC_480;
  const physicalWidth = window.innerWidth * (window.devicePixelRatio || 1);
  return physicalWidth > 1600 ? SRC_1080 : SRC_720;
}

function shouldPlay(): boolean {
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
      // iOS only autoplays inline video that's muted; set the property too,
      // not just the attribute, so it's guaranteed before play().
      video.muted = true;
      video.src = pickSrc();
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
      className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${
        visible ? "opacity-100" : "opacity-0"
      }`}
    />
  );
}
