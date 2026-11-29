import React from 'react';

interface ErrorBoundaryProps {
  sectionName?: string;
  children?: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

/**
 * Catches unexpected rendering errors within isolated dashboard sections
 * so a single visualization or widget fault never crashes the whole app.
 */
export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected rendering issue occurred.',
    };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error(
      `VayuCare ErrorBoundary (${this.props.sectionName ?? 'Section'}):`,
      error,
      info.componentStack
    );
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, errorMessage: null });
  };

  override render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <section
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-rose-950"
        >
          <h2 className="font-display text-lg font-semibold">
            {this.props.sectionName
              ? `${this.props.sectionName} encountered a display issue`
              : 'Something went wrong in this section'}
          </h2>
          <p className="mt-1 text-sm text-rose-900">
            {this.state.errorMessage ?? 'Please retry loading this view.'}
          </p>
          <button
            type="button"
            onClick={this.handleReset}
            className="mt-4 inline-flex min-h-[40px] items-center rounded-lg bg-rose-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-rose-800 focus-visible:outline-2 focus-visible:outline-rose-900"
          >
            Retry Section
          </button>
        </section>
      );
    }

    return this.props.children;
  }
}
