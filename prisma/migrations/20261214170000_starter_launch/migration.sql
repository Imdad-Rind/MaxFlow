-- CreateTable
CREATE TABLE "Cart" (
    "token" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "customer" TEXT NOT NULL DEFAULT '',
    "customerId" TEXT,
    "smsConsent" BOOLEAN NOT NULL DEFAULT false,
    "url" TEXT NOT NULL,
    "total" TEXT NOT NULL,
    "productId" TEXT,
    "state" TEXT NOT NULL,
    "sendAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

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
    "quietEnd" INTEGER NOT NULL DEFAULT 9,
    "plan" TEXT NOT NULL DEFAULT '',
    "broadcastAt" DATETIME,
    "broadcastCount" INTEGER NOT NULL DEFAULT 0
);
INSERT INTO "new_Shop" ("autoCancel", "codEnabled", "expireHours", "language", "quietEnd", "quietStart", "reminderHours", "shop", "storeName", "wawpInstanceId", "wawpWebhookUrl", "webhookSecret", "whatsappPhone") SELECT "autoCancel", "codEnabled", "expireHours", "language", "quietEnd", "quietStart", "reminderHours", "shop", "storeName", "wawpInstanceId", "wawpWebhookUrl", "webhookSecret", "whatsappPhone" FROM "Shop";
DROP TABLE "Shop";
ALTER TABLE "new_Shop" RENAME TO "Shop";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "Cart_shop_state_sendAt_idx" ON "Cart"("shop", "state", "sendAt");

