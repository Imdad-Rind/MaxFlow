-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Shop" (
    "shop" TEXT NOT NULL PRIMARY KEY,
    "storeName" TEXT NOT NULL DEFAULT '',
    "waInstance" TEXT NOT NULL DEFAULT '',
    "whatsappPhone" TEXT NOT NULL DEFAULT '',
    "webhookSecret" TEXT NOT NULL,
    "waWebhookUrl" TEXT NOT NULL DEFAULT '',
    "language" TEXT NOT NULL DEFAULT 'roman',
    "codEnabled" BOOLEAN NOT NULL DEFAULT true,
    "reminderHours" INTEGER NOT NULL DEFAULT 6,
    "expireHours" INTEGER NOT NULL DEFAULT 24,
    "autoCancel" BOOLEAN NOT NULL DEFAULT false,
    "quietStart" INTEGER NOT NULL DEFAULT 22,
    "quietEnd" INTEGER NOT NULL DEFAULT 9,
    "plan" TEXT NOT NULL DEFAULT '',
    "broadcastAt" DATETIME,
    "broadcastCount" INTEGER NOT NULL DEFAULT 0,
    "courierKeys" TEXT NOT NULL DEFAULT '',
    "muted" TEXT NOT NULL DEFAULT '',
    "texts" TEXT NOT NULL DEFAULT '{}',
    "waDownAt" DATETIME,
    "waAlerted" BOOLEAN NOT NULL DEFAULT false,
    "returnFee" INTEGER NOT NULL DEFAULT 300,
    "sendGap" INTEGER NOT NULL DEFAULT 10,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Karachi',
    "currency" TEXT NOT NULL DEFAULT 'PKR',
    "country" TEXT NOT NULL DEFAULT 'PK'
);
INSERT INTO "new_Shop" ("autoCancel", "broadcastAt", "broadcastCount", "codEnabled", "courierKeys", "expireHours", "language", "muted", "plan", "quietEnd", "quietStart", "reminderHours", "returnFee", "sendGap", "shop", "storeName", "texts", "waAlerted", "waDownAt", "waInstance", "waWebhookUrl", "webhookSecret", "whatsappPhone") SELECT "autoCancel", "broadcastAt", "broadcastCount", "codEnabled", "courierKeys", "expireHours", "language", "muted", "plan", "quietEnd", "quietStart", "reminderHours", "returnFee", "sendGap", "shop", "storeName", "texts", "waAlerted", "waDownAt", "waInstance", "waWebhookUrl", "webhookSecret", "whatsappPhone" FROM "Shop";
DROP TABLE "Shop";
ALTER TABLE "new_Shop" RENAME TO "Shop";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
