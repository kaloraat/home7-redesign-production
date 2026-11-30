"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Decorative background video for the homepage hero, layered over the hero's
 * still image (which stays the LCP element and what crawlers see).
 *
 * Nothing is fetched until the page's `load` event has fired: the <video>
 * starts with no src and preload="none", so the video never competes with
 * the HTML, CSS, fonts or the LCP image. It appears only once it's actually
 * playing (instant swap on desktop, short fade below lg), and until then
 * (or forever, if it never plays) the still image shows underneath, so a
 * failed or blocked autoplay looks identical to the old static hero.
 *
 * Plays at every screen size. Because it only loads after `load`, it can't
 * affect LCP on mobile either; the cost there is data, so phones get a
 * 0.7MB 480p file. Skipped entirely (the still image is all anyone sees) when:
 *   - prefers-reduced-motion is set
 *   - Save-Data is on, or the connection reports as 2g/slow-2g
 *   - autoplay is refused (e.g. iOS Low Power Mode): play() rejects, the
 *     video never reaches `playing`, so it never fades in
 *
 * Source files are 8s 30fps CapCut exports (480p and 720p),
 * cropped (the edit's zoom left dark edges on some clips), stripped of
 * their silent audio track and re-encoded as H.264. Size picked once at
 * start: 480p below `md`, 720p above.
 */
const SRC_720 = "/videos/home-hero-720.mp4";
const SRC_480 = "/videos/home-hero-480.mp4";

type NetworkInformation = { saveData?: boolean; effectiveType?: string };

function pickSrc(): string {
  return window.innerWidth < 768 ? SRC_480 : SRC_720;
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
      onPlaying={(e) => {
        // Reveal only once the first frame is actually on screen (where
        // supported), so the swap never shows a blank/black video element.
        const v = e.currentTarget;
        if (typeof v.requestVideoFrameCallback === "function") {
          v.requestVideoFrameCallback(() => setVisible(true));
        } else {
          setVisible(true);
        }
      }}
      // No fade from `lg`: the still there IS the video's first frame, so an
      // instant swap is invisible, whereas a fade overlaid the frozen still
      // and the already-moving video for a second, which read as a
      // shift/blur. Below `lg` the still is a different photo (the original
      // banner), so a short fade softens that cut; kept brief so there's
      // little overlap of moving footage.
      className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-400 lg:duration-0 ${
        visible ? "opacity-100" : "opacity-0"
      }`}
    />
  );
}
