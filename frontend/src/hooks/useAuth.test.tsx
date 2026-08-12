import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AuthProvider, useAuth } from "./useAuth";

function mockFetch() {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = typeof input === "string" ? input : input.toString();

    if (url.includes("/api/auth/refresh")) {
      return { ok: false, json: async () => ({}) } as Response;
    }
    if (url.includes("/api/auth/login")) {
      return { ok: true, json: async () => ({ access_token: "token123", refresh_token: "refresh123" }) } as Response;
    }
    if (url.includes("/api/auth/me")) {
      return { ok: true, json: async () => ({ id: "user-1", email: "user@example.com" }) } as Response;
    }
    return { ok: true, json: async () => ({}) } as Response;
  });
}

describe("useAuth", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("has no session on mount when there's no valid refresh cookie", async () => {
    vi.stubGlobal("fetch", mockFetch());

    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.isAuthenticated).toBe(false);
  });

  it("logs in and exposes the authenticated user", async () => {
    vi.stubGlobal("fetch", mockFetch());

    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.login("user@example.com", "password123");
    });

    await waitFor(() => expect(result.current.isAuthenticated).toBe(true));
    expect(result.current.user?.email).toBe("user@example.com");
  });

  it("logs out and clears the user", async () => {
    vi.stubGlobal("fetch", mockFetch());

    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.login("user@example.com", "password123");
    });
    act(() => result.current.logout());

    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeNull();
  });
});
