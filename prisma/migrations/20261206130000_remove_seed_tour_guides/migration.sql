UPDATE "tour_guides"
SET "deleted_at" = CURRENT_TIMESTAMP, "updated_at" = CURRENT_TIMESTAMP
WHERE "deleted_at" IS NULL
  AND "updated_by" = "created_by"
  AND NOT EXISTS (
    SELECT 1 FROM "activity_logs"
    WHERE "entity_id" = "tour_guides"."id"
      AND "action" IN ('UPDATE_CONTENT', 'DELETE_CONTENT')
  )
  AND (
    (
      "id" = 'prod-demo-' || "tenant_id" || '-tour-guide'
      AND "name" = 'Pemandu Contoh - ' || "location"
      AND "description" = 'Profil contoh pemandu wisata untuk website ' || "location" || '. Ganti dengan profil dan kontak pemandu sebenarnya.'
      AND "profile_image" IS NULL
      AND "experience_years" = 1
      AND "languages" = ARRAY['Bahasa Indonesia']::text[]
      AND "expertise" = 'Wisata lokal'
      AND "portfolio" = 'Portofolio contoh'
      AND COALESCE("whatsapp_number", '') = ''
    )
    OR (
      "id" = 'guide-1' AND "tenant_id" = 'tenant-a'
      AND "name" = 'Kapten Hendra Wijaya'
      AND "description" = 'Dive master dan pemandu laut berpengalaman lebih dari 10 tahun menjelajahi gugusan pulau tropis.'
      AND "experience_years" = 11
    )
    OR (
      "id" = 'guide-2' AND "tenant_id" = 'tenant-c'
      AND "name" = 'Raden Mas Suryo Putro'
      AND "description" = 'Arkeolog dan pemandu cagar budaya bersertifikasi nasional khusus narasi relief dan filosofi arsitektur candi.'
      AND "experience_years" = 15
    )
    OR (
      "id" ~ '^dmy-guide-[a-e]-[0-9]+$'
      AND "description" LIKE 'Pemandu % berpengalaman % tahun di kawasan %.'
    )
  );