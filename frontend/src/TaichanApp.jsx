import React from 'react';
import { OrderProvider, useOrders } from './context/OrderContext';
import Header from './components/Header';
import Toast from './components/Toast';
import KasirView from './components/Kasir/KasirView';
import DetailKonfirmasiModal from './components/Kasir/DetailKonfirmasiModal';
import AntreanKaryawanView from './components/Antrean/AntreanKaryawanView';
import StatusPembeliView from './components/Pembeli/StatusPembeliView';
import RekapPenjualanView from './components/Rekap/RekapPenjualanView';

function MainContent() {
  const { activeTab } = useOrders();

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#121212] font-body antialiased">
      {/* Top Header Navigation (shown on staff views) */}
      {activeTab !== 'status-pembeli' && <Header />}

      {/* Toast Notification Banner */}
      {activeTab !== 'status-pembeli' && <Toast />}

      {/* Dynamic Views */}
      {activeTab === 'kasir' && <KasirView />}
      {activeTab === 'detail-konfirmasi' && <DetailKonfirmasiModal />}
      {activeTab === 'antrean-karyawan' && <AntreanKaryawanView />}
      {activeTab === 'status-pembeli' && <StatusPembeliView />}
      {activeTab === 'rekap-penjualan' && <RekapPenjualanView />}
    </div>
  );
}

export default function TaichanApp() {
  return (
    <OrderProvider>
      <MainContent />
    </OrderProvider>
  );
}
