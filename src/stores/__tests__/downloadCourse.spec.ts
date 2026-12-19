import { it, expect, vi } from "vite-plus/test";
import { downloadCourse } from "@/lib/downloadCourse";
it("다운로드 파일 이름과 JSON 본문을 검증한다", async () => {
  const create = vi.fn((_blob: Blob) => "blob:course");
  const revoke = vi.fn();
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  vi.stubGlobal("URL", { createObjectURL: create, revokeObjectURL: revoke });
  try {
    const file = {
      format: "hyangdo-course",
      version: 1,
      courseName: "구미/당일",
      regionCode: "47190",
      items: [{ order: 1, name: "시장", lat: 36, lng: 128, category: "SPECIALTY" }],
    } as const;
    downloadCourse({ ...file, items: [...file.items] });
    expect((click.mock.instances[0] as HTMLAnchorElement).download).toBe("향도-구미_당일.json");
    const reader = new FileReader();
    const content = await new Promise<string>((resolve, reject) => {
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsText(create.mock.calls[0]![0]);
    });
    expect(JSON.parse(content)).toEqual(file);
    await vi.waitFor(() => expect(revoke).toHaveBeenCalledWith("blob:course"));
  } finally {
    click.mockRestore();
    vi.unstubAllGlobals();
  }
});
