import React from 'react';
import { CheckCircle2, X, ArrowRight } from 'lucide-react';
import { useOrders } from '../context/OrderContext';

export default function Toast() {
  const { toast, setToast, setActiveTab, setTrackingOrderId } = useOrders();

  if (!toast?.show) return null;

  const handleViewQueue = () => {
    if (toast.queueNumber) {
      const cleanId = toast.queueNumber.replace('#', '');
      setTrackingOrderId(cleanId);
    }
    setActiveTab('antrean-karyawan');
  };

  return (
    <div role="status" aria-live="polite" className="max-w-7xl w-full mx-auto px-4 md:px-6 pt-4 animate-in fade-in slide-in-from-top-2 duration-200">
      <div className="bg-[#121212] text-white rounded-2xl p-4 shadow-xl border border-slate-700/50 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <p className="font-headline font-bold text-sm md:text-base text-white">
              Pesanan tersimpan! Antrean <span className="text-amber-300 font-mono font-extrabold tabular-nums">{toast.queueNumber}</span>
            </p>
            <p className="font-body text-xs md:text-sm text-slate-300">
              {toast.subMessage || 'Siap diteruskan ke panggangan dapur.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleViewQueue}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors"
          >
            <span>Lihat di Dapur</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setToast(prev => ({ ...prev, show: false }))}
            aria-label="Tutup notifikasi"
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
