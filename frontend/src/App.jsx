import React, { useState } from 'react'
import { Utensils, Users, ClipboardList, CheckCircle2, ShoppingBag } from 'lucide-react'

export default function App() {
  const [activeTab, setActiveTab] = useState('kasir')

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      {/* Top Navbar */}
      <header className="sticky top-0 z-50 bg-white border-b border-slate-200 px-4 py-3 shadow-sm">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-amber-500 text-white p-2 rounded-xl shadow-sm">
              <Utensils className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900 leading-tight">Taichan Kating</h1>
              <p className="text-xs text-slate-500">Sistem Pesanan & Antrean Digital</p>
            </div>
          </div>

          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-medium">
            <button
              onClick={() => setActiveTab('kasir')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all ${
                activeTab === 'kasir'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Kasir</span>
            </button>
            <button
              onClick={() => setActiveTab('antrean-karyawan')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all ${
                activeTab === 'antrean-karyawan'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ClipboardList className="w-4 h-4" />
              <span>Dapur/Karyawan</span>
            </button>
            <button
              onClick={() => setActiveTab('status-pembeli')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all ${
                activeTab === 'status-pembeli'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Cek Antrean</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-5xl mx-auto p-4 md:p-6">
        {activeTab === 'kasir' && (
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <ShoppingBag className="w-5 h-5 text-amber-500" />
              <h2 className="text-base font-semibold text-slate-900">Input Pesanan Baru (Kasir)</h2>
            </div>
            <p className="text-sm text-slate-500 mb-6">
              Halaman ini disiapkan untuk pencatatan pesanan Taichan Kating (Minggu 1).
            </p>

            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Setup Frontend Berhasil!</p>
                <p className="text-xs text-amber-800 mt-1">
                  Stack: React 19 + Vite + Tailwind CSS v4 + Lucide Icons. Siap digunakan untuk pengembangan komponen input pesanan dan integrasi API.
                </p>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'antrean-karyawan' && (
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
            <div className="flex items-center gap-2 mb-2">
              <ClipboardList className="w-5 h-5 text-indigo-500" />
              <h2 className="text-base font-semibold text-slate-900">Daftar Antrean & Status Pesanan (Karyawan)</h2>
            </div>
            <p className="text-sm text-slate-500">
              Jadwal pengerjaan: Minggu 2 (antre &rarr; diproses &rarr; siap &rarr; selesai).
            </p>
          </div>
        )}

        {activeTab === 'status-pembeli' && (
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
            <div className="flex items-center gap-2 mb-2">
              <Users className="w-5 h-5 text-emerald-500" />
              <h2 className="text-base font-semibold text-slate-900">Status & Posisi Antrean (Pelanggan)</h2>
            </div>
            <p className="text-sm text-slate-500">
              Jadwal pengerjaan: Minggu 2 (akses via link/QR pembeli).
            </p>
          </div>
        )}
      </main>
    </div>
  )
}
