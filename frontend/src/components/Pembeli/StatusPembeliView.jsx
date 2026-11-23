import React, { useState } from 'react';
import { Flame, Check, Hourglass, Utensils, CheckCircle2, QrCode, X } from 'lucide-react';
import { useOrders } from '../../context/OrderContext';
import { formatRp } from '../../data/mockData';

export default function StatusPembeliView() {
  const { orders, trackingOrderId, setTrackingOrderId } = useOrders();
  const [showQrisModal, setShowQrisModal] = useState(false);

  // Find current order or fallback to first active or first order
  const currentOrder = orders.find(o => o.id === trackingOrderId) || orders[0];

  // Calculate queue position (how many orders are ahead with status 'antre' or 'diproses')
  const activeQueueList = orders.filter(o => o.status === 'antre' || o.status === 'diproses');
  const orderIndexInQueue = activeQueueList.findIndex(o => o.id === currentOrder?.id);
  const ordersAhead = orderIndexInQueue > 0 ? orderIndexInQueue : 0;

  // Status step index: 0 = antre, 1 = diproses, 2 = siap, 3 = selesai
  const statusStepMap = {
    'antre': 0,
    'diproses': 1,
    'siap': 2,
    'selesai': 3
  };
  const currentStep = currentOrder ? (statusStepMap[currentOrder.status] ?? 0) : 0;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col pb-24 md:pb-12">
      {/* Standalone Public Header */}
      <header className="bg-[#121212] text-white border-b border-slate-700/40 shadow-sm">
        <div className="max-w-5xl mx-auto px-4 md:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-primary text-white flex items-center justify-center shrink-0 shadow-sm">
              <Flame className="w-5 h-5 fill-current" />
            </div>
            <span className="font-headline font-bold text-sm md:text-base text-white tracking-tight">
              Taichan Kating • Dramaga
            </span>
          </div>

          <div className="flex items-center gap-3">
            {/* Switch order dropdown */}
            <select
              value={trackingOrderId}
              onChange={(e) => setTrackingOrderId(e.target.value)}
              className="bg-slate-800 text-slate-200 text-xs px-2.5 py-1 rounded-lg border border-slate-700 outline-none cursor-pointer"
            >
              {orders.map(o => (
                <option key={o.id} value={o.id}>
                  Antrean {o.number} ({o.customer})
                </option>
              ))}
            </select>

            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-950/80 text-emerald-300 border border-emerald-500/30 text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>Live</span>
            </span>
          </div>
        </div>
      </header>

      {/* Main Public Tracker Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 md:px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Hero Queue Card */}
        <section className="lg:col-span-7 bg-white text-slate-900 rounded-3xl border border-slate-200 p-6 md:p-8 shadow-sm flex flex-col items-center text-center gap-6">
          <div className="flex flex-col items-center gap-1">
            <span className="font-headline font-bold text-sm text-slate-500 uppercase tracking-wide">
              Nomor Antrean Anda
            </span>
            <h1 className="font-display font-extrabold text-5xl md:text-7xl text-primary tabular-nums tracking-tight">
              {currentOrder?.number || '#000'}
            </h1>
            <p className="font-body text-sm text-slate-600 mt-1">
              Atas Nama: <span className="font-semibold text-slate-900">{currentOrder?.customer}</span>
            </p>
          </div>

          {/* Live Position Pill */}
          <div className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full font-headline text-sm font-bold ${
            currentOrder?.status === 'siap'
              ? 'bg-emerald-100 text-emerald-900 border border-emerald-200'
              : currentOrder?.status === 'selesai'
              ? 'bg-slate-100 text-slate-700'
              : 'bg-amber-100 text-amber-900 border border-amber-200'
          }`}
          >
            {currentOrder?.status === 'siap' ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                <span>Pesanan Siap Diambil di Meja Kasir!</span>
              </>
            ) : currentOrder?.status === 'selesai' ? (
              <>
                <Check className="w-4 h-4 text-slate-600" />
                <span>Pesanan Selesai. Selamat Menikmati!</span>
              </>
            ) : ordersAhead > 0 ? (
              <>
                <Hourglass className="w-4 h-4 text-amber-700 animate-spin" style={{ animationDuration: '3s' }} />
                <span>{ordersAhead} antrean lagi di depan Anda</span>
              </>
            ) : (
              <>
                <Flame className="w-4 h-4 text-primary fill-current" />
                <span>Giliran Anda! Sedang disiapkan di dapur</span>
              </>
            )}
          </div>

          {/* Visual 4-Step Progress Tracker */}
          <div className="w-full pt-6 border-t border-slate-100">
            <div className="grid grid-cols-4 gap-2 items-start">
              {[
                { step: 0, title: 'Antre', icon: Hourglass },
                { step: 1, title: 'Sedang Dibakar', icon: Flame },
                { step: 2, title: 'Siap Diambil', icon: Utensils },
                { step: 3, title: 'Selesai', icon: CheckCircle2 }
              ].map(s => {
                const isDone = currentStep > s.step;
                const isCurrent = currentStep === s.step;
                const Icon = s.icon;

                let iconContainerClass = 'bg-slate-100 text-slate-400 border border-slate-200';
                if (isDone) {
                  iconContainerClass = 'bg-emerald-100 text-emerald-800 border-emerald-300';
                } else if (isCurrent) {
                  iconContainerClass = 'bg-blue-600 text-white ring-4 ring-blue-100 shadow-md shadow-blue-500/20';
                }

                return (
                  <div key={s.step} className="flex flex-col items-center gap-2">
                    <div className={`w-11 h-11 rounded-full flex items-center justify-center transition-all ${iconContainerClass}`}
                    >
                      {isDone ? (
                        <Check className="w-5 h-5 stroke-[2.5]" />
                      ) : (
                        <Icon className={`w-5 h-5 ${isCurrent && s.step === 1 ? 'animate-pulse' : ''}`} />
                      )}
                    </div>
                    <span className={`font-headline text-xs text-center leading-tight ${
                      isCurrent ? 'font-bold text-blue-600' : isDone ? 'font-semibold text-slate-700' : 'text-slate-400'
                    }`}
                    >
                      {s.title}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Order Detail Card */}
        <section className="lg:col-span-5 bg-white text-slate-900 rounded-3xl border border-slate-200 p-6 shadow-sm flex flex-col gap-4">
          <header className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h2 className="font-headline font-bold text-base text-slate-900">Detail Pesanan</h2>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">
              {currentOrder?.type}
            </span>
          </header>

          <div className="flex flex-col gap-2.5">
            {currentOrder?.items.map((it, idx) => (
              <div key={idx} className="flex items-center justify-between text-sm font-body">
                <span className="text-slate-700 font-medium">
                  {it.qty}x {it.name}
                </span>
                <span className="font-headline font-bold text-slate-900 tabular-nums">
                  {formatRp(it.price * it.qty)}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
            <span className="font-body text-sm text-slate-500 font-medium">Total Pembayaran</span>
            <span className="font-headline font-extrabold text-xl text-slate-900 tabular-nums">
              {formatRp(currentOrder?.total)}
            </span>
          </div>

          {/* Payment Status */}
          <div className="flex flex-col gap-3 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-500 font-medium">Status Bayar</span>
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{currentOrder?.payment}</span>
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowQrisModal(true)}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-slate-50 text-slate-800 border border-slate-200 hover:bg-slate-100 text-xs font-bold font-headline transition-all active:scale-[0.98]"
            >
              <QrCode className="w-4 h-4 text-primary" />
              <span>Lihat QRIS / Bukti Pembayaran</span>
            </button>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="max-w-5xl w-full mx-auto px-4 pb-6 text-center text-xs text-slate-400">
        Halaman diperbarui otomatis secara live. Tunjukkan nomor antrean ini saat pesanan Anda dipanggil.
      </footer>

      {/* QRIS Modal */}
      {showQrisModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white text-slate-900 rounded-3xl p-6 max-w-sm w-full shadow-2xl flex flex-col items-center gap-4 text-center">
            <div className="w-full flex justify-between items-center">
              <span className="font-headline font-bold text-base">QRIS Taichan Kating</span>
              <button
                type="button"
                onClick={() => setShowQrisModal(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="w-52 h-52 bg-slate-100 rounded-2xl flex flex-col items-center justify-center border-2 border-dashed border-slate-300 p-4">
              <QrCode className="w-32 h-32 text-slate-800" />
              <span className="text-xs font-mono text-slate-500 mt-2">NMID: ID1029384819</span>
            </div>
            <div>
              <p className="font-headline font-extrabold text-lg text-primary">
                {formatRp(currentOrder?.total)}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Status: <span className="text-emerald-700 font-bold">{currentOrder?.payment}</span>
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
