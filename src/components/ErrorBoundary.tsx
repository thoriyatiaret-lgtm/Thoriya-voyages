import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error?.message || 'Unexpected error' };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('THORIYA VOYAGES ErrorBoundary:', error, info.componentStack);
  }

  handleReload = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.reload();
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      let friendly = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed?.error) {
          friendly = `${parsed.operationType || 'operation'} — ${parsed.path || ''}: ${parsed.error}`;
        }
      } catch {
        // plain error message
      }

      return (
        <div className="min-h-screen bg-[#FAF7F4] text-[#1F0B0D] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E6DDD6] rounded-xl p-8 text-center">
            <div className="w-12 h-12 rounded-full bg-[#F4E6E7] text-[#660A12] flex items-center justify-center mx-auto mb-5">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="font-display text-2xl font-bold text-[#1F0B0D] mb-2">
              حدث خطأ غير متوقع / Une erreur est survenue
            </h2>
            <p className="text-sm text-[#70585B] font-mono break-words mb-6 bg-[#FAF7F4] p-3 rounded-lg border border-[#E6DDD6]">
              {friendly}
            </p>
            <button
              onClick={this.handleReload}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#660A12] text-[#FAF7F4] rounded-lg text-sm font-medium hover:bg-[#4E070D] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>إعادة التحميل / Recharger</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
