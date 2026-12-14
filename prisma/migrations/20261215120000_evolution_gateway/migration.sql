-- WhatsApp gateway switched from WAWP to Evolution API. WAWP sessions don't exist there,
-- so every store connects WhatsApp again (one QR scan).
ALTER TABLE "Shop" RENAME COLUMN "wawpInstanceId" TO "waInstance";
ALTER TABLE "Shop" RENAME COLUMN "wawpWebhookUrl" TO "waWebhookUrl";
UPDATE "Shop" SET "waInstance" = '', "waWebhookUrl" = '';
