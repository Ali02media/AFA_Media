"use client";

import { useRef, useState, useEffect } from "react";
import Image from "next/image";
import { Link } from "next-view-transitions";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import { nav, site } from "@/lib/site";
import { calAttrs } from "@/components/cal";

gsap.registerPlugin(useGSAP);

// ─────────────────────────────────────────────────────────────────────────────────────────
// Full-width drop-down navigation, ported from the supplied GSAP demo.
//
// Behaviour: click the centred toggle → the panel's height animates 0 → auto while a dark
// backdrop grows to cover the page, the burger morphs to an X, "Menu"/"Close" cross-fade, and
// the big links reveal character-by-character on a stagger. Hovering a link blurs the others.
//
// Ported rather than copied verbatim, because the demo was a standalone page:
//   • One paused GSAP timeline built in useGSAP, so it's scoped and auto-reverted on unmount
//     (the demo built its timeline against module-level DOM queries at script load).
//   • Character spans are produced by React from the label string, not by mutating
//     textContent on mount — mutating the DOM under React would be clobbered on re-render.
//   • Links are next-view-transitions Links, so the site's page transition still runs, and
//     the menu closes itself on navigation.
//   • The demo's Shop/Cart block is replaced by the "Book a Call" CTA.
//   • The hover preview image is omitted — it needs a per-page thumbnail we don't have. The
//     hover blur effect is kept.
// ─────────────────────────────────────────────────────────────────────────────────────────

// `power2.out` = decelerating curve: motion starts fast (immediate feedback on click) then
// eases into rest (soft landing). Reversed by GSAP for close, it becomes `power2.in` —
// accelerating out — which reads as the panel snapping shut. This is the standard
// enter-decelerate / exit-accelerate pattern that makes menus feel "alive".
//
// The old EASE was `power3.inOut` with 1s durations. That is a heavy S-curve where BOTH ends
// are slow, so the first ~200ms after a click showed nothing moving — hence the "delayed"
// feel the owner reported. Replaced together as one change because a shorter duration under
// power3.inOut still starts sluggish; a snappier ease is what actually solves it.
const EASE = "power2.out";
const DUR = 0.5;   // panel + backdrop expand — was 1s
const FADE = 0.22; // burger→X, label cross-fade, CTA fade-out — was 0.35–1s
const CHAR_START = 0.12;   // was 0.2, tightens the gap before letters appear
const CHAR_DUR = 0.5;      // was 1
const CHAR_STAGGER = 0.015; // was 0.02
const FOOTER_START = 0.22;  // was 0.4
const FOOTER_DUR = 0.4;     // was 1
const FOOTER_STAGGER = 0.03; // was 0.05

