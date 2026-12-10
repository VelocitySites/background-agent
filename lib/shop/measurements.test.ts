import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  bodyTypeFromMeasurements,
  hasMeasurements,
  parseHeightInches,
  parseInches,
  parseShoeSize,
  recommendSizes,
  type ShopperMeasurements,
} from "./measurements";

describe("parsers", () => {
  it("reads height in feet and inches", () => {
    assert.equal(parseHeightInches("5'10\""), 70);
    assert.ok(Math.abs((parseHeightInches("178 cm") ?? 0) - 70.08) < 0.2);
  });

  it("reads chest inches and cm", () => {
    assert.equal(parseInches("40\""), 40);
    assert.ok(Math.abs((parseInches("102 cm") ?? 0) - 40.16) < 0.2);
  });

  it("converts EU shoe sizes into US", () => {
    assert.equal(parseShoeSize("10"), 10);
    assert.equal(parseShoeSize("43"), 10);
  });
});

describe("recommendSizes", () => {
  it("maps a 40/32/10 shopper to M / 32 / 10", () => {
    const shopper: ShopperMeasurements = {
      height: "5'10\"",
      weight: "165 lbs",
      chest: "40\"",
      waist: "32\"",
      hips: "38\"",
      inseam: "32\"",
      shoeSize: "10",
    };
    const rec = recommendSizes(shopper);
    assert.equal(rec.tops, "M");
    assert.equal(rec.bottoms, "32");
    assert.equal(rec.shoes, "10");
    assert.equal(true, hasMeasurements(shopper));
  });
});

describe("bodyTypeFromMeasurements", () => {
  it("uses athletic when the chest-waist drop is large", () => {
    assert.equal(
      bodyTypeFromMeasurements({
        height: "6'0\"",
        weight: "185 lbs",
        chest: "44\"",
        waist: "32\"",
        hips: "38\"",
        inseam: "32\"",
        shoeSize: "11",
      }),
      1
    );
  });
});
