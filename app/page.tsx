import { redirect } from "next/navigation";
import { brandHomePath } from "@/lib/brands/registry";
import { newRatingPath } from "@/lib/entry-rating";
import { MOCK_CAMPAIGN_ID } from "@/lib/mock/campaign";

export default function Home() {
  redirect(brandHomePath() || newRatingPath(MOCK_CAMPAIGN_ID));
}
