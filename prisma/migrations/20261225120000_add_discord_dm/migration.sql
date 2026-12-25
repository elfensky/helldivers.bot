-- CreateTable
CREATE TABLE "discord_dm" (
    "user_id" TEXT NOT NULL,
    "discord_id" TEXT NOT NULL,
    "channel_id" TEXT NOT NULL,
    "war_won" BOOLEAN NOT NULL DEFAULT true,
    "war_lost" BOOLEAN NOT NULL DEFAULT false,
    "war_started" BOOLEAN NOT NULL DEFAULT false,
    "factions" BOOLEAN NOT NULL DEFAULT false,
    "battles" BOOLEAN NOT NULL DEFAULT false,
    "sectors" BOOLEAN NOT NULL DEFAULT false,
    "last_war" INTEGER NOT NULL,
    "connected_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "refused_at" TIMESTAMP(3),

    CONSTRAINT "discord_dm_pkey" PRIMARY KEY ("user_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "discord_dm_discord_id_key" ON "discord_dm"("discord_id");

-- AddForeignKey
ALTER TABLE "discord_dm" ADD CONSTRAINT "discord_dm_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
