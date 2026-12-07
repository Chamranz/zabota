-- CreateEnum
CREATE TYPE "InstrumentKind" AS ENUM ('BIG_FIVE', 'CLIMATE_BURNOUT', 'CLIMATE_JUSTICE', 'CLIMATE_COHESION', 'LEADERSHIP_STYLE');

-- CreateEnum
CREATE TYPE "InstrumentVisibility" AS ENUM ('SELF', 'SELF_OR_SHARED');

-- CreateEnum
CREATE TYPE "InstrumentAttemptStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED');

-- CreateTable
CREATE TABLE "Instrument" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "kind" "InstrumentKind" NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "estimatedMinutes" INTEGER NOT NULL,
    "visibility" "InstrumentVisibility" NOT NULL,
    "leaderOnly" BOOLEAN NOT NULL DEFAULT false,
    "recurring" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Instrument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InstrumentQuestion" (
    "id" TEXT NOT NULL,
    "instrumentId" TEXT NOT NULL,
    "axis" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "reverseScored" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "InstrumentQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InstrumentAttempt" (
    "id" TEXT NOT NULL,
    "instrumentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "InstrumentAttemptStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "totalSeconds" INTEGER,

    CONSTRAINT "InstrumentAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InstrumentAnswer" (
    "id" TEXT NOT NULL,
    "attemptId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "value" INTEGER NOT NULL,

    CONSTRAINT "InstrumentAnswer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InstrumentScore" (
    "id" TEXT NOT NULL,
    "attemptId" TEXT NOT NULL,
    "axis" TEXT NOT NULL,
    "rawScore" DOUBLE PRECISION NOT NULL,
    "normalized" DOUBLE PRECISION NOT NULL,
    "band" TEXT,

    CONSTRAINT "InstrumentScore_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InstrumentInterpretation" (
    "id" TEXT NOT NULL,
    "instrumentId" TEXT NOT NULL,
    "axis" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "minScore" DOUBLE PRECISION NOT NULL,
    "maxScore" DOUBLE PRECISION NOT NULL,
    "label" TEXT NOT NULL,
    "text" TEXT NOT NULL,

    CONSTRAINT "InstrumentInterpretation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InstrumentShare" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "instrumentId" TEXT NOT NULL,
    "sharedWithLeader" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InstrumentShare_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Instrument_key_key" ON "Instrument"("key");

-- CreateIndex
CREATE UNIQUE INDEX "InstrumentQuestion_instrumentId_sortOrder_key" ON "InstrumentQuestion"("instrumentId", "sortOrder");

-- CreateIndex
CREATE INDEX "InstrumentAttempt_userId_instrumentId_idx" ON "InstrumentAttempt"("userId", "instrumentId");

-- CreateIndex
CREATE INDEX "InstrumentAttempt_userId_status_idx" ON "InstrumentAttempt"("userId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "InstrumentAnswer_attemptId_questionId_key" ON "InstrumentAnswer"("attemptId", "questionId");

-- CreateIndex
CREATE UNIQUE INDEX "InstrumentScore_attemptId_axis_key" ON "InstrumentScore"("attemptId", "axis");

-- CreateIndex
CREATE INDEX "InstrumentInterpretation_instrumentId_axis_version_idx" ON "InstrumentInterpretation"("instrumentId", "axis", "version");

-- CreateIndex
CREATE UNIQUE INDEX "InstrumentShare_userId_instrumentId_key" ON "InstrumentShare"("userId", "instrumentId");

-- AddForeignKey
ALTER TABLE "InstrumentQuestion" ADD CONSTRAINT "InstrumentQuestion_instrumentId_fkey" FOREIGN KEY ("instrumentId") REFERENCES "Instrument"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InstrumentAttempt" ADD CONSTRAINT "InstrumentAttempt_instrumentId_fkey" FOREIGN KEY ("instrumentId") REFERENCES "Instrument"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InstrumentAttempt" ADD CONSTRAINT "InstrumentAttempt_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InstrumentAnswer" ADD CONSTRAINT "InstrumentAnswer_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "InstrumentAttempt"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InstrumentAnswer" ADD CONSTRAINT "InstrumentAnswer_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "InstrumentQuestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InstrumentScore" ADD CONSTRAINT "InstrumentScore_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "InstrumentAttempt"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InstrumentInterpretation" ADD CONSTRAINT "InstrumentInterpretation_instrumentId_fkey" FOREIGN KEY ("instrumentId") REFERENCES "Instrument"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InstrumentShare" ADD CONSTRAINT "InstrumentShare_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InstrumentShare" ADD CONSTRAINT "InstrumentShare_instrumentId_fkey" FOREIGN KEY ("instrumentId") REFERENCES "Instrument"("id") ON DELETE CASCADE ON UPDATE CASCADE;
