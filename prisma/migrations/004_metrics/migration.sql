ALTER TABLE "Card" ADD COLUMN issued TIMESTAMPTZ;
ALTER TABLE "Card" ALTER COLUMN issued SET DEFAULT now();
CREATE INDEX "Card_owner_issued_idx" ON "Card"(owner,issued);
CREATE INDEX "Entry_card_created_idx" ON "Entry"(card,created);
