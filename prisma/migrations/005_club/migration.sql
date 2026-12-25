CREATE TABLE "Club" (
 owner text PRIMARY KEY REFERENCES "Account"(id), id text UNIQUE NOT NULL,
 revision text NOT NULL REFERENCES "LoyaltyRevision"(id), rules jsonb NOT NULL
);
CREATE TABLE "Branch" (id text PRIMARY KEY,owner text NOT NULL REFERENCES "Account"(id),name text NOT NULL, UNIQUE(owner,name));
CREATE TABLE "Pass" (
 card text PRIMARY KEY REFERENCES "Card"(id), secret text UNIQUE NOT NULL, consent boolean NOT NULL,
 birthday text NOT NULL, referrer text REFERENCES "Card"(id), lifetime int NOT NULL DEFAULT 0, stamps int NOT NULL DEFAULT 0,
 expires timestamptz NOT NULL DEFAULT now()+interval '180 days'
);
CREATE TABLE "Benefit" (
 id text PRIMARY KEY,card text NOT NULL REFERENCES "Card"(id),source text NOT NULL,label text NOT NULL,
 expires timestamptz NOT NULL,used timestamptz, UNIQUE(card,source)
);
CREATE TABLE "ClubLog" (
 id text PRIMARY KEY,owner text NOT NULL REFERENCES "Account"(id),actor text NOT NULL,
 branch text,card text,action text NOT NULL,detail jsonb NOT NULL,created timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX "ClubLog_owner_created_idx" ON "ClubLog"(owner,created DESC);
CREATE INDEX "ClubLog_card_created_idx" ON "ClubLog"(card,created DESC);
CREATE TABLE "ClubInvite" (id text PRIMARY KEY,owner text NOT NULL REFERENCES "Account"(id),role text NOT NULL,expires timestamptz NOT NULL);
CREATE TABLE "ClubAccess" (owner text NOT NULL,actor text NOT NULL,role text NOT NULL, PRIMARY KEY(owner,actor), FOREIGN KEY(owner,actor) REFERENCES "LoyaltyMember"(owner,actor) ON DELETE CASCADE);
CREATE TABLE "ClubHold" (owner text PRIMARY KEY REFERENCES "Account"(id));
CREATE TABLE "BillingEvent" (id text PRIMARY KEY,kind text NOT NULL,resource text NOT NULL,created int NOT NULL,details jsonb NOT NULL);
