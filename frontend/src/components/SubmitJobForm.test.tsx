import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SubmitJobForm } from "./SubmitJobForm";

function renderWithClient(ui: React.ReactElement) {
  const client = new QueryClient();
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe("SubmitJobForm", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("submits a sentiment job with the entered text", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: "job-1", model_type: "sentiment", status: "pending" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    renderWithClient(<SubmitJobForm />);

    fireEvent.change(screen.getByPlaceholderText("Enter text to analyze"), {
      target: { value: "This is great" },
    });
    fireEvent.click(screen.getByText("Submit job"));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/jobs", expect.objectContaining({ method: "POST" })));
  });
});
