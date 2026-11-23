import React, { createContext, useContext, useState, useEffect } from 'react';
import { INITIAL_MENU, INITIAL_ORDERS } from '../data/mockData';

const OrderContext = createContext();

export function OrderProvider({ children }) {
  // Local storage synced orders
  const [orders, setOrders] = useState(() => {
    const saved = localStorage.getItem('tk_orders');
    return saved ? JSON.parse(saved) : INITIAL_ORDERS;
  });

  useEffect(() => {
    localStorage.setItem('tk_orders', JSON.stringify(orders));
  }, [orders]);

  // Active tab state: 'kasir' | 'detail-konfirmasi' | 'antrean-karyawan' | 'status-pembeli' | 'rekap-penjualan'
  const [activeTab, setActiveTab] = useState('kasir');

  // Cart state: item counts { [id]: number }
  const [cart, setCart] = useState({
    orig: 1,
    crispy: 1,
    lontong: 1,
    kulit: 0,
    jeruk: 0
  });

  // Order customization state
  const [orderType, setOrderType] = useState('Makan di Tempat'); // 'Makan di Tempat' | 'Bungkus' | 'Pick-up Gojek'
  const [customerName, setCustomerName] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('QRIS');

  // Item-level customizations
  const [spiceLevels, setSpiceLevels] = useState({
    crispy: 'Pedas',
    orig: 'Sedang',
    kulit: 'Pedas'
  });
  const [sambalDipisah, setSambalDipisah] = useState(true);
  const [menuNotes, setMenuNotes] = useState({
    crispy: 'Catatan: Goreng agak garing'
  });

  // Takeaway condiments checklist
  const [condiments, setCondiments] = useState({
    sambal: true,
    jerukNipis: true,
    bumbuAsin: true,
    bawangGoreng: false
  });

  // Public tracker target order ID
  const [trackingOrderId, setTrackingOrderId] = useState('014');

  // Toast banner notification
  const [toast, setToast] = useState({
    show: true,
    queueNumber: '#015',
    message: 'Pesanan tersimpan! Antrean #015',
    subMessage: 'Siap diteruskan ke panggangan dapur.'
  });

  const updateCartQty = (id, delta) => {
    setCart(prev => ({
      ...prev,
      [id]: Math.max(0, (prev[id] || 0) + delta)
    }));
  };

  const setCartItemQty = (id, qty) => {
    setCart(prev => ({
      ...prev,
      [id]: Math.max(0, qty)
    }));
  };

  const resetCart = () => {
    setCart({
      orig: 0,
      crispy: 0,
      lontong: 0,
      kulit: 0,
      jeruk: 0
    });
    setCustomerName('');
  };

  const calculateTotal = () => {
    return INITIAL_MENU.reduce((sum, item) => {
      const qty = cart[item.id] || 0;
      return sum + qty * item.price;
    }, 0);
  };

  const getCartItemsList = () => {
    return INITIAL_MENU.filter(m => (cart[m.id] || 0) > 0).map(m => ({
      id: m.id,
      name: m.name,
      qty: cart[m.id],
      price: m.price,
      spice: spiceLevels[m.id] || 'Sedang',
      sambalDipisah: m.category === 'sate' ? sambalDipisah : undefined,
      note: menuNotes[m.id] || ''
    }));
  };

  const totalItemsCount = Object.values(cart).reduce((a, b) => a + b, 0);

  // Create new order
  const submitOrder = (customType = orderType) => {
    const items = getCartItemsList();
    if (items.length === 0) return null;

    const nextNum = (orders.length + 10).toString().padStart(3, '0');
    const now = new Date();
    const timeStr = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace('.', ':');

    const newOrder = {
      id: nextNum,
      number: `#${nextNum}`,
      customer: customerName.trim() || `Pelanggan #${nextNum}`,
      channel: customType === 'Pick-up Gojek' ? 'Pick-up Gojek' : 'Kasir',
      type: customType,
      payment: `Lunas - ${paymentMethod}`,
      status: 'antre',
      time: timeStr,
      items: items,
      total: calculateTotal(),
      condiments: customType === 'Bungkus' || customType === 'Pick-up Gojek' ? { ...condiments } : null
    };

    setOrders(prev => [newOrder, ...prev]);
    setTrackingOrderId(nextNum);
    setToast({
      show: true,
      queueNumber: `#${nextNum}`,
      message: `Pesanan tersimpan! Antrean #${nextNum}`,
      subMessage: 'Siap diteruskan ke panggangan dapur.'
    });

    resetCart();
    return newOrder;
  };

  // Kitchen status updater
  const updateOrderStatus = (orderId, newStatus) => {
    setOrders(prev => prev.map(order => (
      order.id === orderId ? { ...order, status: newStatus } : order
    )));
  };

  // Toggle condiment for takeaway order
  const toggleOrderCondiment = (orderId, key) => {
    setOrders(prev => prev.map(order => {
      if (order.id !== orderId || !order.condiments) return order;
      return {
        ...order,
        condiments: {
          ...order.condiments,
          [key]: !order.condiments[key]
        }
      };
    }));
  };

  return (
    <OrderContext.Provider
      value={{
        menu: INITIAL_MENU,
        orders,
        activeTab,
        setActiveTab,
        cart,
        updateCartQty,
        setCartItemQty,
        resetCart,
        totalItemsCount,
        calculateTotal,
        getCartItemsList,
        orderType,
        setOrderType,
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
        trackingOrderId,
        setTrackingOrderId,
        toast,
        setToast,
        submitOrder,
        updateOrderStatus,
        toggleOrderCondiment
      }}
    >
      {children}
    </OrderContext.Provider>
  );
}

export function useOrders() {
  const context = useContext(OrderContext);
  if (!context) {
    throw new Error('useOrders must be used within OrderProvider');
  }
  return context;
}
