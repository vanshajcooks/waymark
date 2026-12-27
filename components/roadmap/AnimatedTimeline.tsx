"use client";

import ScrollReveal from "../motion/ScrollReveal.client";

export default function AnimatedTimeline({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ScrollReveal selector="[data-wm-step]" stagger={0.07} className="relative">
      {children}
    </ScrollReveal>
  );
}
