-- CreateTable
CREATE TABLE "lecturers" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nidn" TEXT,
    "position" TEXT,
    "expertise" TEXT,
    "email" TEXT,
    "photo_url" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lecturers_pkey" PRIMARY KEY ("id")
);

-- Same as the other tables: no Supabase Data API access (the app's own user bypasses RLS).
ALTER TABLE "lecturers" ENABLE ROW LEVEL SECURITY;
