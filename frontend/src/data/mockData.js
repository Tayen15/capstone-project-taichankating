export const INITIAL_MENU = [
  {
    id: 'orig',
    name: 'Sate Taichan Original',
    price: 25000,
    category: 'sate',
    description: '10 tusuk sate ayam taichan bakar gurih pedas khas Kating',
    image: 'https://lh3.googleusercontent.com/aida/ALJJyrD49kI2jamOrwRYTKU6NIygag_UHNu5y8pJoPFYqkZwXjPiDtGmRtkHfHdIZ6r7Xdcmfauex34_y9e6OJkxeobcJ8cJssykiAhFM2WZ6eQclRl3n2hN2W7YWkp2Hk2THVdloj_lnt65WplJWsJqezfRECaKK4UOY6Mf6XfxZ10d-6ZvwbnZucAawiNwdB3odgoY4bKE2e2OvCHMczTHg83ED5tAyrT73pg3Kc-YPT_qIwRxGemz9W9Y4i1nCKAISw'
  },
  {
    id: 'crispy',
    name: 'Taichan Crispy',
    price: 28000,
    category: 'sate',
    badge: 'Viral',
    description: '10 tusuk taichan crispy renyah di luar, juicy di dalam',
    image: 'https://lh3.googleusercontent.com/aida/ALJJyrBL2jTKJ_P4NKSkuXWb3vewXRxWwKgYOGUuGuLkmDUp_uDdtzWdzTGyKM08MMYtON5OoXSdJJAk9XcsPnSxqk1Qa7C3PAgyfpTkREAkPOyIEizOL-7jbk1LnOnDTzozaBFd9dG3We-V0EukIEIGxDlL3lSisXQDcj6R2lW3cNr6ssuOQUTofIaC6oca1IvoIsXmDsgObz50UfCdJWTMMXRrGiajG_cr0Xf7ATz2gtmfnZF3eblTP6RP'
  },
  {
    id: 'kulit',
    name: 'Sate Kulit',
    price: 25000,
    category: 'sate',
    description: '10 tusuk sate kulit ayam garing gurih berbumbu',
    image: 'https://lh3.googleusercontent.com/aida/ALJJyrA7UeXEh3mVhsEuLDK5Fnn80RQrCO9iJS_Spt7N0RrwxbzAXYk54nlndbEJkOkFd44GcKFRqAwQfILC1c31ZXurN2IiZYpe3aDT-Skl43mzhRcU0040erBMGXS2yR7v2ekCGzpFvqUtKddMxH-dkTSpuNOiafz3sBLIu91eUVbqwwxFX639pa0TqrgghfVr9krScuie-YfUWihX394R4yoOr6XazP652SLaR7MFgU_9taMn_Q'
  },
  {
    id: 'lontong',
    name: 'Lontong',
    price: 5000,
    category: 'pelengkap',
    description: 'Lontong pulen daun pisang pendamping sate taichan',
    image: 'https://lh3.googleusercontent.com/aida/ALJJyrDIxquMPJeW5aPHnHKa_VfzUAJ8H6y9hY5gWlNThIWWGZeccfalECLauRVWuoqQcQGuj_hgmfVqAm_2mmL5rLBN6YZAE5PrKgEWHz45BDWZMew5QtWg5XE24Kp5-UTtsHGW4qa_oMo7cZPRKLHzKwBSozQ8Xqm9O9PDedItIusCUy0XmtVPMxu3fVhyHQKh4mCSQC55Ic_pR2Wf6qTG18UFIWZnOIC4hUL1YNHwht81Ww'
  },
  {
    id: 'jeruk',
    name: 'Es Jeruk',
    price: 8000,
    category: 'minuman',
    description: 'Es jeruk peras segar murni dingin menyegarkan',
    image: 'https://lh3.googleusercontent.com/aida/ALJJyrCPta2Pls-BWijQiOaG_StwqyfdgWajCqqJqABkHidMi9P_C0VSpaYdPqQris2FudUnc2YAaJpuu-Rz6IjTgOewP70WQrKOlsrKYP3gR4_9ORCiQdjUmP-H8jI8zuiLRDGnr92efl1rmsEGHuvagj7TqtVq62a036x6YqJ10Q_RT7dg_CO4EZAkyMqw0olRT_MsYXIbHKd3Ld58wHDkLBStKbpiH4f-qcDxUI_Nm90WqWI'
  }
];

