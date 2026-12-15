import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected application error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application ErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage) as { error?: string };
        if (parsed?.error) {
          friendly = parsed.error;
        }
      } catch {
        // use raw message
      }

      return (
        <div className="min-h-screen bg-light-background flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-light-surface-container-lowest border border-light-outline-variant rounded-xl shadow-lg p-6 flex flex-col gap-4">
            <div className="flex items-center gap-2.5 text-light-error">
              <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
                error
              </span>
              <h2 className="font-headline text-title-lg text-deep-navy">
                Something Went Wrong
              </h2>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {friendly}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="self-start px-5 py-2.5 rounded-md bg-deep-navy text-pure-white font-body text-label-md font-semibold hover:bg-light-primary transition-colors"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
