"use client";

import { useEffect, useRef } from "react";

/**
 * Types its children in when they scroll into view. The server renders them
 * visible; they are only hidden once script is running, the element is still
 * below the fold and the visitor has not asked for reduced motion.
 */
export function Reveal({ children, ...props }: React.ComponentProps<"div">) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight) return;

    let settle = 0;
    el.dataset.reveal = "pending";
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        el.dataset.reveal = "in";
        observer.disconnect();
        // Drop the marker once played, so content expanded later does not replay it.
        settle = window.setTimeout(() => delete el.dataset.reveal, 1200);
      },
      { rootMargin: "0px 0px -40px 0px" }
    );
    observer.observe(el);

    return () => {
      observer.disconnect();
      window.clearTimeout(settle);
      delete el.dataset.reveal;
    };
  }, []);

  return (
    <div ref={ref} {...props}>
      {children}
    </div>
  );
}
