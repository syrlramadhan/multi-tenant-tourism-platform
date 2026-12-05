UPDATE "website_settings"
SET "contact_phone" = '+62 858-4020-0305', "updated_at" = CURRENT_TIMESTAMP
WHERE "tenant_id" IN ('tenant-a', 'tenant-b', 'tenant-c', 'tenant-d', 'tenant-e');