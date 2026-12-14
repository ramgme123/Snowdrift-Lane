import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  public state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'Unexpected display error',
    };
  }

  public componentDidCatch(error: unknown) {
    console.error('App runtime boundary caught error:', error);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleResetAndReload = () => {
    try {
      localStorage.removeItem('snowdrift_lane_progress_v1');
      localStorage.removeItem('snowdrift_lane_runs_v1');
      localStorage.removeItem('snowdrift_lane_missions_v1');
    } catch {
      // Ignore storage errors
    }
    window.location.reload();
  };

  public render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="w-full h-full flex items-center justify-center bg-slate-950 text-slate-100 p-4">
        <div className="max-w-md w-full rounded-2xl border-2 border-amber-400/70 bg-slate-900 p-5 shadow-2xl space-y-3 text-center">
          <h2 className="font-display text-lg font-bold text-amber-300">
            Snowdrift Lane Recovery
          </h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            A graphics or browser state interruption occurred. Reload to resume smoothly.
          </p>
          {this.state.message && (
            <p className="text-[11px] font-mono text-slate-400 truncate px-2">
              {this.state.message}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={this.handleReload}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-sky-500 border-2 border-sky-700 border-b-4 text-white cursor-pointer"
            >
              Reload Game
            </button>
            <button
              type="button"
              onClick={this.handleResetAndReload}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-800 border-2 border-slate-600 text-slate-200 cursor-pointer"
            >
              Reset Cache & Reload
            </button>
          </div>
        </div>
      </div>
    );
  }
}
