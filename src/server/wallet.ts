// Provider-specific drafts only. Never serialize the freeform canvas as a pass.
type Member = {
  serial: string;
  merchant: string;
  points: number;
  locale: "fr-CA" | "en-CA";
};
interface Provider<T> {
  draft(member: Member): T;
  issue(member: Member): Promise<never>;
}
export const appleWallet = {
  draft({ serial, merchant, points, locale }: Member) {
    return {
      serialNumber: serial,
      organizationName: merchant,
      storeCard: {
        primaryFields: [
          {
            key: "balance",
            label: locale === "fr-CA" ? "Solde" : "Balance",
            value: points,
          },
        ],
      },
    };
  },
  async issue() {
    throw Error("Apple Wallet signing certificate and pass type unavailable");
  },
} satisfies Provider<object>;
export const googleWallet = {
  draft({ serial, merchant, points }: Member) {
    return {
      loyaltyClass: { issuerName: merchant, programName: merchant },
      loyaltyObject: {
        accountId: serial,
        loyaltyPoints: { label: "Points", balance: { int: points } },
      },
    };
  },
  async issue() {
    throw Error("Google Wallet issuer and signing credentials unavailable");
  },
} satisfies Provider<object>;
