CREATE TABLE "AiDailyUsage" (
    "bucket" TEXT NOT NULL PRIMARY KEY,
    "count" INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE "CalendarConnection" (
    "userId" TEXT NOT NULL PRIMARY KEY,
    "encryptedRefreshToken" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE TABLE "CalendarOAuthAttempt" (
    "userId" TEXT NOT NULL PRIMARY KEY,
    "stateHash" TEXT NOT NULL UNIQUE,
    "encryptedVerifier" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL
);
CREATE TABLE "CalendarEventLink" (
    "appointmentId" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "eventUrl" TEXT,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "CalendarEventLink_userId_idx" ON "CalendarEventLink"("userId");
