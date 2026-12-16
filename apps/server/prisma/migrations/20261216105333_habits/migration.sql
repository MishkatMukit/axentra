-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "habits";

-- CreateEnum
CREATE TYPE "habits"."HabitTrackingMode" AS ENUM ('BINARY', 'COUNT', 'DURATION_MINUTES', 'TIME_BLOCKS');

-- CreateEnum
CREATE TYPE "habits"."DayCompletionStatus" AS ENUM ('MISSED', 'PARTIAL', 'COMPLETED', 'SKIPPED_REST_DAY');

-- CreateTable
CREATE TABLE "habits"."Habit" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "contributesToCareer" BOOLEAN NOT NULL DEFAULT true,
    "trackingMode" "habits"."HabitTrackingMode" NOT NULL,
    "targetValue" INTEGER NOT NULL DEFAULT 1,
    "unitLabel" TEXT,
    "targetTimeBlocks" TEXT[],
    "scheduledWeekdays" INTEGER[],
    "weeklyTargetDays" INTEGER NOT NULL DEFAULT 6,
    "isArchived" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Habit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "habits"."HabitCheckIn" (
    "id" TEXT NOT NULL,
    "habitId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "localDate" DATE NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "valueDelta" INTEGER NOT NULL DEFAULT 1,
    "timeBlock" TEXT,
    "note" TEXT,

    CONSTRAINT "HabitCheckIn_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "habits"."HabitDailyRollup" (
    "id" TEXT NOT NULL,
    "habitId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "localDate" DATE NOT NULL,
    "achievedValue" INTEGER NOT NULL DEFAULT 0,
    "targetValueSnapshot" INTEGER NOT NULL,
    "completedTimeBlocks" TEXT[],
    "completionRatio" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status" "habits"."DayCompletionStatus" NOT NULL DEFAULT 'MISSED',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HabitDailyRollup_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Habit_userId_isArchived_idx" ON "habits"."Habit"("userId", "isArchived");

-- CreateIndex
CREATE INDEX "HabitCheckIn_habitId_localDate_idx" ON "habits"."HabitCheckIn"("habitId", "localDate");

-- CreateIndex
CREATE INDEX "HabitCheckIn_userId_localDate_idx" ON "habits"."HabitCheckIn"("userId", "localDate");

-- CreateIndex
CREATE INDEX "HabitDailyRollup_userId_localDate_idx" ON "habits"."HabitDailyRollup"("userId", "localDate");

-- CreateIndex
CREATE UNIQUE INDEX "HabitDailyRollup_habitId_localDate_key" ON "habits"."HabitDailyRollup"("habitId", "localDate");

-- AddForeignKey
ALTER TABLE "habits"."Habit" ADD CONSTRAINT "Habit_userId_fkey" FOREIGN KEY ("userId") REFERENCES "identity"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "habits"."HabitCheckIn" ADD CONSTRAINT "HabitCheckIn_habitId_fkey" FOREIGN KEY ("habitId") REFERENCES "habits"."Habit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "habits"."HabitDailyRollup" ADD CONSTRAINT "HabitDailyRollup_habitId_fkey" FOREIGN KEY ("habitId") REFERENCES "habits"."Habit"("id") ON DELETE CASCADE ON UPDATE CASCADE;
