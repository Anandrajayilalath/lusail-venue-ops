import { Component } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

// Catches any runtime error inside a tab and shows a recovery screen instead
// of a blank page.
export class TabErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Tab crashed:', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-8 text-center">
          <AlertTriangle className="mx-auto text-rose-300" size={28} />
          <h3 className="mt-3 text-sm font-semibold text-rose-200">
            This section ran into a problem
          </h3>
          <p className="mt-1 text-xs text-rose-200/70 max-w-sm mx-auto">
            Something unexpected happened while loading this tab. Your data is
            safe — try again, or switch to another tab and come back.
          </p>
          {this.state.error?.message && (
            <pre className="mt-3 mx-auto max-w-md overflow-x-auto text-left text-[11px] text-rose-200/80 bg-slate-950/60 border border-rose-500/30 rounded-lg px-3 py-2 whitespace-pre-wrap break-words">
              {this.state.error.message}
            </pre>
          )}
          <button
            onClick={() => this.setState({ error: null })}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-medium px-3.5 py-2 transition"
          >
            <RotateCcw size={13} /> Try Again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
