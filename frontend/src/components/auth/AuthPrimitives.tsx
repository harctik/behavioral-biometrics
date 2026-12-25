"use client";

import React from "react";
import { cn } from "@/lib/utils";

export function AuthInput(props: React.ComponentProps<"input">) {
  const { className, ...rest } = props;
  return (
    <input
      className={cn(
        "w-full h-11 rounded-md border border-slate-700 px-3.5 text-sm text-fg placeholder:text-slate-600",
        "focus:border-fg transition-colors",
        "disabled:opacity-50 disabled:cursor-not-allowed",
        className
      )}
      {...rest}
    />
  );
}

export function AuthButton(props: React.ComponentProps<"button">) {
  const { className, ...rest } = props;
  return (
    <button
      className={cn(
        "keycap w-full bg-fg hover:bg-white text-black font-semibold h-11 rounded-md",
        "flex items-center justify-center gap-2",
        "disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-fg",
        className
      )}
      {...rest}
    />
  );
}

export function AuthInlineMessage({
  tone,
  children,
}: {
  tone: "error" | "success" | "info";
  children: React.ReactNode;
}) {
  // Errors take the amber key colour, a confirmation takes the plain text
  // colour and background information stays quiet.
  const rule = tone === "error" ? "border-[color:var(--press)]" : tone === "success" ? "border-fg" : "border-slate-600";

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn("text-sm leading-relaxed border-l-2 bg-surface-2 py-3 px-4 rounded-r-md text-fg", rule)}
    >
      {children}
    </div>
  );
}
