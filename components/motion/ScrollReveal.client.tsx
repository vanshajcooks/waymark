"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

interface ScrollRevealProps {
  children: React.ReactNode;
  selector?: string;
  className?: string;
  stagger?: number;
}

/**
 * GSAP ScrollTrigger staggered reveal wrapper.
 * Safely uses gsap.context() for React 19 StrictMode cleanup and
 * automatically respects prefers-reduced-motion.
 */
export default function ScrollReveal({
  children,
  selector = "[data-wm-reveal]",
  className = "",
  stagger = 0.06,
}: ScrollRevealProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      const targets = el.querySelectorAll(selector);
      if (targets.length === 0) return;

      gsap.fromTo(
        targets,
        { opacity: 0, y: 14 },
        {
          opacity: 1,
          y: 0,
          duration: 0.42,
          stagger,
          ease: "power2.out",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: el,
            start: "top 92%",
            once: true,
          },
        }
      );
    }, el);

    return () => ctx.revert();
  }, [selector, stagger]);

  return (
    <div ref={containerRef} className={className}>
      {children}
    </div>
  );
}
