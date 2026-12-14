-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Shop" (
    "shop" TEXT NOT NULL PRIMARY KEY,
    "storeName" TEXT NOT NULL DEFAULT '',
    "wawpInstanceId" TEXT NOT NULL DEFAULT '',
    "whatsappPhone" TEXT NOT NULL DEFAULT '',
    "webhookSecret" TEXT NOT NULL,
    "wawpWebhookUrl" TEXT NOT NULL DEFAULT '',
    "language" TEXT NOT NULL DEFAULT 'roman',
    "codEnabled" BOOLEAN NOT NULL DEFAULT true,
    "reminderHours" INTEGER NOT NULL DEFAULT 6,
    "expireHours" INTEGER NOT NULL DEFAULT 24,
    "autoCancel" BOOLEAN NOT NULL DEFAULT false,
    "quietStart" INTEGER NOT NULL DEFAULT 22,
    "quietEnd" INTEGER NOT NULL DEFAULT 9
);
INSERT INTO "new_Shop" ("autoCancel", "codEnabled", "expireHours", "language", "quietEnd", "quietStart", "reminderHours", "shop", "storeName", "wawpInstanceId", "wawpWebhookUrl", "webhookSecret") SELECT "autoCancel", "codEnabled", "expireHours", "language", "quietEnd", "quietStart", "reminderHours", "shop", "storeName", "wawpInstanceId", "wawpWebhookUrl", "webhookSecret" FROM "Shop";
DROP TABLE "Shop";
ALTER TABLE "new_Shop" RENAME TO "Shop";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

