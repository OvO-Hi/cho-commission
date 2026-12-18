// 여러 줄 텍스트를 목록 항목 배열로. 앞뒤 공백을 지우고 빈 줄은 버린다.
// 모델 상세의 포함 파일 / 포함 요소 / 이용 규약처럼 "한 줄에 한 항목" 으로 저장된 값에 쓴다.
export function splitLines(text: string | null | undefined): string[] {
  if (!text) return [];
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}
