import { fetchWithBackup } from "@/lib/fetch-with-backup";
import type { CustomerInfo } from "@/types/customer";

export async function saveSubmissionToServer(input: {
  submissionId: string;
  campaignId: string;
  customer?: Pick<CustomerInfo, "ageRange" | "gender" | "location" | "countryIso2" | "countryCode">;
  customerType?: string;
  visitFrequency?: string;
  mealExpenseThb?: number | null;
  discoverySource?: string;
  discoverySourceOther?: string;
  servedBy?: string;
  origin?: string;
  diningExperienceNote?: string;
}) {
  const response = await fetchWithBackup("/api/submissions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      submissionId: input.submissionId,
      campaignId: input.campaignId,
      customer: input.customer
        ? {
            ageRange: input.customer.ageRange,
            gender: input.customer.gender,
            location: input.customer.location,
            countryIso2: input.customer.countryIso2,
            countryCode: input.customer.countryCode,
          }
        : undefined,
      customerType: input.customerType,
      visitFrequency: input.visitFrequency,
      mealExpenseThb: input.mealExpenseThb,
      discoverySource: input.discoverySource,
      discoverySourceOther: input.discoverySourceOther,
      servedBy: input.servedBy,
      origin: input.origin ?? input.customer?.location,
      diningExperienceNote: input.diningExperienceNote,
    }),
    keepalive: true,
  }, { backupAfterMs: 8_000, giveUpAfterMs: 25_000 });
  if (!response.ok) {
    throw new Error("Could not save submission");
  }
}