export const INITIAL_ORDERS = [
  {
    id: '014',
    number: '#014',
    customer: 'Raka',
    channel: 'WhatsApp',
    type: 'Bungkus',
    payment: 'Lunas - QRIS',
    status: 'diproses', // 'antre' | 'diproses' | 'siap' | 'selesai'
    time: '21:14',
    items: [
      { id: 'crispy', name: 'Taichan Crispy', qty: 2, price: 28000, spice: 'Pedas', sambalDipisah: true, note: 'Goreng agak garing' },
      { id: 'lontong', name: 'Lontong', qty: 1, price: 5000 },
      { id: 'jeruk', name: 'Es Jeruk', qty: 1, price: 8000 }
    ],
    total: 69000,
    condiments: {
      sambal: true,
      jerukNipis: true,
      bumbuAsin: false,
      bawangGoreng: false
    }
  },
  {
    id: '015',
    number: '#015',
    customer: 'Kasir #015',
    channel: 'Kasir',
    type: 'Makan di Tempat',
    payment: 'Lunas - Tunai',
    status: 'antre',
    time: '21:18',
    items: [
      { id: 'crispy', name: 'Taichan Crispy', qty: 1, price: 28000, spice: 'Pedas' },
      { id: 'orig', name: 'Sate Taichan Original', qty: 1, price: 25000, spice: 'Sedang' },
      { id: 'lontong', name: 'Lontong', qty: 1, price: 5000 }
    ],
    total: 58000,
    condiments: null
  },
  {
    id: '013',
    number: '#013',
    customer: 'Dina',
    channel: 'Kasir',
    type: 'Makan di Tempat',
    payment: 'Lunas - QRIS',
    status: 'siap',
    time: '21:05',
    items: [
      { id: 'crispy', name: 'Taichan Crispy', qty: 1, price: 28000 },
      { id: 'jeruk', name: 'Es Jeruk', qty: 1, price: 8000 }
    ],
    total: 36000,
    condiments: null
  },
  {
    id: '012',
    number: '#012',
    customer: 'Gojek (Anton)',
    channel: 'Pick-up Gojek',
    type: 'Pick-up Gojek',
    payment: 'Lunas - App',
    status: 'selesai',
    time: '20:50',
    items: [
      { id: 'orig', name: 'Sate Taichan Original', qty: 2, price: 25000 },
      { id: 'lontong', name: 'Lontong', qty: 2, price: 5000 }
    ],
    total: 60000,
    condiments: {
      sambal: true,
      jerukNipis: true,
      bumbuAsin: true,
      bawangGoreng: true
    }
  },
  {
    id: '011',
    number: '#011',
    customer: 'Bayu',
    channel: 'Kasir',
    type: 'Bungkus',
    payment: 'Lunas - Tunai',
    status: 'selesai',
    time: '20:35',
    items: [
      { id: 'kulit', name: 'Sate Kulit', qty: 1, price: 25000 },
      { id: 'orig', name: 'Sate Taichan Original', qty: 1, price: 25000 }
    ],
    total: 50000,
    condiments: {
      sambal: true,
      jerukNipis: true,
      bumbuAsin: true,
      bawangGoreng: false
    }
  },
  {
    id: '010',
    number: '#010',
    customer: 'Citra',
    channel: 'WhatsApp',
    type: 'Bungkus',
    payment: 'Lunas - QRIS',
    status: 'selesai',
    time: '20:20',
    items: [
      { id: 'crispy', name: 'Taichan Crispy', qty: 2, price: 28000 }
    ],
    total: 56000,
    condiments: {
      sambal: true,
      jerukNipis: true,
      bumbuAsin: true,
      bawangGoreng: true
    }
  }
];

export function formatRp(number) {
  return 'Rp ' + Number(number || 0).toLocaleString('id-ID');
}
