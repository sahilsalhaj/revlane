import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError, api } from "../lib/api";

describe("api client", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("throws structured errors for failed responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 403,
        json: async () => ({ detail: "Admin access required" })
      })
    );

    await expect(api.adminAnalytics("bad-token")).rejects.toMatchObject({
      status: 403,
      detail: { detail: "Admin access required" }
    } satisfies Partial<ApiError>);
  });

  it("sends bearer tokens for protected requests", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => []
    });
    vi.stubGlobal("fetch", fetchMock);

    await api.sellerProducts("token-123");

    const headers = fetchMock.mock.calls[0][1].headers as Headers;
    expect(headers.get("Authorization")).toBe("Bearer token-123");
  });

  it("sends product images as multipart files", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ images: [] })
    });
    vi.stubGlobal("fetch", fetchMock);

    const file = new File(["image"], "upload.png", { type: "image/png" });
    await api.uploadSellerProductImages("token-123", "product-1", [file]);

    const init = fetchMock.mock.calls[0][1];
    const headers = init.headers as Headers;
    const body = init.body as FormData;
    expect(headers.get("Content-Type")).toBeNull();
    expect(body.getAll("files")).toEqual([file]);
  });
});
