-- P0-5: Database-level global UTR uniqueness for active/consumed bank transfer transactions
CREATE UNIQUE INDEX IF NOT EXISTS "payment_transactions_active_utr_uidx"
  ON "payment_transactions" ("utr_number")
  WHERE "utr_number" IS NOT NULL
    AND "status" IN ('PROCESSING', 'SUCCESS', 'REFUNDED');
