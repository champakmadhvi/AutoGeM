import { NextRequest, NextResponse } from "next/server";
import { BusinessProfileSchema, getCategoryRequirements } from "@/lib/business/profile";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const parsed = BusinessProfileSchema.parse(await request.json());
    if (!parsed.ownerConfirmed) {
      return NextResponse.json({ error: "The business owner must confirm the profile facts before they are used in AI-generated bid material." }, { status: 409 });
    }
    return NextResponse.json({
      status: "validated_draft",
      profile: parsed,
      categoryChecklist: getCategoryRequirements(parsed.categories),
      persistence: "not_configured",
      warning: "This endpoint validates a draft only. Connect authenticated tenant-scoped database persistence before storing real business data."
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid business profile";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
