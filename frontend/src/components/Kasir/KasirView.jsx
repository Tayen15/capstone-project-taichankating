import React, { useState } from 'react';
import { Plus, Minus, User, Ticket, Flame, Settings2, Loader2, AlertCircle } from 'lucide-react';
import { useOrders } from '../../context/OrderContext';
import { formatRp } from '../../data/mockData';

export default function KasirView() {
  const {
    menu,
    cart,
    updateCartQty,
    totalItemsCount,
    calculateTotal,
    orderType,
    setOrderType,
    customerName,
    setCustomerName,
    submitOrder,
    isSubmitting,
    submitError,
    setActiveTab
  } = useOrders();

  const [selectedCategory, setSelectedCategory] = useState('all');

  const filteredMenu = selectedCategory === 'all'
    ? menu
    : menu.filter(item => item.category === selectedCategory);

  const cartItemsList = menu.filter(item => (cart[item.id] || 0) > 0);
  const total = calculateTotal();

  const handleDirectSubmit = async () => {
    await submitOrder();
  };

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start pb-24 md:pb-8">
      {/* Left Column: Category Filters + Menu Grid */}
      <section className="lg:col-span-7 xl:col-span-8 flex flex-col gap-5">
        {/* Category Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1" role="tablist" aria-label="Kategori Menu">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`inline-flex items-center justify-center min-h-[40px] px-5 py-2 rounded-full font-headline text-sm font-semibold whitespace-nowrap transition-all ${
              selectedCategory === 'all'
                ? 'bg-primary text-white shadow-sm'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            Semua
          </button>
          <button
            type="button"
            onClick={() => setSelectedCategory('sate')}
            className={`inline-flex items-center justify-center min-h-[40px] px-5 py-2 rounded-full font-headline text-sm font-semibold whitespace-nowrap transition-all ${
              selectedCategory === 'sate'
                ? 'bg-primary text-white shadow-sm'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            Sate Taichan
          </button>
          <button
            type="button"
            onClick={() => setSelectedCategory('pelengkap')}
            className={`inline-flex items-center justify-center min-h-[40px] px-5 py-2 rounded-full font-headline text-sm font-semibold whitespace-nowrap transition-all ${
              selectedCategory === 'pelengkap'
                ? 'bg-primary text-white shadow-sm'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            Pelengkap
          </button>
          <button
            type="button"
            onClick={() => setSelectedCategory('minuman')}
            className={`inline-flex items-center justify-center min-h-[40px] px-5 py-2 rounded-full font-headline text-sm font-semibold whitespace-nowrap transition-all ${
              selectedCategory === 'minuman'
                ? 'bg-primary text-white shadow-sm'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            Minuman
          </button>
        </div>

        {/* Food Menu Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 items-stretch">
          {filteredMenu.map(item => {
            const qty = cart[item.id] || 0;
            const isViral = item.badge === 'Viral';

            return (
              <article
                key={item.id}
                className={`bg-white text-slate-900 rounded-2xl p-3.5 shadow-sm flex flex-col justify-between gap-3 h-full transition-all hover:shadow-md ${
                  isViral ? 'border-2 border-primary relative' : 'border border-slate-200'
                }`}
              >
                <div className="flex flex-col gap-2.5">
                  <div className="relative rounded-xl overflow-hidden bg-slate-100 aspect-[4/3]">
                    <img
                      src={item.image}
                      alt={item.name}
                      className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
                      loading="lazy"
                    />
                    {isViral && (
                      <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-300 text-amber-950 text-xs font-bold shadow-sm">
                        <Flame className="w-3.5 h-3.5 fill-amber-950" />
                        <span>Viral</span>
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 className="font-headline font-bold text-sm text-slate-900 leading-snug line-clamp-1">
                      {item.name}
                    </h3>
                    <span className="inline-flex mt-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-headline text-xs font-bold tabular-nums">
                      {formatRp(item.price)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-1 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => updateCartQty(item.id, -1)}
                    aria-label={`Kurangi ${item.name}`}
                    disabled={qty === 0}
                    className={`w-9 h-9 rounded-full flex items-center justify-center transition-all ${
                      qty === 0
                        ? 'bg-slate-100 text-slate-300 cursor-not-allowed'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 active:scale-90'
                    }`}
                  >
                    <Minus className="w-4 h-4" />
                  </button>

                  <span className="font-headline font-bold text-sm text-slate-900 tabular-nums min-w-[24px] text-center">
                    {qty}
                  </span>

                  <button
                    type="button"
                    onClick={() => updateCartQty(item.id, 1)}
                    aria-label={`Tambah ${item.name}`}
                    className="w-9 h-9 rounded-full bg-primary text-white flex items-center justify-center hover:bg-red-700 active:scale-90 transition-all shadow-sm shadow-red-500/20"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Right Column / Sticky Order Summary */}
      <aside className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-24">
        <div className="bg-white text-slate-900 rounded-2xl border border-slate-200 p-5 shadow-lg flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-headline font-bold text-base text-slate-900">Ringkasan Pesanan</h2>
            <span className="font-headline text-xs px-2.5 py-1 rounded-full bg-red-100 text-primary font-bold tabular-nums">
              {totalItemsCount} item
            </span>
          </div>

          {/* Order Type Segmented Switcher */}
          <div role="tablist" aria-label="Jenis Pesanan" className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200/80">
            {['Makan di Tempat', 'Bungkus', 'Pick-up Gojek'].map(type => (
              <button
                key={type}
                role="tab"
                aria-selected={orderType === type}
                type="button"
                onClick={() => setOrderType(type)}
                className={`px-1.5 py-2 rounded-lg font-headline text-xs font-bold transition-all text-center leading-tight ${
                  orderType === type
                    ? 'bg-amber-300 text-amber-950 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                }`}
              >
                {type}
              </button>
            ))}
          </div>

          {/* Optional Customer Name Input */}
          <div>
            <label htmlFor="customer-name" className="sr-only">Nama Pemesan / Driver</label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="customer-name"
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Nama Pemesan / Driver (Opsional)"
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-body text-sm placeholder:text-slate-400 focus:bg-white focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all"
              />
            </div>
          </div>

          {/* Itemized Summary */}
          <div className="flex flex-col gap-2 py-3 border-y border-slate-100 max-h-60 overflow-y-auto">
            {cartItemsList.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4">
                Belum ada menu dipilih. Klik tombol + pada menu.
              </p>
            ) : (
              cartItemsList.map(item => (
                <div key={item.id} className="flex items-center justify-between text-sm font-body">
                  <span className="text-slate-700 font-medium">
                    {cart[item.id]}x {item.name}
                  </span>
                  <span className="font-headline font-bold text-slate-900 tabular-nums">
                    {formatRp(cart[item.id] * item.price)}
                  </span>
                </div>
              ))
            )}
          </div>

          {/* Subtotal */}
          <div className="flex items-center justify-between">
            <span className="font-body text-sm text-slate-500 font-medium">Total</span>
            <span className="font-headline font-extrabold text-xl text-slate-900 tabular-nums">
              {formatRp(total)}
            </span>
          </div>

          {/* Error Feedback */}
          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          {/* Action CTAs */}
          <div className="flex flex-col gap-2 pt-1">
            <button
              type="button"
              onClick={() => setActiveTab('detail-konfirmasi')}
              disabled={totalItemsCount === 0 || isSubmitting}
              className={`w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-300 font-headline text-sm font-bold transition-all ${
                totalItemsCount === 0 || isSubmitting
                  ? 'bg-slate-100 text-slate-400 cursor-not-allowed border-slate-200'
                  : 'bg-slate-50 text-slate-800 hover:bg-slate-100 active:scale-[0.98]'
              }`}
            >
              <Settings2 className="w-4 h-4 text-slate-600" />
              <span>Kustomisasi &amp; Bumbu Lengkap</span>
            </button>

            <button
              type="button"
              onClick={handleDirectSubmit}
              disabled={isSubmitting}
              className={`w-full inline-flex items-center justify-center gap-2 min-h-[50px] px-4 py-3 rounded-xl font-headline text-sm font-bold shadow-md transition-all ${
                isSubmitting
                  ? 'bg-red-400 text-white cursor-wait shadow-none'
                  : totalItemsCount === 0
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
                <>
                  <Ticket className="w-5 h-5" />
                  <span>Simpan Pesanan &amp; Ambil Antrean</span>
                </>
              )}
            </button>
          </div>
        </div>
      </aside>
    </main>
  );
}
