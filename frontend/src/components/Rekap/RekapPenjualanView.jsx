import React from 'react';
import { Calendar, DollarSign, Receipt, Flame, ChevronDown } from 'lucide-react';
import { useOrders } from '../../context/OrderContext';
import { formatRp } from '../../data/mockData';

export default function RekapPenjualanView() {
  const { orders } = useOrders();

  // Compute metrics from current orders
  const currentOrdersTotal = orders.reduce((acc, o) => acc + (o.total || 0), 0);
  const baseOmzet = 1250000;
  const totalOmzet = baseOmzet + currentOrdersTotal;

  const totalTransaksi = 22 + orders.length;
  const waOrders = orders.filter(o => o.channel === 'WhatsApp').length + 8;
  const kasirOrders = totalTransaksi - waOrders;

  // Kanal breakdown count
  const dineInCount = orders.filter(o => o.type === 'Makan di Tempat').length + 10;
  const bungkusCount = orders.filter(o => o.type === 'Bungkus').length + 8;
  const gojekCount = orders.filter(o => o.type === 'Pick-up Gojek').length + 4;
  const sumKanal = dineInCount + bungkusCount + gojekCount || 1;

  const dineInPct = Math.round((dineInCount / sumKanal) * 100);
  const bungkusPct = Math.round((bungkusCount / sumKanal) * 100);
  const gojekPct = 100 - dineInPct - bungkusPct;

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-6 py-6 flex flex-col gap-6 pb-24 md:pb-8">
      {/* Top Bar with Title & Date Picker Pill */}
      <section className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-headline font-extrabold text-xl md:text-2xl text-slate-900">
          Rekap Penjualan
        </h1>
        <button
          type="button"
          className="inline-flex items-center gap-2 min-h-[40px] px-4 py-1.5 rounded-full bg-white text-slate-800 border border-slate-200 shadow-sm hover:bg-slate-50 transition-colors text-xs md:text-sm font-headline font-bold"
        >
          <Calendar className="w-4 h-4 text-primary" />
          <span>Hari Ini, 23 Nov 2026</span>
          <ChevronDown className="w-4 h-4 text-slate-400" />
        </button>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: 2x2 KPI Cards + Order Channel Breakdown */}
        <div className="lg:col-span-6 flex flex-col gap-6">
          {/* 2x2 KPI Summary Cards */}
          <section className="grid grid-cols-2 gap-4 items-stretch">
            <article className="bg-white text-slate-900 rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-2 h-full">
              <header className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 font-label">Total Omzet</span>
                <div className="w-8 h-8 rounded-full bg-red-50 text-primary flex items-center justify-center">
                  <DollarSign className="w-4 h-4" />
                </div>
              </header>
              <p className="font-headline font-extrabold text-xl md:text-2xl text-slate-900 tabular-nums">
                {formatRp(totalOmzet)}
              </p>
            </article>

            <article className="bg-white text-slate-900 rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-2 h-full">
              <header className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 font-label">Total Transaksi</span>
                <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Receipt className="w-4 h-4" />
                </div>
              </header>
              <p className="font-headline font-extrabold text-xl md:text-2xl text-slate-900 tabular-nums">
                {totalTransaksi} Pesanan
              </p>
            </article>

            <article className="bg-white text-slate-900 rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-2 h-full">
              <header className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 font-label">Pesanan Kasir vs WA</span>
                <div className="w-8 h-8 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Receipt className="w-4 h-4" />
                </div>
              </header>
              <p className="font-headline font-bold text-base md:text-lg text-slate-900 tabular-nums">
                {kasirOrders} Kasir • {waOrders} WA
              </p>
            </article>

            <article className="bg-white text-slate-900 rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-2 h-full">
              <header className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 font-label">Menu Terlaris</span>
                <div className="w-8 h-8 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center">
                  <Flame className="w-4 h-4 fill-amber-500" />
                </div>
              </header>
              <p className="font-headline font-bold text-sm md:text-base text-slate-900">
                Taichan Crispy <span className="text-xs text-slate-500 font-normal">({42 + orders.length} porsi)</span>
              </p>
            </article>
          </section>

          {/* Horizontal Bar Breakdown Card */}
          <section className="bg-white text-slate-900 rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col gap-4">
            <h2 className="font-headline font-bold text-base text-slate-900">
              Rincian Kanal Pesanan
            </h2>

            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs md:text-sm">
                  <span className="font-body text-slate-700">Makan di Tempat</span>
                  <span className="font-headline font-bold text-slate-900 tabular-nums">
                    {dineInCount} pesanan ({dineInPct}%)
                  </span>
                </div>
                <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full bg-primary rounded-full transition-all duration-500" style={{ width: `${dineInPct}%` }}></div>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs md:text-sm">
                  <span className="font-body text-slate-700">Bungkus</span>
                  <span className="font-headline font-bold text-slate-900 tabular-nums">
                    {bungkusCount} pesanan ({bungkusPct}%)
                  </span>
                </div>
                <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full bg-amber-400 rounded-full transition-all duration-500" style={{ width: `${bungkusPct}%` }}></div>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs md:text-sm">
                  <span className="font-body text-slate-700">Pick-up Gojek</span>
                  <span className="font-headline font-bold text-slate-900 tabular-nums">
                    {gojekCount} pesanan ({gojekPct}%)
                  </span>
                </div>
                <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full bg-blue-600 rounded-full transition-all duration-500" style={{ width: `${gojekPct}%` }}></div>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Right Column: Daily Transaction History List */}
        <section className="lg:col-span-6 bg-white text-slate-900 rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-headline font-bold text-base text-slate-900">
              Riwayat Transaksi
            </h2>
            <span className="font-headline text-xs text-slate-500 tabular-nums">
              {orders.length} transaksi tercatat
            </span>
          </div>

          <div className="flex flex-col divide-y divide-slate-100 max-h-[560px] overflow-y-auto pr-1">
            {orders.map(order => (
              <div key={order.id} className="py-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="font-headline font-extrabold text-base text-slate-900 tabular-nums min-w-[42px]">
                    {order.number}
                  </span>
                  <div className="flex flex-col">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        {order.time}
                      </span>
                      <span className="px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
                        {order.channel}
                      </span>
                    </div>
                    <span className="font-body text-xs md:text-sm text-slate-700">
                      {order.customer} • {order.type}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1">
                  <span className="font-headline font-bold text-sm text-slate-900 tabular-nums">
                    {formatRp(order.total)}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                    {order.payment}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
