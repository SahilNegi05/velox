import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught component error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="selection:bg-primary/30 flex min-h-screen flex-col items-center justify-center bg-background-app p-6 text-center font-sans text-text-main">
          <div className="pointer-events-none absolute left-1/2 top-0 h-[300px] w-[600px] -translate-x-1/2 rounded-full bg-red-500/10 blur-[100px]"></div>

          <div className="bg-surface/50 relative z-10 w-full max-w-md rounded-3xl border border-surface-border p-8 shadow-2xl backdrop-blur-xl">
            <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-red-500/20 bg-red-500/10 text-red-500">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-8 w-8"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                />
              </svg>
            </div>
            <h1 className="mb-3 text-2xl font-bold text-text-main">Application Error</h1>
            <p className="mb-6 text-sm leading-relaxed text-text-dim">
              We encountered an unexpected crash while rendering this view. Don't worry, your data
              is safe.
            </p>

            {this.state.error && (
              <div className="mb-6 overflow-auto rounded-xl border border-white/5 bg-[#0A0A10] p-4 text-left font-mono text-xs text-red-400 shadow-inner">
                <code>{this.state.error.message}</code>
              </div>
            )}

            <button
              onClick={() => window.location.reload()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-text-main py-3 font-bold text-background-app transition-opacity hover:opacity-90"
            >
              Refresh Application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
