BEGIN;
ALTER TABLE "Quote" ADD COLUMN consent TIMESTAMP(3), ADD COLUMN cents INTEGER CHECK (cents > 0), ADD COLUMN revision INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Card" ADD COLUMN revoked BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Product" ADD COLUMN unit INTEGER CHECK (unit > 0);
ALTER TABLE "Purchase" ADD COLUMN drafted BIGINT NOT NULL DEFAULT 0;
UPDATE "Purchase" p SET drafted=COALESCE((SELECT sum(cents) FROM "Invoice" i WHERE i.purchase=p.id),0);
CREATE TABLE "History" (
  id SERIAL PRIMARY KEY,
  quote TEXT NOT NULL REFERENCES "Quote"(id),
  stage TEXT NOT NULL,
  cents INTEGER,
  created TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "History_quote_idx" ON "History"(quote);
CREATE FUNCTION record_quote() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO "History"(quote,stage,cents) VALUES(NEW.id,NEW.stage,NEW.cents);
  RETURN NEW;
END;
$$;
CREATE TRIGGER quote_history AFTER INSERT OR UPDATE OF stage ON "Quote"
FOR EACH ROW EXECUTE FUNCTION record_quote();
COMMIT;
