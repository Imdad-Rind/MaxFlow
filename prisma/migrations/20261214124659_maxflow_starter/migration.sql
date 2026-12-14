-- CreateTable
CREATE TABLE "Shop" (
    "shop" TEXT NOT NULL PRIMARY KEY,
    "storeName" TEXT NOT NULL DEFAULT '',
    "wawpInstanceId" TEXT NOT NULL DEFAULT '',
    "wawpToken" TEXT NOT NULL DEFAULT '',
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

-- CreateTable
CREATE TABLE "CodOrder" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "customer" TEXT NOT NULL,
    "total" TEXT NOT NULL,
    "imageUrl" TEXT,
    "state" TEXT NOT NULL,
    "reminded" BOOLEAN NOT NULL DEFAULT false,
    "unclear" INTEGER NOT NULL DEFAULT 0,
    "nextAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Message" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "imageUrl" TEXT,
    "orderId" TEXT,
    "waId" TEXT,
    "key" TEXT,
    "status" TEXT NOT NULL,
    "error" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "OptOut" (
    "shop" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY ("shop", "phone")
);

-- CreateIndex
CREATE INDEX "CodOrder_shop_phone_idx" ON "CodOrder"("shop", "phone");

-- CreateIndex
CREATE INDEX "CodOrder_nextAt_idx" ON "CodOrder"("nextAt");

-- CreateIndex
CREATE UNIQUE INDEX "Message_waId_key" ON "Message"("waId");

-- CreateIndex
CREATE UNIQUE INDEX "Message_key_key" ON "Message"("key");

-- CreateIndex
CREATE INDEX "Message_shop_status_idx" ON "Message"("shop", "status");

-- CreateIndex
CREATE INDEX "Message_shop_createdAt_idx" ON "Message"("shop", "createdAt");
