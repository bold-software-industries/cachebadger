// tests/uri.test.ts
import { describe, it, expect } from "vitest";
import { parseUri, buildUri, isValidUri, matchesPattern } from "../src/uri.js";

describe("parseUri", () => {
  it("parses a full URI", () => {
    const parsed = parseUri("mstore://johannes/billing/invoices/2024/inv-001");
    expect(parsed.user).toBe("johannes");
    expect(parsed.namespace).toBe("billing");
    expect(parsed.pathSegments).toEqual(["invoices", "2024", "inv-001"]);
    expect(parsed.fullPath).toBe("johannes/billing/invoices/2024/inv-001");
  });

  it("parses a shared namespace URI", () => {
    const parsed = parseUri("mstore://shared/config/defaults");
    expect(parsed.user).toBe("shared");
    expect(parsed.namespace).toBe("config");
    expect(parsed.pathSegments).toEqual(["defaults"]);
  });

  it("parses a URI with only user and namespace", () => {
    const parsed = parseUri("mstore://johannes/billing");
    expect(parsed.user).toBe("johannes");
    expect(parsed.namespace).toBe("billing");
    expect(parsed.pathSegments).toEqual([]);
  });

  it("throws on invalid scheme", () => {
    expect(() => parseUri("http://foo/bar")).toThrow("Invalid mstore URI");
  });

  it("throws on URI with only user segment", () => {
    expect(() => parseUri("mstore://johannes")).toThrow(
      "URI must have at least user and namespace"
    );
  });

  it("throws on empty URI", () => {
    expect(() => parseUri("")).toThrow("Invalid mstore URI");
  });
});

describe("buildUri", () => {
  it("builds a URI from components", () => {
    expect(buildUri("johannes", "billing", ["invoices", "inv-001"])).toBe(
      "mstore://johannes/billing/invoices/inv-001"
    );
  });

  it("builds a URI with no path segments", () => {
    expect(buildUri("johannes", "billing", [])).toBe(
      "mstore://johannes/billing"
    );
  });
});

describe("isValidUri", () => {
  it("returns true for valid URIs", () => {
    expect(isValidUri("mstore://johannes/billing/inv-001")).toBe(true);
  });

  it("returns false for invalid URIs", () => {
    expect(isValidUri("http://foo")).toBe(false);
    expect(isValidUri("mstore://onlyone")).toBe(false);
    expect(isValidUri("")).toBe(false);
  });
});

describe("matchesPattern", () => {
  it("matches exact URI", () => {
    expect(
      matchesPattern(
        "mstore://johannes/sensors/temp",
        "johannes/sensors/temp"
      )
    ).toBe(true);
  });

  it("matches wildcard pattern", () => {
    expect(
      matchesPattern(
        "mstore://johannes/sensors/temp/daily",
        "johannes/sensors/*"
      )
    ).toBe(true);
  });

  it("does not match different user", () => {
    expect(
      matchesPattern("mstore://other/sensors/temp", "johannes/sensors/*")
    ).toBe(false);
  });

  it("does not match shorter path than pattern prefix", () => {
    expect(
      matchesPattern("mstore://johannes/sensors", "johannes/sensors/temp/*")
    ).toBe(false);
  });
});
