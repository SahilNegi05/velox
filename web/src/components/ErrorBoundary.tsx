import React, { Component, ErrorInfo, ReactNode } from 'react';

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
    error: null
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
        <div className="min-h-screen bg-background-app text-text-main flex flex-col items-center justify-center p-6 text-center font-sans selection:bg-primary/30">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-red-500/10 rounded-full blur-[100px] pointer-events-none"></div>
          
          <div className="max-w-md w-full bg-surface/50 backdrop-blur-xl border border-surface-border p-8 rounded-3xl shadow-2xl relative z-10">
            <div className="w-16 h-16 bg-red-500/10 text-red-500 rounded-2xl flex items-center justify-center mx-auto mb-6 border border-red-500/20">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold text-text-main mb-3">Application Error</h1>
            <p className="text-text-dim text-sm mb-6 leading-relaxed">
              We encountered an unexpected crash while rendering this view. Don't worry, your data is safe.
            </p>
            
            {this.state.error && (
              <div className="text-left bg-[#0A0A10] p-4 rounded-xl text-xs font-mono text-red-400 overflow-auto mb-6 border border-white/5 shadow-inner">
                <code>{this.state.error.message}</code>
              </div>
            )}
            
            <button
              onClick={() => window.location.reload()}
              className="w-full bg-text-main text-background-app py-3 rounded-xl font-bold hover:opacity-90 transition-opacity flex items-center justify-center gap-2"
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
