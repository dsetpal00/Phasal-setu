import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ImageUploader, type PickedImage } from "@/components/app/image-uploader";

vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

function Upload() {
  const [images, setImages] = useState<PickedImage[]>([]);
  return <ImageUploader value={images} onChange={setImages} />;
}

beforeEach(() => {
  let id = 0;
  vi.stubGlobal("URL", { createObjectURL: vi.fn(() => `blob:test-${id++}`), revokeObjectURL: vi.fn() });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("visit image rules", () => {
  it("accepts JPG, PNG and WEBP images", () => {
    render(<Upload />);
    fireEvent.change(screen.getByLabelText("Leaf images"), { target: { files: [
      new File(["jpg"], "leaf.jpg", { type: "image/jpeg" }),
      new File(["png"], "leaf.png", { type: "image/png" }),
      new File(["webp"], "leaf.webp", { type: "image/webp" }),
    ] } });
    expect(screen.getAllByRole("img")).toHaveLength(3);
  });

  it("rejects unsupported image types", () => {
    render(<Upload />);
    fireEvent.change(screen.getByLabelText("Leaf images"), { target: { files: [new File(["gif"], "leaf.gif", { type: "image/gif" })] } });
    expect(screen.queryAllByRole("img")).toHaveLength(0);
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });

  it("allows at most four images per visit", () => {
    render(<Upload />);
    fireEvent.change(screen.getByLabelText("Leaf images"), { target: { files: Array.from({ length: 5 }, (_, i) => new File(["png"], `leaf-${i}.png`, { type: "image/png" })) } });
    expect(screen.getAllByRole("img")).toHaveLength(4);
  });

  it("removes a selected image and releases its preview", () => {
    render(<Upload />);
    fireEvent.change(screen.getByLabelText("Leaf images"), { target: { files: [new File(["png"], "leaf.png", { type: "image/png" })] } });
    fireEvent.click(screen.getByRole("button", { name: "Remove image 1" }));
    expect(screen.queryAllByRole("img")).toHaveLength(0);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:test-0");
  });
});