import { z } from "zod";

export const SUPPLY_CATEGORIES = [
  { id: "stationery", label: "Stationery supplies", examples: ["paper", "notebooks", "pens", "folders", "files", "toners", "cartridges"], checks: ["brand and model where applicable", "pack size and unit", "paper size/GSM where applicable", "product images", "country of origin where required"] },
  { id: "office", label: "Office supplies", examples: ["office furniture", "desk accessories", "printer consumables", "office equipment"], checks: ["dimensions and material", "brand/OEM authorisation if required", "warranty and service terms", "installation requirements"] },
  { id: "packaging", label: "Packaging material", examples: ["cartons", "corrugated boxes", "tapes", "stretch film", "bubble wrap", "packaging bags"], checks: ["length/width/height", "thickness or GSM", "material grade", "quantity unit", "customisation and sample requirements"] },
  { id: "computer", label: "Computer materials", examples: ["desktops", "laptops", "keyboards", "mice", "cables", "storage", "network accessories", "peripherals"], checks: ["exact make/model and technical datasheet", "OEM authorisation where required", "warranty", "country of origin/local content declarations", "service and support coverage"] },
  { id: "housekeeping", label: "Housekeeping supplies", examples: ["cleaning chemicals", "mops", "brooms", "brushes", "tissue", "garbage bags", "dispensers"], checks: ["composition and safety datasheet for chemicals", "size/capacity", "pack size", "applicable quality certification", "handling/storage instructions"] }
] as const;

export const BusinessProfileSchema = z.object({
  legalName: z.string().trim().min(2).max(200),
  organisationType: z.enum(["proprietorship", "partnership", "llp", "private_limited", "public_limited", "other"]),
  businessRole: z.literal("trader_reseller"),
  gstin: z.string().trim().toUpperCase().optional().default(""),
  pan: z.string().trim().toUpperCase().optional().default(""),
  udyamNumber: z.string().trim().optional().default(""),
  registeredState: z.string().trim().min(2).max(100),
  registeredCity: z.string().trim().min(2).max(100),
  categories: z.array(z.enum(["stationery", "office", "packaging", "computer", "housekeeping"])).min(1),
  brands: z.array(z.string().trim().min(1).max(100)).default([]),
  supplyStates: z.array(z.string().trim().min(2).max(100)).default([]),
  hasOemAuthorisations: z.boolean().default(false),
  hasDirectManufacturerRelationships: z.boolean().default(false),
  inventoryModel: z.enum(["own_stock", "back_to_back", "hybrid", "dropship"]).default("hybrid"),
  fulfilmentCapacity: z.string().max(2000).optional().default(""),
  ownerConfirmed: z.boolean().default(false)
});

export type BusinessProfileInput = z.infer<typeof BusinessProfileSchema>;

export function getCategoryRequirements(categoryIds: string[]) {
  return SUPPLY_CATEGORIES.filter(category => categoryIds.includes(category.id));
}
