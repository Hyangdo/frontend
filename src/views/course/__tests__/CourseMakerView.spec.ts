import { expect, it, vi } from "vite-plus/test";
import { mount, flushPromises } from "@vue/test-utils";
import CourseMakerView from "../CourseMakerView.vue";
import { createCourse } from "@/api/courses";
const replace = vi.hoisted(() => vi.fn());
vi.mock("vue-router", () => ({
  useRouter: () => ({ replace }),
  useRoute: () => ({ query: {} }),
  onBeforeRouteLeave: vi.fn(),
  RouterLink: { template: "<a><slot /></a>" },
}));
vi.mock("@/api/courses", () => ({ createCourse: vi.fn() }));

it("저장 오류가 난 일차를 열고 입력을 보존한 뒤 다시 저장한다", async () => {
  const wrapper = mount(CourseMakerView, { global: { stubs: { BaseMap: true } } });
  await wrapper.get(".meta input").setValue("구미 여행");
  await wrapper.get("select").setValue("47");
  wrapper.getComponent({ name: "BaseMap" }).vm.$emit("select", { lat: 36.1, lng: 128.3 });
  await wrapper.get('[aria-label="장소 이름"]').setValue("역");
  await wrapper.get(".add").trigger("click");
  await wrapper.get(".plan button").trigger("click");
  vi.mocked(createCourse).mockRejectedValueOnce({
    isAxiosError: true,
    response: {
      data: {
        code: "VALIDATION_FAILED",
        message: "확인 필요",
        fieldErrors: [{ field: "items[0].placeName", reason: "이름 오류" }],
      },
    },
  });
  await wrapper.get("form").trigger("submit");
  await flushPromises();
  expect(wrapper.text()).toContain("이름 오류");
  expect(replace).not.toHaveBeenCalled();
  await wrapper.get("article input").setValue("구미역");
  vi.mocked(createCourse).mockResolvedValueOnce(7);
  await wrapper.get("form").trigger("submit");
  await flushPromises();
  expect(vi.mocked(createCourse).mock.calls[1]?.[0].items[0]?.placeName).toBe("구미역");
  expect(replace).toHaveBeenCalledWith(
    expect.objectContaining({ name: "course-detail", params: { id: 7 } }),
  );
  wrapper.unmount();
});