export function NavMenu() {
  const root = useRef<HTMLElement>(null);
  const tl = useRef<gsap.core.Timeline | null>(null);
  const [open, setOpen] = useState(false);
  // Smart sticky: hide on scroll down, return on scroll up, always shown near the top.
  const [show, setShow] = useState(true);

  useEffect(() => {
    let lastY = window.scrollY;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        const delta = y - lastY;
        if (y < 10) setShow(true);
        else if (Math.abs(delta) > 8) setShow(delta < 0);
        if (y < 10 || Math.abs(delta) > 8) lastY = y;
        ticking = false;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useGSAP(
    () => {
      const chars = gsap.utils.toArray<HTMLElement>(".js-char");
      const footerItems = gsap.utils.toArray<HTMLElement>(".js-footer-item");

      gsap.set(chars, { yPercent: 100, opacity: 0 });
      gsap.set(footerItems, { yPercent: 100, opacity: 0 });

      tl.current = gsap
        .timeline({ paused: true })
        // height:auto — GSAP measures the natural height, so the panel fits whatever's inside.
        .to(".js-panel", { height: "auto", duration: DUR, ease: EASE }, 0)
        .to(".js-backdrop", { height: "100vh", duration: DUR, ease: EASE }, 0)
        .to(".js-label-menu", { opacity: 0, duration: FADE }, 0)
        .to(".js-label-close", { opacity: 1, duration: FADE }, 0)
        .to(
          chars,
          { yPercent: 0, opacity: 1, duration: CHAR_DUR, ease: EASE, stagger: CHAR_STAGGER },
          CHAR_START,
        )
        .to(
          footerItems,
          { yPercent: 0, opacity: 1, duration: FOOTER_DUR, ease: EASE, stagger: FOOTER_STAGGER },
          FOOTER_START,
        );
    },
    { scope: root },
  );

  // Drive the timeline from React state rather than toggling inside the click handler, so the
  // animation can't drift out of sync with what the rest of the component thinks is happening.
  useEffect(() => {
    const t = tl.current;
    if (!t) return;
    if (open) t.play();
    else t.reverse();
  }, [open]);

  // Close on Escape. (Closing on navigation is done in each link's onClick rather than by
  // reacting to a pathname change — setState directly in an effect triggers a cascading
  // re-render, and the click is the actual event we care about anyway.)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Lock the page behind the menu while it's open.
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  const hoverBlur = (hoveredHref: string | null) => {
    // One handler on the list, not per-link: moving between links would otherwise fire
    // leave+enter and stack two conflicting tweens on the same targets (visible flicker).
    // `overwrite` kills any in-flight tween on the same target.
    const links = gsap.utils.toArray<HTMLElement>(".js-link", root.current);
    links.forEach((el) => {
      const isHovered = el.dataset.href === hoveredHref;
      gsap.to(el, {
        filter: hoveredHref && !isHovered ? "blur(4px)" : "blur(0px)",
        opacity: hoveredHref && !isHovered ? 0.5 : 1,
        duration: 0.3,
        overwrite: true,
      });
    });
  };

  return (
    <header
      ref={root}
      className={`fixed inset-x-0 top-0 z-50 border-b border-line bg-white transition-transform duration-300 ease-out motion-reduce:transition-none ${
        open || show ? "translate-y-0" : "-translate-y-full"
      }`}
    >
      <div className="relative flex items-center justify-center px-5 py-4 sm:px-8">
        {/* Logo — left. Padding grows the tap target to 44px without moving the mark. */}
        <Link href="/" className="absolute left-3.5 flex items-center p-1 sm:left-7" aria-label={`${site.name} home`}>
          <Image src="/logo.svg" alt={site.name} width={100} height={100} className="h-9 w-auto" priority />
        </Link>

        {/* Desktop: links inline in the bar, no menu click needed. */}
        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="cta-type rounded-full px-4 py-3 text-sm text-foreground transition-colors hover:text-brand-blue"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Toggle — centred */}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="nav-panel"
          aria-label={open ? "Close menu" : "Open menu"}
          // `py-2` exists purely to grow the tap target: the label is a 16px text line, which is
          // under the 24px minimum in WCAG 2.2 (2.5.8 Target Size). Padding takes the hit area to
          // 32px WITHOUT any visual change — the row is `items-center` and its height is already
          // set by the taller 40px "Book a Call" button, so nothing moves.
          className="cta-type flex min-h-11 cursor-pointer items-center gap-2 px-2 text-xs uppercase tracking-wide text-foreground sm:text-sm lg:hidden"
        >
          {/* Burger → X. Two lines built from pseudo-elements, rotated when open. Duration +
              easing live in an inline style rather than the Tailwind `duration-[...]` +
              `[transition-timing-function:...]` classes: in v4 those arbitrary utilities feed a
              `--tw-duration` custom property that `transition-all` was resetting to 0s, so the
              lines snapped rather than animated. Inline style writes the property directly and
              wins. */}
          <span className="relative block w-[22.5px]" aria-hidden="true">
            <span
              style={{ transition: "transform 350ms cubic-bezier(0.33, 1, 0.68, 1)" }}
              className={`block h-px w-full bg-foreground ${
                open ? "translate-y-[1px] rotate-45" : "-translate-y-[4px]"
              }`}
            />
            <span
              style={{ transition: "transform 350ms cubic-bezier(0.33, 1, 0.68, 1)" }}
              className={`block h-px w-full bg-foreground ${
                open ? "-translate-y-[0px] -rotate-45" : "translate-y-[4px]"
              }`}
            />
          </span>
          {/* Both labels occupy the same spot; GSAP cross-fades them. */}
          <span className="relative flex items-center">
            <span className="js-label-menu">Menu</span>
            <span className="js-label-close absolute left-0 opacity-0">Close</span>
          </span>
        </button>

        {/* CTA — right. Stays visible with the menu open: it's the one action we want. */}
        <div className="absolute right-5 sm:right-8">
          <button
            type="button"
            {...calAttrs}
            className="cta-type bg-gradient-brand inline-flex h-11 items-center gap-1.5 rounded-full px-5 text-sm font-semibold text-white transition-transform duration-300 hover:-translate-y-0.5"
          >
            Book a Call
          </button>
        </div>
      </div>

      {/* PANEL — height animates 0 → auto */}
      <div id="nav-panel" className="js-panel h-0 overflow-hidden">
        <div className="flex flex-col gap-10 px-5 pb-16 sm:px-8 lg:flex-row lg:justify-between">
          <div className="flex flex-1 flex-col justify-between">
            {/* Big links */}
            <nav
              className="mt-6 flex flex-col"
              onMouseLeave={() => hoverBlur(null)}
            >
              {nav.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  data-href={item.href}
                  onMouseEnter={() => hoverBlur(item.href)}
                  onClick={() => setOpen(false)}
                  className="js-link flex overflow-hidden pr-8 pt-2.5 font-display text-[32px] font-light uppercase leading-none text-foreground lg:pr-[2vw] lg:text-[5vw]"
                >
                  {/* One span per character so they can stagger independently. Spaces become
                      non-breaking or they collapse once the spans are inline-block. */}
                  {item.label.split("").map((ch, i) => (
                    <span key={i} className="js-char inline-block will-change-[transform,opacity]">
                      {ch === " " ? " " : ch}
                    </span>
                  ))}
                </Link>
              ))}
            </nav>

            {/* Footer lines */}
            <div className="mt-10 flex flex-wrap justify-between gap-y-2 text-xs uppercase text-mist lg:mt-16">
              {[
                ["Email", site.email, `mailto:${site.email}`],
                ["Phone", site.phone, site.phoneHref],
                ["WhatsApp", "Message us", site.whatsappHref],
                ["Location", site.location, null],
              ].map(([label, value, href]) => (
                <ul key={label} className="w-1/2 overflow-hidden lg:w-auto">
                  <li className="js-footer-item will-change-[transform,opacity]">
                    <span className="text-mist-dim">{label}: </span>
                    {href ? (
                      <a
                        href={href}
                        {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                        className="-my-2 inline-block py-2 normal-case text-foreground underline-offset-4 hover:underline"
                      >
                        {value}
                      </a>
                    ) : (
                      value
                    )}
                  </li>
                </ul>
              ))}
              <ul className="w-1/2 overflow-hidden lg:w-auto">
                <li className="js-footer-item flex gap-4 will-change-[transform,opacity]">
                  {/* `-my-1 py-1` grows these to a 24px+ tap target (WCAG 2.2 2.5.8) with the
                      negative margin cancelling the padding back out of the layout. */}
                  <Link href="/privacy" onClick={() => setOpen(false)} className="-my-2.5 inline-block py-2.5 hover:text-foreground">Privacy</Link>
                  <Link href="/terms" onClick={() => setOpen(false)} className="-my-2.5 inline-block py-2.5 hover:text-foreground">Terms</Link>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Dark backdrop below the bar — grows to cover the page while the menu is open. */}
      <div className="js-backdrop pointer-events-none absolute left-0 top-full h-0 w-full bg-black/50" />
    </header>
  );
}
