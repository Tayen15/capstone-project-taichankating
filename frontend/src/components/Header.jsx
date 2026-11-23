import React from 'react';
import { Flame, ShoppingBag, Receipt, BarChart2, Users } from 'lucide-react';
import { useOrders } from '../context/OrderContext';

export default function Header() {
  const { activeTab, setActiveTab, orders } = useOrders();
  const activeCount = orders.filter(o => o.status !== 'selesai').length;

  return (
    <>
      {/* Shared Staff Top Header */}
      <header className="sticky top-0 z-30 bg-[#121212] text-white border-b border-slate-700/40 shadow-md">
        <div className="max-w-7xl mx-auto px-4 md:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center shrink-0 shadow-sm shadow-red-900/50">
              <Flame className="w-5 h-5 fill-current" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-headline font-bold text-base text-white tracking-tight">Taichan Kating</span>
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-950/80 text-emerald-300 border border-emerald-500/30 text-xs font-semibold">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                  <span>Buka</span>
                </span>
              </div>
              <p className="text-xs text-slate-400 font-medium">Dramaga, Bogor • 23 Nov 2026</p>
            </div>
          </div>

          {/* Desktop Navigation (Tabs) */}
          <nav aria-label="Navigasi Staf Desktop" className="hidden md:flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('kasir')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full font-headline text-sm font-semibold transition-all ${
                activeTab === 'kasir' || activeTab === 'detail-konfirmasi'
                  ? 'bg-primary text-white shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-white/10'
              }`}
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Kasir (POS)</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('antrean-karyawan')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full font-headline text-sm font-semibold transition-all ${
                activeTab === 'antrean-karyawan'
                  ? 'bg-primary text-white shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-white/10'
              }`}
            >
              <Receipt className="w-4 h-4" />
              <span>Antrean Dapur</span>
              {activeCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-amber-400 text-amber-950 text-xs font-bold">
                  {activeCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('rekap-penjualan')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full font-headline text-sm font-semibold transition-all ${
                activeTab === 'rekap-penjualan'
                  ? 'bg-primary text-white shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-white/10'
              }`}
            >
              <BarChart2 className="w-4 h-4" />
              <span>Rekap Penjualan</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('status-pembeli')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full font-headline text-sm font-semibold transition-all ${
                activeTab === 'status-pembeli'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-white/10'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Cek Antrean Pembeli</span>
            </button>
          </nav>
        </div>
      </header>

      {/* Mobile Sticky Bottom Navigation */}
      <nav aria-label="Navigasi Staf Mobile" className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 shadow-xl">
        <div className="grid grid-cols-4 h-16">
          <button
            type="button"
            onClick={() => setActiveTab('kasir')}
            className={`flex flex-col items-center justify-center gap-1 ${
              activeTab === 'kasir' || activeTab === 'detail-konfirmasi' ? 'text-primary font-bold' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <ShoppingBag className="w-5 h-5" />
            <span className="text-[11px]">Kasir</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('antrean-karyawan')}
            className={`flex flex-col items-center justify-center gap-1 relative ${
              activeTab === 'antrean-karyawan' ? 'text-primary font-bold' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <Receipt className="w-5 h-5" />
            <span className="text-[11px]">Antrean</span>
            {activeCount > 0 && (
              <span className="absolute top-2 right-4 w-4 h-4 rounded-full bg-amber-500 text-amber-950 text-[10px] font-bold flex items-center justify-center">
                {activeCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('rekap-penjualan')}
            className={`flex flex-col items-center justify-center gap-1 ${
              activeTab === 'rekap-penjualan' ? 'text-primary font-bold' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <BarChart2 className="w-5 h-5" />
            <span className="text-[11px]">Rekap</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('status-pembeli')}
            className={`flex flex-col items-center justify-center gap-1 ${
              activeTab === 'status-pembeli' ? 'text-blue-600 font-bold' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <Users className="w-5 h-5" />
            <span className="text-[11px]">Pembeli</span>
          </button>
        </div>
      </nav>
    </>
  );
}
