-- Master data Taichan Kating: kategori, menu & harga (IG @taichankating), condiments, meja, akun uji.
-- Asal: taichan_kating_full.sql (04_seed_master). Akun uji owner/kasir1/kasir2, password kating123 (HANYA dev/demo).
-- AUTO-GENERATED oleh data/generate_dummy.py — jangan edit manual
-- Master data Taichan Kating (menu & harga dari IG @taichankating)
-- Akun uji: owner / kasir1 / kasir2, password: kating123 (HANYA untuk dev/demo)
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgcrypto;  -- crypt()/gen_salt() untuk hash bcrypt

INSERT INTO menu_categories (category_id, name, sort_order) VALUES
  ('01a036dc-4380-7a3b-8199-c6b41c80317f', 'Taichan', 1),
  ('01a036dc-4768-7bdd-8fac-4ee446685257', 'Minuman', 2),
  ('01a036dc-4b50-7392-af22-582a23b8c1e9', 'Karbo', 3),
  ('01a036dc-4f38-71a3-af67-19acad3c2d6d', 'Tambahan', 4)
ON CONFLICT DO NOTHING;

INSERT INTO menus (menu_id, category_id, name, price) VALUES
  ('01a036dd-2de0-7e46-8590-67e08b9d2434', '01a036dc-4380-7a3b-8199-c6b41c80317f', 'Taichan Original', 20000),
  ('01a036dd-31c8-7972-8208-ba3c6c031199', '01a036dc-4380-7a3b-8199-c6b41c80317f', 'Taichan Kulit', 20000),
  ('01a036dd-35b0-707a-8dfe-2a2217fc695a', '01a036dc-4380-7a3b-8199-c6b41c80317f', 'Taichan Mix', 20000),
  ('01a036dd-3998-73b8-a687-7991815ef6d1', '01a036dc-4380-7a3b-8199-c6b41c80317f', 'Taichan Crispy', 23000),
  ('01a036dd-3d80-706c-8cb9-c18a8fadc1a6', '01a036dc-4380-7a3b-8199-c6b41c80317f', 'Taichan Telur Gulung', 23000),
  ('01a036dd-4168-7b74-ace2-8223a65ed389', '01a036dc-4768-7bdd-8fac-4ee446685257', 'Air Mineral', 4000),
  ('01a036dd-4550-78b8-8e1b-b2f86b65a6a4', '01a036dc-4768-7bdd-8fac-4ee446685257', 'Teh Manis', 5000),
  ('01a036dd-4938-772f-91cd-e06496da1dac', '01a036dc-4768-7bdd-8fac-4ee446685257', 'Teh Tawar', 5000),
  ('01a036dd-4d20-7cf3-806a-79c7de8a774b', '01a036dc-4768-7bdd-8fac-4ee446685257', 'Cappucino', 7000),
  ('01a036dd-5108-7c24-8a37-dbb1ce4a2bbd', '01a036dc-4768-7bdd-8fac-4ee446685257', 'Jeruk', 7000),
  ('01a036dd-54f0-7b2b-95c6-aa1d6c307511', '01a036dc-4b50-7392-af22-582a23b8c1e9', 'Nasi', 4000),
  ('01a036dd-58d8-7472-8dc7-b35e27cd8130', '01a036dc-4b50-7392-af22-582a23b8c1e9', 'Lontong', 4000),
  ('01a036dd-5cc0-7f50-958a-c3dec37459ee', '01a036dc-4b50-7392-af22-582a23b8c1e9', 'Mie', 4000),
  ('01a036dd-60a8-71a2-9850-ba9f17be3111', '01a036dc-4f38-71a3-af67-19acad3c2d6d', 'Extra Mozarella', 3000)
ON CONFLICT DO NOTHING;

INSERT INTO condiments (condiment_id, name) VALUES
  ('01a036de-1840-718c-b63d-59045be6128e', 'Sambal'),
  ('01a036de-1c28-7580-90ed-e8e99a8dca03', 'Jeruk nipis'),
  ('01a036de-2010-7ce9-aeb3-ecf40b1f9163', 'Kecap'),
  ('01a036de-23f8-7759-87fd-26de89463e85', 'Sendok & tisu')
ON CONFLICT DO NOTHING;

-- token QR = isi URL https://<app>/meja/<qr_token>; ganti dengan rotate_table_qr() bila bocor
INSERT INTO dining_tables (table_id, table_code, qr_token, seats) VALUES
  ('01a036df-ed00-7e2a-9725-073cdc98d2c1', 'M01', '35a240ae5af305535ec42e0829a3b2e9', 4),
  ('01a036df-f0e8-793c-ad17-b47c3139d32c', 'M02', 'efc89849b3aa7efe4458a885ab9099a4', 4),
  ('01a036df-f4d0-711c-aa52-23660bbb2599', 'M03', '9bf0027312476f57a5e5a5abaefcfad8', 4),
  ('01a036df-f8b8-73a5-9285-5513c5e7ce8a', 'M04', 'baa80dd488bd64072bcfbe01a28defe3', 4),
  ('01a036df-fca0-7fc3-b6bd-8689146d3f31', 'M05', '6123fdf77656af7229d4beef3eabedcb', 4),
  ('01a036e0-0088-73b9-8676-ceb4ddd1dfb2', 'M06', 'a3d70628ece66fa2fd5166e6451b4cf3', 4),
  ('01a036e0-0470-7614-9d04-aca447294739', 'M07', 'af42e12f3838b3268e944239b02b61c4', 4),
  ('01a036e0-0858-7a2b-9759-6910d58842de', 'M08', 'c6a7ee39c4b032ccd7c524a55304317f', 4)
ON CONFLICT DO NOTHING;

INSERT INTO users (user_id, full_name, username, password_hash, role) VALUES
  ('01a036df-02a0-7f91-9839-e844ec1b8ca1', 'Owner Taichan Kating', 'owner', crypt('kating123', gen_salt('bf', 10)), 'owner'),
  ('01a036df-0688-7142-92c3-6ed08d5288f1', 'Kasir Satu', 'kasir1', crypt('kating123', gen_salt('bf', 10)), 'cashier'),
  ('01a036df-0a70-7d45-a795-d3dea0ee89ae', 'Kasir Dua', 'kasir2', crypt('kating123', gen_salt('bf', 10)), 'cashier')
ON CONFLICT DO NOTHING;
COMMIT;
