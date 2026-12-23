-- AlterTable
ALTER TABLE "worker_heartbeat" ADD COLUMN     "last_war_pushed" INTEGER,
ADD COLUMN     "prev_fronts" JSONB;

-- CreateTable
CREATE TABLE "discord_webhook" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "guild_id" TEXT NOT NULL,
    "channel_id" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "ping_type" TEXT,
    "ping_id" TEXT,
    "war_won" BOOLEAN NOT NULL DEFAULT true,
    "war_lost" BOOLEAN NOT NULL DEFAULT false,
    "war_started" BOOLEAN NOT NULL DEFAULT false,
    "factions" BOOLEAN NOT NULL DEFAULT false,
    "battles" BOOLEAN NOT NULL DEFAULT false,
    "sectors" BOOLEAN NOT NULL DEFAULT false,
    "last_war" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "discord_webhook_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "discord_webhook_channel_id_key" ON "discord_webhook"("channel_id");

-- CreateIndex
CREATE INDEX "discord_webhook_user_id_idx" ON "discord_webhook"("user_id");

-- AddForeignKey
ALTER TABLE "discord_webhook" ADD CONSTRAINT "discord_webhook_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

