import React from 'react';
import { ArrowLeft, Check, Plus, Minus, Trash2, Flame, Loader2, AlertCircle } from 'lucide-react';
import { useOrders } from '../../context/OrderContext';
import { formatRp } from '../../data/mockData';

export default function DetailKonfirmasiModal() {
  const {
    menu,
    cart,
    updateCartQty,
    setCartItemQty,
    calculateTotal,
    orderType,
    customerName,
    setCustomerName,
    paymentMethod,
    setPaymentMethod,
    spiceLevels,
    setSpiceLevels,
    sambalDipisah,
    setSambalDipisah,
    menuNotes,
    setMenuNotes,
    condiments,
    setCondiments,
    submitOrder,
    isSubmitting,
    submitError,
    setActiveTab
  } = useOrders();

  const SPICE_OPTIONS = ['Tidak Pedas', 'Sedang', 'Pedas', 'Extra Pedas'];
  const activeItems = menu.filter(m => (cart[m.id] || 0) > 0);
  const total = calculateTotal();

  const handleSpiceChange = (itemId, level) => {
    setSpiceLevels(prev => ({ ...prev, [itemId]: level }));
  };

  const handleNoteChange = (itemId, note) => {
    setMenuNotes(prev => ({ ...prev, [itemId]: note }));
  };

  const handleCondimentToggle = (key) => {
    setCondiments(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const handleConfirmOrder = async () => {
    const created = await submitOrder();
    if (created) {
      setActiveTab('antrean-karyawan');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-24 md:pb-12">
      {/* Contextual Task-Flow Header */}
      <header className="sticky top-0 z-30 bg-[#121212] text-white border-b border-slate-700/40 shadow-md">
        <div className="max-w-4xl mx-auto px-4 md:px-6 py-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('kasir')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-slate-200 hover:text-white hover:bg-white/10 transition-colors font-headline text-xs md:text-sm font-semibold"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Kasir</span>
          </button>
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-amber-300 text-amber-950 font-headline text-xs font-bold shadow-sm">
            {orderType}
          </span>
        </div>
        <div className="max-w-4xl mx-auto px-4 md:px-6 pb-3 pt-1">
          <h1 className="font-headline font-extrabold text-xl md:text-2xl text-white">
            Detail Pemesanan &amp; Konfirmasi
          </h1>
        </div>
      </header>

      {/* Main Single-Column Form */}
      <main className="max-w-4xl mx-auto px-4 md:px-6 py-6 flex flex-col gap-6">
        {/* Section 1: Itemized Customization List */}
        <section className="flex flex-col gap-4">
          <h2 className="font-headline font-bold text-base text-slate-900">
            Daftar Menu &amp; Kustomisasi
          </h2>

          {activeItems.length === 0 ? (
            <div className="bg-white rounded-2xl p-6 border border-slate-200 text-center text-slate-500 text-sm">
              Belum ada menu yang dipilih. Kembali ke kasir untuk memilih menu.
            </div>
          ) : (
            activeItems.map(item => {
              const qty = cart[item.id];
              const isSate = item.category === 'sate';
              const spice = spiceLevels[item.id] || 'Sedang';
              const note = menuNotes[item.id] || '';

              return (
                <article
                  key={item.id}
                  className="bg-white text-slate-900 rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col gap-4"
                >
                  <header className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-headline font-bold text-base text-slate-900">
                        {item.name} ({qty}x)
                      </h3>
                      {item.badge === 'Viral' && (
                        <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">
                          <Flame className="w-3 h-3 text-amber-700" />
                          <span>Viral</span>
                        </span>
                      )}
                    </div>
                    <span className="font-headline font-extrabold text-base text-slate-900 tabular-nums">
                      {formatRp(item.price * qty)}
                    </span>
                  </header>

                  {/* Sate Customizations: Spice & Sambal */}
                  {isSate && (
                    <>
                      <div className="flex flex-col gap-1.5">
                        <span className="text-xs font-semibold text-slate-500">Level Pedas</span>
                        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Level Pedas">
                          {SPICE_OPTIONS.map(opt => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => handleSpiceChange(item.id, opt)}
                              className={`min-h-[38px] px-3.5 py-1.5 rounded-full font-headline text-xs font-bold transition-all ${
                                spice === opt
                                  ? 'bg-primary text-white shadow-sm'
                                  : 'bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200'
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100">
                        <span className="text-sm font-medium text-slate-700">Sambal Dipisah</span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={sambalDipisah}
                          onClick={() => setSambalDipisah(!sambalDipisah)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-headline text-xs font-bold transition-all ${
                            sambalDipisah
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          <Check className={`w-3.5 h-3.5 ${sambalDipisah ? 'opacity-100' : 'opacity-0'}`} />
                          <span>{sambalDipisah ? 'ON' : 'OFF'}</span>
                        </button>
                      </div>
                    </>
                  )}

                  {/* Special Note Input */}
                  <div>
                    <label htmlFor={`note-${item.id}`} className="sr-only">Catatan Menu</label>
                    <input
                      id={`note-${item.id}`}
                      type="text"
                      value={note}
                      onChange={(e) => handleNoteChange(item.id, e.target.value)}
                      placeholder="Catatan khusus (misal: jangan terlalu gosong, saus dipisah)"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-body text-sm focus:bg-white focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all"
                    />
                  </div>

                  {/* Stepper & Delete Row */}
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.id, -1)}
                        className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center hover:bg-slate-200 transition-colors"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-headline font-bold text-sm tabular-nums min-w-[20px] text-center">
                        {qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.id, 1)}
                        className="w-8 h-8 rounded-full bg-primary text-white flex items-center justify-center hover:bg-red-700 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setCartItemQty(item.id, 0)}
                      className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-red-600 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Hapus</span>
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </section>

        {/* Section 2: Takeaway Condiment Checklist */}
        <section className="bg-white text-slate-900 rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-headline font-bold text-base text-slate-900">
              Checklist Bumbu &amp; Pelengkap Bungkus
            </h2>
            <span className="font-headline text-xs px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold">
              Wajib Cek
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Pastikan bumbu sudah masuk ke dalam kantong sebelum diikat rapi.
          </p>

          <div className="grid grid-cols-2 gap-3 pt-2">
            {[
              { key: 'sambal', label: 'Sambal Taichan' },
              { key: 'jerukNipis', label: 'Jeruk Nipis' },
              { key: 'bumbuAsin', label: 'Bumbu Asin' },
              { key: 'bawangGoreng', label: 'Bawang Goreng' }
            ].map(item => (
              <label key={item.key} className="flex items-center gap-2.5 p-2 rounded-xl border border-slate-100 hover:bg-slate-50 cursor-pointer transition-colors">
                <input
                  type="checkbox"
                  checked={!!condiments[item.key]}
                  onChange={() => handleCondimentToggle(item.key)}
                  className="w-5 h-5 rounded text-primary border-slate-300 focus:ring-primary"
                />
                <span className="font-body text-sm text-slate-800 font-medium">{item.label}</span>
              </label>
            ))}
          </div>
        </section>

        {/* Section 3: Customer & Payment */}
        <section className="bg-white text-slate-900 rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col gap-4">
          <h2 className="font-headline font-bold text-base text-slate-900">
            Pemesan &amp; Pembayaran
          </h2>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Nama Pelanggan / Nomor Meja
            </label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Contoh: Raka / Meja 04"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-body text-sm focus:bg-white focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Metode Pembayaran
            </label>
            <div className="grid grid-cols-2 gap-2">
              {['QRIS', 'Tunai'].map(method => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setPaymentMethod(method)}
                  className={`py-2.5 px-4 rounded-xl font-headline text-sm font-bold border transition-all ${
                    paymentMethod === method
                      ? 'bg-primary text-white border-primary shadow-sm'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {method}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
            <span className="font-body text-sm text-slate-500 font-medium">Total Pembayaran</span>
            <span className="font-headline font-extrabold text-2xl text-slate-900 tabular-nums">
              {formatRp(total)}
            </span>
          </div>

          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleConfirmOrder}
            disabled={isSubmitting}
            className={`w-full inline-flex items-center justify-center gap-2 min-h-[50px] px-6 py-3 rounded-xl font-headline text-sm font-bold shadow-md transition-all ${
              isSubmitting
                ? 'bg-red-400 text-white cursor-wait shadow-none'
                : activeItems.length === 0
                ? 'bg-slate-200 text-slate-600 hover:bg-slate-300 shadow-none'
                : 'bg-primary text-white hover:bg-red-700 active:scale-[0.98] shadow-red-500/20'
            }`}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Menyimpan Pesanan...</span>
              </>
            ) : (
              <span>Konfirmasi Pesanan &amp; Masuk Antrean Dapur</span>
            )}
          </button>
        </section>
      </main>
    </div>
  );
}
