import React, { useState } from 'react';
import { CheckCircle2, ExternalLink } from 'lucide-react';
import { useOrders } from '../../context/OrderContext';

export default function AntreanKaryawanView() {
  const { orders, updateOrderStatus, toggleOrderCondiment, setActiveTab, setTrackingOrderId } = useOrders();
  const [filter, setFilter] = useState('all'); // 'all' | 'antre' | 'diproses' | 'siap' | 'selesai'

  const activeOrdersCount = orders.filter(o => o.status !== 'selesai').length;
  const countByStatus = {
    all: orders.length,
    antre: orders.filter(o => o.status === 'antre').length,
    diproses: orders.filter(o => o.status === 'diproses').length,
    siap: orders.filter(o => o.status === 'siap').length,
    selesai: orders.filter(o => o.status === 'selesai').length
  };

  const filteredOrders = filter === 'all'
    ? orders
    : orders.filter(o => o.status === filter);

  const handleTrackBuyer = (orderId) => {
    setTrackingOrderId(orderId);
    setActiveTab('status-pembeli');
  };

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-6 py-6 flex flex-col gap-6 pb-24 md:pb-8">
      {/* Top Summary + Status Filter Tabs */}
      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="font-headline font-extrabold text-xl md:text-2xl text-slate-900">
              Antrean Dapur
            </h1>
            <p className="font-body text-xs md:text-sm text-slate-500">
              Diurutkan berdasarkan waktu masuk pesanan
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-100 text-blue-900 text-xs md:text-sm font-headline font-bold tabular-nums">
            <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse"></span>
            <span>{activeOrdersCount} Aktif</span>
          </span>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1" role="tablist" aria-label="Filter Status Antrean">
          {[
            { key: 'all', label: `Semua (${orders.length})` },
            { key: 'antre', label: `Antre (${countByStatus.antre})` },
            { key: 'diproses', label: `Diproses (${countByStatus.diproses})` },
            { key: 'siap', label: `Siap (${countByStatus.siap})` },
            { key: 'selesai', label: `Selesai (${countByStatus.selesai})` }
          ].map(tab => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`inline-flex items-center justify-center min-h-[40px] px-5 py-2 rounded-full font-headline text-sm font-semibold whitespace-nowrap transition-all ${
                filter === tab.key
                  ? 'bg-primary text-white shadow-sm'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {/* Queue Cards Stack */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        {filteredOrders.length === 0 ? (
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-400">
            Tidak ada pesanan pada status ini.
          </div>
        ) : (
          filteredOrders.map(order => {
            const isDiproses = order.status === 'diproses';
            const isSiap = order.status === 'siap';
            const isBungkus = order.type === 'Bungkus' || order.type === 'Pick-up Gojek';

            const cardBorderClass = isDiproses
              ? 'border-2 border-blue-600 ring-2 ring-blue-100'
              : isSiap
              ? 'border-2 border-emerald-500 ring-2 ring-emerald-100'
              : 'border border-slate-200';

            const itemsSummary = order.items.map(it => `${it.qty}x ${it.name}`).join(', ');

            return (
              <article
                key={order.id}
                className={`bg-white text-slate-900 rounded-2xl p-5 shadow-sm flex flex-col gap-4 transition-all hover:shadow-md ${cardBorderClass}`}
              >
                {/* Card Header */}
                <header className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-headline font-extrabold text-2xl text-slate-900 tabular-nums">
                      {order.number}
                    </span>
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-label text-xs font-semibold">
                      {order.channel}
                    </span>
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold ${
                      isBungkus ? 'bg-amber-100 text-amber-900' : 'bg-slate-100 text-slate-700'
                    }`}
                    >
                      {order.type}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{order.payment}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleTrackBuyer(order.id)}
                      title="Lihat Tampilan Pembeli"
                      className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </header>

                {/* Customer & Items */}
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <p className="font-headline font-bold text-sm text-slate-900">
                      Pemesan: <span className="text-slate-800">{order.customer}</span>
                    </p>
                    <span className="text-xs text-slate-400 font-mono">{order.time}</span>
                  </div>
                  <p className="font-body text-sm text-slate-700">
                    {itemsSummary}
                  </p>
                  {order.items.some(i => i.note) && (
                    <div className="mt-1 p-2 bg-amber-50 rounded-lg border border-amber-200/80 text-amber-900 text-xs font-medium">
                      {order.items.filter(i => i.note).map(i => `${i.name}: ${i.note}`).join(' • ')}
                    </div>
                  )}
                </div>

                {/* Takeaway Condiment Checklist Box (if bungkus) */}
                {isBungkus && order.condiments && (
                  <div className="bg-slate-50 rounded-xl border border-slate-200 p-3.5 flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className="font-headline font-bold text-xs text-slate-900">
                        Checklist Bumbu Bungkus
                      </span>
                      <span className="text-[11px] text-slate-500 font-medium">
                        Wajib cek sebelum ikat
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { key: 'sambal', label: 'Sambal Taichan' },
                        { key: 'jerukNipis', label: 'Jeruk Nipis' },
                        { key: 'bumbuAsin', label: 'Bumbu Asin' },
                        { key: 'bawangGoreng', label: 'Bawang Goreng' }
                      ].map(c => (
                        <label key={c.key} className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={!!order.condiments[c.key]}
                            onChange={() => toggleOrderCondiment(order.id, c.key)}
                            className="w-4 h-4 rounded text-primary border-slate-300 focus:ring-primary"
                          />
                          <span className="font-body text-xs text-slate-700">{c.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                {/* Step-by-step Status Progress Buttons */}
                <footer className="grid grid-cols-4 gap-1.5 pt-2 border-t border-slate-100">
                  {[
                    { key: 'antre', label: 'Antre', bg: 'bg-amber-400 text-amber-950 font-bold' },
                    { key: 'diproses', label: 'Diproses', bg: 'bg-blue-600 text-white font-bold' },
                    { key: 'siap', label: 'Siap', bg: 'bg-emerald-500 text-white font-bold' },
                    { key: 'selesai', label: 'Selesai', bg: 'bg-slate-700 text-white font-bold' }
                  ].map(step => {
                    const isActive = order.status === step.key;
                    return (
                      <button
                        key={step.key}
                        type="button"
                        onClick={() => updateOrderStatus(order.id, step.key)}
                        className={`min-h-[38px] px-2 py-1.5 rounded-xl text-xs transition-all ${
                          isActive
                            ? `${step.bg} shadow-sm`
                            : 'bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200'
                        }`}
                      >
                        {step.label}
                      </button>
                    );
                  })}
                </footer>
              </article>
            );
          })
        )}
      </section>
    </main>
  );
}
