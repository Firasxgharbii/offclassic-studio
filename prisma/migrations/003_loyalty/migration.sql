CREATE TABLE "LoyaltyRevision" (
 id TEXT PRIMARY KEY,
 owner TEXT NOT NULL REFERENCES "Account"(id),
 actor TEXT NOT NULL REFERENCES "Account"(id),
 document JSONB NOT NULL,
 created TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX "LoyaltyRevision_owner_created_idx" ON "LoyaltyRevision"(owner,created DESC);
CREATE TABLE "LoyaltyMember" (
 owner TEXT NOT NULL REFERENCES "Account"(id),
 actor TEXT NOT NULL REFERENCES "Account"(id),
 role TEXT NOT NULL CHECK(role IN ('manager','employee')),
 PRIMARY KEY(owner,actor),
 CHECK(owner<>actor)
);
