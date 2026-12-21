-- Additive migration; preserves all existing accounts, bills and approvals.
CREATE TABLE "AccountProfile" (
    "uid" TEXT NOT NULL,
    "displayName" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AccountProfile_pkey" PRIMARY KEY ("uid")
);
CREATE TABLE "PersonalTask" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "notes" TEXT NOT NULL DEFAULT '',
    "dueDate" DATE,
    "priority" TEXT NOT NULL DEFAULT 'normal',
    "status" TEXT NOT NULL DEFAULT 'pending',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PersonalTask_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "PersonalTask_userId_fkey" FOREIGN KEY ("userId") REFERENCES "AccountProfile"("uid") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE TABLE "AppointmentRequest" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT '',
    "preferredDate" DATE,
    "preferredTime" TEXT NOT NULL DEFAULT '',
    "timeZone" TEXT NOT NULL DEFAULT '',
    "notes" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'requested',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AppointmentRequest_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "AppointmentRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "AccountProfile"("uid") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "PersonalTask_userId_createdAt_idx" ON "PersonalTask"("userId", "createdAt");
CREATE INDEX "AppointmentRequest_userId_createdAt_idx" ON "AppointmentRequest"("userId", "createdAt");
