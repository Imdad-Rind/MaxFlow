-- CreateTable
CREATE TABLE "Shipment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "order" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "city" TEXT NOT NULL DEFAULT '',
    "pay" TEXT NOT NULL DEFAULT '',
    "company" TEXT NOT NULL DEFAULT '',
    "courier" TEXT NOT NULL DEFAULT '',
    "cn" TEXT NOT NULL DEFAULT '',
    "url" TEXT NOT NULL DEFAULT '',
    "stage" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT '',
    "done" BOOLEAN NOT NULL DEFAULT false,
    "checkAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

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
    "courierKeys" TEXT NOT NULL DEFAULT ''
);
INSERT INTO "new_Shop" ("autoCancel", "broadcastAt", "broadcastCount", "codEnabled", "expireHours", "language", "plan", "quietEnd", "quietStart", "reminderHours", "shop", "storeName", "waInstance", "waWebhookUrl", "webhookSecret", "whatsappPhone") SELECT "autoCancel", "broadcastAt", "broadcastCount", "codEnabled", "expireHours", "language", "plan", "quietEnd", "quietStart", "reminderHours", "shop", "storeName", "waInstance", "waWebhookUrl", "webhookSecret", "whatsappPhone" FROM "Shop";
DROP TABLE "Shop";
ALTER TABLE "new_Shop" RENAME TO "Shop";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "Shipment_shop_done_checkAt_idx" ON "Shipment"("shop", "done", "checkAt");

-- CreateIndex
CREATE INDEX "Shipment_shop_orderId_idx" ON "Shipment"("shop", "orderId");
