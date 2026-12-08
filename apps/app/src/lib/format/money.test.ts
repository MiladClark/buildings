import { describe, expect, it } from "vitest";
import {
  ceilRialToWholeToman,
  formatToman,
  formatTomanNumber,
  formatVariance,
  normalizeDigits,
  toToman,
  tomanInputToRial,
} from "./money";

describe("whole-toman round-up input and display", () => {
  it.each(["4500000", "4,500,000", "۴٬۵۰۰٬۰۰۰", "٤٬٥٠٠٬٠٠٠", " 4 500 000 "])(
    "records the 4.5 million toman cleaning cost correctly: %s",
    (input) => {
      expect(tomanInputToRial(input)).toBe(45_000_000);
      expect(formatToman(tomanInputToRial(input))).toBe("۴,۵۰۰,۰۰۰ تومان");
    },
  );

  it("rounds fractional rial values UP to whole tomans with zero decimals", () => {
    expect(formatToman(3_887_059)).toBe("۳۸۸,۷۰۶ تومان");
    expect(toToman(3_887_059)).toBe(388_706);
    expect(ceilRialToWholeToman(3_887_051)).toBe(3_887_060);
    expect(ceilRialToWholeToman(3_887_050)).toBe(3_887_050);
    expect(formatToman(-150_000)).toBe("-۱۵,۰۰۰ تومان");
    expect(formatToman(-150_001)).toBe("-۱۵,۰۰۱ تومان");
    expect(formatToman(0)).toBe("۰ تومان");
  });

  it("round-trips whole-toman values and rounds decimal inputs UP", () => {
    for (const amount of [
      0,
      10,
      90,
      100,
      9990,
      3_887_060,
      45_000_000,
    ]) {
      expect(tomanInputToRial(formatTomanNumber(amount))).toBe(amount);
    }
    expect(tomanInputToRial("۱۲۳٫۴")).toBe(1240);
    expect(tomanInputToRial("0.1")).toBe(10);
    expect(tomanInputToRial("1.23")).toBe(20);
    expect(tomanInputToRial("")).toBe(0);
  });

  it("formats variances and normalizes Persian/Arabic digits", () => {
    expect(formatVariance(0)).toBe("مطابق برآورد");
    expect(formatVariance(3_000_000)).toBe("۳۰۰,۰۰۰ تومان بیشتر از برآورد");
    expect(formatVariance(-3_000_000)).toBe("۳۰۰,۰۰۰ تومان کمتر از برآورد");
    expect(normalizeDigits("واحد ۱۲ / ١٢")).toBe("واحد 12 / 12");
  });

  it.each([
    "-100",
    "1e6",
    "100 تومان",
    "oops",
    "NaN",
    "Infinity",
    "1.2.3",
    "9007199254740992",
  ])("rejects invalid or lossy input: %s", (input) => {
    expect(() => tomanInputToRial(input)).toThrow();
  });
});
