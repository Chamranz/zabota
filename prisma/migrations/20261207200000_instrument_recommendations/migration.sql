-- CreateTable
CREATE TABLE "InstrumentRecommendation" (
    "id" TEXT NOT NULL,
    "attemptId" TEXT NOT NULL,
    "axis" TEXT NOT NULL,
    "practiceKey" TEXT,
    "text" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "promptVersion" TEXT NOT NULL,
    "feedback" "Feedback",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InstrumentRecommendation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "InstrumentRecommendation_attemptId_idx" ON "InstrumentRecommendation"("attemptId");

-- AddForeignKey
ALTER TABLE "InstrumentRecommendation" ADD CONSTRAINT "InstrumentRecommendation_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "InstrumentAttempt"("id") ON DELETE CASCADE ON UPDATE CASCADE;
