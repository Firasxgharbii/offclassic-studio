CREATE TABLE "Tier" (id text PRIMARY KEY, config jsonb NOT NULL);
CREATE TABLE "Contract" (owner text PRIMARY KEY REFERENCES "Account"(id),tier text NOT NULL REFERENCES "Tier"(id),state text NOT NULL,until_at timestamptz,customer text UNIQUE,subscription text UNIQUE,version bigint NOT NULL DEFAULT 0);
CREATE TABLE "Control" (id text PRIMARY KEY,value jsonb NOT NULL);
CREATE TABLE "Incident" (id text PRIMARY KEY,summary text NOT NULL,closed boolean NOT NULL DEFAULT false,created timestamptz NOT NULL DEFAULT now());
CREATE TABLE "WalletTarget" (card text NOT NULL REFERENCES "Pass"(card),provider text NOT NULL,PRIMARY KEY(card,provider));
CREATE TABLE "WalletJob" (card text NOT NULL,provider text NOT NULL,generation bigint NOT NULL DEFAULT 1,attempt int NOT NULL DEFAULT 0,due timestamptz NOT NULL DEFAULT now(),lease timestamptz,error text,PRIMARY KEY(card,provider), FOREIGN KEY(card,provider) REFERENCES "WalletTarget"(card,provider) ON DELETE CASCADE);
CREATE INDEX "WalletJob_due_idx" ON "WalletJob"(due);
CREATE INDEX "Card_owner_label_idx" ON "Card"(owner,label);
CREATE INDEX "ClubLog_owner_action_created_idx" ON "ClubLog"(owner,action,created);
CREATE INDEX "LoyaltyMember_actor_idx" ON "LoyaltyMember"(actor);
CREATE INDEX "PassDevice_card_idx" ON "PassDevice"(card);
CREATE INDEX "BillingEvent_resource_created_idx" ON "BillingEvent"(resource,created);
CREATE INDEX "Benefit_expires_idx" ON "Benefit"(expires);
CREATE INDEX "Session_owner_idx" ON "Session"(owner);

CREATE FUNCTION club_capacity() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE org text; cap int; used int; resource text:=TG_ARGV[0]; contract_row "Contract"%ROWTYPE;
BEGIN
 IF resource='clients' THEN SELECT owner INTO org FROM "Card" WHERE id=NEW.card;
 ELSE org:=NEW.owner; END IF;
 IF EXISTS (SELECT 1 FROM "ClubHold" WHERE owner=org) THEN RAISE EXCEPTION 'club suspended' USING ERRCODE='P4003'; END IF;
 SELECT * INTO contract_row FROM "Contract" WHERE owner=org FOR UPDATE;
 IF NOT FOUND THEN
  IF EXISTS (SELECT 1 FROM "Control" WHERE id='requirePlan' AND value='true') THEN RAISE EXCEPTION 'plan required' USING ERRCODE='P4002'; END IF;
  RETURN NEW;
 END IF;
 IF contract_row.state NOT IN ('active','trialing') OR contract_row.until_at<=now() THEN RAISE EXCEPTION 'inactive plan' USING ERRCODE='P4002'; END IF;
 SELECT (config->'limits'->>resource)::int INTO cap FROM "Tier" WHERE id=contract_row.tier;
 CASE resource
 WHEN 'clients' THEN SELECT count(*) INTO used FROM "Pass" p JOIN "Card" c ON p.card=c.id WHERE owner=org AND NOT revoked;
 WHEN 'cards' THEN SELECT count(*) INTO used FROM "Card" WHERE owner=org AND NOT revoked;
 WHEN 'branches' THEN SELECT count(*) INTO used FROM "Branch" WHERE owner=org;
 WHEN 'staff' THEN SELECT count(*) INTO used FROM "LoyaltyMember" WHERE owner=org;
 WHEN 'campaigns' THEN SELECT count(*) INTO used FROM "ClubLog" WHERE owner=org AND action='campaign' AND created>=date_trunc('month',now(),'UTC');
 END CASE;
 IF cap IS NULL OR used>cap THEN RAISE EXCEPTION 'quota exceeded' USING ERRCODE='P4002'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER capacity AFTER INSERT ON "Card" FOR EACH ROW EXECUTE FUNCTION club_capacity('cards');
CREATE TRIGGER capacity AFTER INSERT ON "Pass" FOR EACH ROW EXECUTE FUNCTION club_capacity('clients');
CREATE TRIGGER capacity AFTER INSERT ON "Branch" FOR EACH ROW EXECUTE FUNCTION club_capacity('branches');
CREATE TRIGGER capacity AFTER INSERT ON "LoyaltyMember" FOR EACH ROW EXECUTE FUNCTION club_capacity('staff');
CREATE TRIGGER capacity AFTER INSERT ON "ClubLog" FOR EACH ROW WHEN (NEW.action='campaign') EXECUTE FUNCTION club_capacity('campaigns');

CREATE FUNCTION wallet_change() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE target text; org text;
BEGIN
 IF TG_TABLE_NAME='Card' THEN target:=NEW.id;
 ELSIF TG_TABLE_NAME IN ('Pass','Benefit') THEN target:=NEW.card;
 ELSIF TG_TABLE_NAME='Account' THEN org:=NEW.id;
 ELSIF TG_OP='DELETE' THEN org:=OLD.owner;
 ELSE org:=NEW.owner; END IF;
 INSERT INTO "WalletJob"(card,provider)
 SELECT w.card,w.provider FROM "WalletTarget" w JOIN "Card" c ON c.id=w.card
 WHERE w.card=target OR c.owner=org ORDER BY w.card,w.provider
 ON CONFLICT(card,provider) DO UPDATE SET generation="WalletJob".generation+1,attempt=0,due=now(),error=null;
 RETURN NULL;
END $$;
CREATE TRIGGER sync_wallet AFTER UPDATE OF points,revoked,label ON "Card" FOR EACH ROW EXECUTE FUNCTION wallet_change();
CREATE TRIGGER sync_wallet AFTER UPDATE OF stamps,lifetime ON "Pass" FOR EACH ROW EXECUTE FUNCTION wallet_change();
CREATE TRIGGER sync_wallet AFTER INSERT OR UPDATE OF used ON "Benefit" FOR EACH ROW EXECUTE FUNCTION wallet_change();
CREATE TRIGGER sync_wallet AFTER UPDATE OF company ON "Account" FOR EACH ROW EXECUTE FUNCTION wallet_change();
CREATE TRIGGER sync_wallet AFTER UPDATE ON "Club" FOR EACH ROW EXECUTE FUNCTION wallet_change();
CREATE TRIGGER sync_wallet AFTER INSERT OR DELETE ON "ClubHold" FOR EACH ROW EXECUTE FUNCTION wallet_change();
INSERT INTO "WalletTarget" SELECT DISTINCT card,'apple' FROM "PassDevice";
