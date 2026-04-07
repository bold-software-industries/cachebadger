// tests/encryption.test.ts
import { describe, it, expect } from "vitest";
import { Encryptor } from "../src/encryption.js";

describe("Encryptor", () => {
  const key = Buffer.from("a]&$=+3P!b@1cD2eF3gH4iJ5kL6mN7oP", "utf-8").toString("base64");

  it("encrypts and decrypts a string", () => {
    const enc = new Encryptor(key);
    const plaintext = "hello world";
    const ciphertext = enc.encrypt(plaintext);
    expect(ciphertext).not.toBe(plaintext);
    expect(enc.decrypt(ciphertext)).toBe(plaintext);
  });

  it("encrypts and decrypts JSON content", () => {
    const enc = new Encryptor(key);
    const data = JSON.stringify({ value: 42, nested: { a: [1, 2, 3] } });
    const ciphertext = enc.encrypt(data);
    expect(JSON.parse(enc.decrypt(ciphertext))).toEqual({
      value: 42,
      nested: { a: [1, 2, 3] },
    });
  });

  it("produces different ciphertext for same input (random IV)", () => {
    const enc = new Encryptor(key);
    const a = enc.encrypt("same");
    const b = enc.encrypt("same");
    expect(a).not.toBe(b);
  });

  it("throws on tampered ciphertext", () => {
    const enc = new Encryptor(key);
    const ciphertext = enc.encrypt("hello");
    const tampered = ciphertext.slice(0, -4) + "XXXX";
    expect(() => enc.decrypt(tampered)).toThrow();
  });

  it("throws when ENCRYPTION_KEY is not valid base64", () => {
    expect(() => new Encryptor("not-valid-base64!!!")).toThrow("valid base64");
  });

  it("throws when base64 key decodes to wrong length", () => {
    const shortKey = Buffer.alloc(10).toString("base64");
    expect(() => new Encryptor(shortKey)).toThrow("32 bytes");
  });
});
