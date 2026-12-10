import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  friendlyMessage: string;
  isQuotaError: boolean;
}

export class FirebaseErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    friendlyMessage: '',
    isQuotaError: false,
  };

  public static getDerivedStateFromError(error: Error): State {
    const raw = error?.message || 'Terjadi gangguan sinkronisasi data.';
    let friendly = 'Terjadi gangguan sementara pada halaman ini.';
    let isQuotaError = false;

    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.error === 'string') {
        const errText = parsed.error.toLowerCase();
        if (errText.includes('quota')) {
          isQuotaError = true;
          friendly =
            'Kuota baca/tulis harian Cloud Firestore gratis sudah mencapai batas hari ini dan akan reset otomatis besok. Progres lokal di server tetap aman!';
        } else if (errText.includes('permission')) {
          friendly =
            'Akses Cloud Sync membutuhkan akun Google Orang Tua/Admin yang terverifikasi. Data belajar di server tetap aman.';
        } else {
          friendly = `Sinkronisasi Cloud tertunda (${parsed.operationType || 'sync'}). Data lokal tetap aman.`;
        }
      }
    } catch {
      if (raw.toLowerCase().includes('quota')) {
        isQuotaError = true;
        friendly =
          'Kuota harian Cloud Firestore mencapai batas sementara. Data belajar tetap aman di penyimpanan lokal server.';
      }
    }

    return {
      hasError: true,
      friendlyMessage: friendly,
      isQuotaError,
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('FirebaseErrorBoundary caught error:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, friendlyMessage: '', isQuotaError: false });
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
          <div className="max-w-md w-full rounded-3xl border border-amber-200 bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  {this.state.isQuotaError
                    ? 'Batas Kuota Harian Cloud Tercapai'
                    : 'Sinkronisasi Cloud Perlu Dimuat Ulang'}
                </h2>
                <p className="text-xs text-slate-500">PintarVerse · Dunia Belajar, Arena Juara</p>
              </div>
            </div>

            <p className="text-sm leading-relaxed text-slate-600">{this.state.friendlyMessage}</p>

            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={this.handleReset}
                className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-sky-700 transition-colors cursor-pointer"
              >
                <RefreshCw className="h-4 w-4" />
                Lanjutkan Belajar
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Muat Ulang Halaman
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
