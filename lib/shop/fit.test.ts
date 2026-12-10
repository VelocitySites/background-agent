import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ClothingItem } from "./catalog";
import { fitForItem, pickDefaultSize, recommendSizeForItem } from "./fit";
import type { ShopperMeasurements } from "./measurements";

const shopper: ShopperMeasurements = {
  height: "5'10\"",
  weight: "165 lbs",
  chest: "40\"",
  waist: "32\"",
  hips: "38\"",
  inseam: "32\"",
  shoeSize: "10",
};

function item(partial: Partial<ClothingItem> & Pick<ClothingItem, "slot" | "kind">): ClothingItem {
  return {
    id: partial.id ?? "x",
    name: "Test",
    brand: "Test",
    price: 10,
    affiliateUrl: "https://example.com",
    imageUrl: "",
    colors: ["black"],
    color: "#111",
    accent: "#eee",
    style: ["classic"],
    sizes: ["S", "M", "L"],
    ...partial,
  };
}

describe("recommendSizeForItem", () => {
  it("picks M for a 40-inch chest on lettered tops", () => {
    const tee = item({ slot: "top", kind: "tee", sizes: ["XS", "S", "M", "L", "XL"] });
    assert.equal(recommendSizeForItem(tee, shopper), "M");
  });

  it("picks 32 for a 32-inch waist on numeric bottoms", () => {
    const jeans = item({ slot: "bottom", kind: "jeans", sizes: ["28", "30", "32", "34", "36"] });
    assert.equal(recommendSizeForItem(jeans, shopper), "32");
  });

  it("picks 10 for matching shoe size", () => {
    const shoe = item({ slot: "feet", kind: "leather", sizes: ["8", "9", "10", "11"] });
    assert.equal(recommendSizeForItem(shoe, shopper), "10");
  });

  it("picks 20 for a chain on a 40-inch chest", () => {
    const chain = item({ slot: "accessory", kind: "chain", sizes: ["18", "20", "22"] });
    assert.equal(recommendSizeForItem(chain, shopper), "20");
  });
});

describe("fitForItem", () => {
  const tee = item({ id: "t1", slot: "top", kind: "tee", sizes: ["XS", "S", "M", "L", "XL"] });

  it("calls a matching size true to size", () => {
    const fit = fitForItem(tee, "M", shopper);
    assert.equal(fit.verdict, "true");
  });

  it("flags a smaller size as too small", () => {
    const fit = fitForItem(tee, "S", shopper);
    assert.equal(fit.verdict, "too-small");
  });

  it("flags a larger size as too large", () => {
    const fit = fitForItem(tee, "XL", shopper);
    assert.equal(fit.verdict, "too-large");
  });

  it("asks for measurements when none are saved", () => {
    const empty: ShopperMeasurements = {
      height: "",
      weight: "",
      chest: "",
      waist: "",
      hips: "",
      inseam: "",
      shoeSize: "",
    };
    const fit = fitForItem(tee, "M", empty);
    assert.equal(fit.verdict, "unknown");
  });

  it("treats one-size accessories as one size", () => {
    const glasses = item({
      id: "a1",
      slot: "accessory",
      kind: "glasses",
      sizes: ["One size"],
    });
    const fit = fitForItem(glasses, "One size", shopper);
    assert.equal(fit.verdict, "one-size");
  });
});

describe("pickDefaultSize", () => {
  it("defaults to the recommended size when measurements exist", () => {
    const pants = item({ slot: "bottom", kind: "chinos", sizes: ["28", "30", "32", "34"] });
    assert.equal(pickDefaultSize(pants, shopper), "32");
  });

  it("prefers M when measurements are missing", () => {
    const empty: ShopperMeasurements = {
      height: "",
      weight: "",
      chest: "",
      waist: "",
      hips: "",
      inseam: "",
      shoeSize: "",
    };
    const tee = item({ slot: "top", kind: "graphic", sizes: ["S", "M", "L", "XL"] });
    assert.equal(pickDefaultSize(tee, empty), "M");
  });

  it("prefers shoe 10 when measurements are missing", () => {
    const empty: ShopperMeasurements = {
      height: "",
      weight: "",
      chest: "",
      waist: "",
      hips: "",
      inseam: "",
      shoeSize: "",
    };
    const shoe = item({
      slot: "feet",
      kind: "leather",
      sizes: ["7", "8", "9", "10", "11", "12"],
    });
    assert.equal(pickDefaultSize(shoe, empty), "10");
  });
});
