"""Skema request/response layanan AI. Kontrak lengkap: docs/api-contract.md#layanan-ai.

JSON memakai camelCase (sama dengan API utama). Field Python tetap snake_case.
Bentuk `OrderDraft` sengaja sama dengan body `POST /v1/orders` di API utama,
supaya bot bisa meneruskannya apa adanya setelah pembeli konfirmasi.
"""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel


class Schema(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


# Label awal. Label final mengikuti dataset intent (T24); ubah di sini dan di kontrak.
Intent = Literal[
    "pesan",
    "tanya_menu",
    "tanya_harga",
    "tanya_jam_buka",
    "cek_antrean",
    "sapaan",
    "di_luar_konteks",
]

# Sama dengan packages/shared/src/domain.ts
OrderType = Literal["makan_di_tempat", "bungkus", "pickup_gojek"]
SpiceLevel = Literal["tidak_pedas", "sedang", "pedas", "extra_pedas"]
MenuCategory = Literal["sate", "minuman", "pelengkap", "add_on"]


class ChatText(Schema):
    text: str = Field(min_length=1, max_length=1000, examples=["kak taichan crispy 2 pedes ya"])


class IntentResult(Schema):
    intent: Intent
    confidence: float = Field(ge=0, le=1)
    out_of_scope: bool = Field(description="True kalau bot harus menolak dengan sopan")


class MenuRef(Schema):
    id: str = Field(examples=["M04"])
    name: str = Field(examples=["Taichan Crispy"])
    category: MenuCategory


class ExtractRequest(ChatText):
    menus: list[MenuRef] = Field(
        min_length=1, description="Menu aktif dari GET /v1/menus (API utama)"
    )


class OrderItemDraft(Schema):
    menu_id: str
    quantity: int = Field(ge=1, le=100)
    spice_level: SpiceLevel | None = None
    sambal_dipisah: bool | None = None
    note: str | None = Field(default=None, max_length=200)


class OrderDraft(Schema):
    type: OrderType
    items: list[OrderItemDraft]
    customer_name: str | None = Field(default=None, max_length=60)
    note: str | None = Field(default=None, max_length=300)


ExtractEngine = Literal["gemini", "rules"]


class ExtractResult(Schema):
    order: OrderDraft | None = Field(description="None kalau tidak ada item yang dikenali")
    unmatched: list[str] = Field(description="Potongan teks yang tidak cocok dengan menu mana pun")
    confidence: float = Field(ge=0, le=1)
    # Field tambahan T31 (aditif, klien lama boleh mengabaikan).
    out_of_scope: bool = Field(
        default=False,
        description="True kalau pesan tidak berhubungan dengan pemesanan di Taichan Kating; "
        "bot menolak dengan sopan",
    )
    engine: ExtractEngine = Field(
        default="rules",
        description="Mesin yang menghasilkan draf: `gemini` atau `rules` (cadangan tanpa LLM)",
    )


class Health(Schema):
    status: Literal["ok", "degraded"]
    model_loaded: bool


class ErrorBody(Schema):
    code: str
    message: str
    details: object | None = None


class ErrorResponse(Schema):
    error: ErrorBody
