"""Template balasan bot (Bahasa Indonesia). Format *tebal* ala WhatsApp."""

ORDER_TYPE_LABEL = {
    "makan_di_tempat": "Makan di tempat",
    "bungkus": "Bungkus",
    "pickup_gojek": "Pick-up Gojek",
}
SPICE_LABEL = {
    "tidak_pedas": "tidak pedas",
    "sedang": "sedang",
    "pedas": "pedas",
    "extra_pedas": "extra pedas",
}
CATEGORY_LABEL = {
    "sate": "Sate Taichan",
    "minuman": "Minuman",
    "pelengkap": "Pelengkap",
    "add_on": "Tambahan",
}

HOURS = "Taichan Kating buka setiap hari pukul *18.00–23.59 WIB*, di seberang Pom Bensin Dramaga."

HELP = (
    "Contoh pesan:\n"
    "• _taichan crispy 2 pedas, es teh 2, bungkus_\n"
    "• _menu_ untuk lihat menu & harga\n"
    "• _cek antrean_ untuk lihat posisi pesananmu"
)

GREETING = "Halo kak, selamat datang di *Taichan Kating*! 🍢\nMau pesan apa hari ini?\n\n" + HELP

OUT_OF_SCOPE = (
    "Maaf kak, aku asisten pemesanan Taichan Kating, jadi cuma bisa bantu soal *pesanan, menu, "
    "harga, jam buka, dan antrean* ya 🙏\nKetik _menu_ kalau mau lihat daftar menu."
)

NOT_UNDERSTOOD = (
    "Maaf kak, aku belum menangkap pesanannya. Tulis nama menu dan jumlahnya ya.\n\n" + HELP
)

AI_DOWN = (
    "Maaf kak, asisten pesanan sedang gangguan. Pesanmu belum tercatat. "
    "Coba kirim ulang beberapa menit lagi atau pesan langsung di warung ya 🙏"
)

API_DOWN = (
    "Maaf kak, sistem antrean sedang gangguan jadi pesanan *belum* tercatat. "
    "Balas *YA* lagi beberapa saat lagi untuk mencoba ulang, atau *BATAL*."
)

MENU_DOWN = "Maaf kak, daftar menu belum bisa diambil sekarang. Coba lagi beberapa menit lagi ya 🙏"

NOTHING_TO_CONFIRM = "Belum ada pesanan yang menunggu konfirmasi kak. Mau pesan apa? 😊"

DRAFT_EXPIRED = (
    "Ringkasan pesanan sebelumnya sudah kedaluwarsa, jadi belum dipesan. "
    "Kirim ulang pesanannya ya kak."
)

MENU_HINT = "Ketik _menu_ untuk lihat menu yang tersedia, lalu kirim ulang pesanannya ya."

NON_TEXT = "Maaf kak, untuk sekarang aku hanya bisa membaca pesan teks ya."

CANCELLED = "Oke kak, pesanan dibatalkan. Kalau mau pesan lagi tinggal ketik menunya ya."

NO_ORDER_YET = "Kakak belum punya pesanan lewat chat ini hari ini. Mau pesan apa? 😊"

CONFIRM_HINT = "Balas *YA* untuk pesan, atau *BATAL* untuk membatalkan."


def rupiah(n: int) -> str:
    return "Rp" + f"{n:,}".replace(",", ".")


def menu_list(menus: list[dict]) -> str:
    lines = ["*Menu Taichan Kating*"]
    for cat, label in CATEGORY_LABEL.items():
        rows = [m for m in menus if m.get("category") == cat]
        if rows:
            lines.append(f"\n_{label}_")
            lines += [f"• {m['name']} — {rupiah(m['price'])}" for m in rows]
    lines.append("\nLevel pedas sate: tidak pedas / sedang / pedas / extra pedas.")
    return "\n".join(lines)
