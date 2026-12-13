"use client";

import { MotionConfig } from "framer-motion";

/** Makes the existing framer-motion transitions follow the system setting. */
export function MotionPreferences({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
