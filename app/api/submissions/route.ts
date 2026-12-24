import { NextResponse } from "next/server";
import { upsertSubmission, type SavedCustomerInfo } from "@/lib/submissions";
import { DISCOVERY_SOURCES, SERVED_BY_MAX_LENGTH } from "@/types/content";

function asString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function parseCustomer(value: unknown): SavedCustomerInfo | undefined {
  if (!value || typeof value !== "object") return undefined;
  const customer = value as Record<string, unknown>;
  const ageRange = asString(customer.ageRange);
  const gender = asString(customer.gender);
  const location = asString(customer.location);
  if (!ageRange && !gender && !location) return undefined;
  return {
    ageRange,
    gender,
    location,
    countryIso2: asString(customer.countryIso2),
    countryCode: asString(customer.countryCode),
  };
}

function parseOptionalString(value: unknown): string | undefined {
  if (value === undefined) return undefined;
  return asString(value);
}

/** Only a listed source is kept; free text is stored only alongside Others, capped like other short answers. */
function parseDiscoverySource(value: unknown, other: unknown) {
  if (value === undefined) return { discoverySource: undefined, discoverySourceOther: undefined };
  const source = asString(value);
  const discoverySource = (DISCOVERY_SOURCES as readonly string[]).includes(source) ? source : "";
  return {
    discoverySource,
    discoverySourceOther: discoverySource === "Others" ? asString(other).slice(0, 200) : "",
  };
}

function parseMealExpense(value: unknown): number | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return null;
  return value;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const submissionId = asString(body.submissionId);
    const campaignId = asString(body.campaignId);
    if (!submissionId || !campaignId) {
      return NextResponse.json({ error: "Missing submissionId or campaignId" }, { status: 400 });
    }

    const customer = parseCustomer(body.customer);
    await upsertSubmission({
      submissionId,
      campaignId,
      customer,
      customerType: parseOptionalString(body.customerType),
      visitFrequency: parseOptionalString(body.visitFrequency),
      mealExpenseThb: parseMealExpense(body.mealExpenseThb),
      ...parseDiscoverySource(body.discoverySource, body.discoverySourceOther),
      servedBy: parseOptionalString(body.servedBy)?.slice(0, SERVED_BY_MAX_LENGTH),
      origin: parseOptionalString(body.origin) || customer?.location,
      diningExperienceNote: parseOptionalString(body.diningExperienceNote),
    });

    return NextResponse.json({ ok: true, submissionId });
  } catch (error) {
    console.error("[submissions] save failed");
    const detail = error instanceof Error ? error.message : "";
    if (detail) console.error("[submissions]", detail);
    return NextResponse.json({ error: "Could not save submission" }, { status: 500 });
  }
}
