"use client";

import React, { Component, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("[ErrorBoundary]", error, info.componentStack);
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div role="alert" className="mx-auto max-w-xl px-5 sm:px-8 py-16">
          <div className="border-l-2 border-[color:var(--press)] pl-5">
            <h2 className="text-xl font-semibold">{this.props.fallbackTitle || "Something went wrong"}</h2>
            <p className="mt-2 text-muted leading-relaxed">
              This part of the page stopped working. The rest of the site is fine.
            </p>
            <button
              type="button"
              onClick={this.handleRetry}
              className="keycap mt-5 h-11 px-5 rounded-md border border-slate-700 hover:border-fg font-semibold"
            >
              Try again
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
