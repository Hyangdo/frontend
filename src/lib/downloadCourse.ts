import type { CourseFile } from "@/api/types";

export function downloadCourse(file: CourseFile) {
  const blob = new Blob([JSON.stringify(file, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  const anchor = document.createElement("a");
  anchor.href = URL.createObjectURL(blob);
  anchor.download = "향도-" + file.courseName.replace(/[\\/:*?"<>|]/g, "_") + ".json";
  document.body.append(anchor);
  try {
    anchor.click();
  } finally {
    anchor.remove();
    // 다운로드가 URL을 참조할 때까지 한 이벤트 루프 동안 유지한다.
    setTimeout(() => URL.revokeObjectURL(anchor.href), 0);
  }
}
