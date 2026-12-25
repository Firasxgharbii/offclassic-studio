CREATE TABLE "PassDevice" (device text NOT NULL,card text NOT NULL REFERENCES "Pass"(card),token text NOT NULL,PRIMARY KEY(device,card));
