import { describe, expect, it } from "vitest";
import { passwordSchema } from "@/lib/password-policy";

describe("politique de mot de passe", () => {
  it("refuse trop court, sans chiffre ou sans lettre", () => {
    expect(passwordSchema.safeParse("court1").success).toBe(false);
    expect(passwordSchema.safeParse("sanschiffreici").success).toBe(false);
    expect(passwordSchema.safeParse("1234567890123").success).toBe(false);
  });
  it("accepte un mot de passe conforme", () => {
    expect(passwordSchema.safeParse("Biblio2026ok").success).toBe(true);
  });
});
