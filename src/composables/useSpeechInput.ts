import { onBeforeUnmount, ref } from "vue";

// 브라우저의 음성 인식(Web Speech API). 크롬 계열에서 동작하고, 지원하지 않는 브라우저에서는 supported가 false다.
interface SpeechResultEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
}
interface SpeechRecognizer {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type SpeechRecognizerClass = new () => SpeechRecognizer;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognizerClass;
    webkitSpeechRecognition?: SpeechRecognizerClass;
  }
}

const MESSAGES: Record<string, string> = {
  "not-allowed": "마이크를 쓸 수 없습니다. 브라우저에서 마이크 사용을 허용해 주세요.",
  "service-not-allowed": "마이크를 쓸 수 없습니다. 브라우저에서 마이크 사용을 허용해 주세요.",
  "no-speech": "말소리를 듣지 못했습니다. 다시 눌러 말해 주세요.",
  "audio-capture": "마이크를 찾지 못했습니다.",
  network: "음성 인식 서버에 연결하지 못했습니다. 글로 입력해 주세요.",
};

/**
 * 말한 내용을 글로 받는다. 말하는 동안 onText가 지금까지 들은 문장으로 여러 번 불린다.
 * 한 문장을 다 들으면 스스로 멈춘다.
 */
export function useSpeechInput(onText: (text: string) => void) {
  const Recognizer = window.SpeechRecognition ?? window.webkitSpeechRecognition;
  const listening = ref(false);
  const error = ref("");
  let recognizer: SpeechRecognizer | undefined;

  function start() {
    if (!Recognizer || listening.value) return;
    error.value = "";
    recognizer = new Recognizer();
    recognizer.lang = "ko-KR";
    recognizer.interimResults = true;
    recognizer.continuous = false;
    recognizer.onresult = (event) => {
      onText(
        Array.from(event.results)
          .map((result) => result[0]?.transcript ?? "")
          .join("")
          .trim(),
      );
    };
    recognizer.onerror = (event) => {
      // 사용자가 직접 멈춘 것은 오류로 알리지 않는다.
      if (event.error !== "aborted")
        error.value = MESSAGES[event.error] ?? "음성을 인식하지 못했습니다. 글로 입력해 주세요.";
    };
    recognizer.onend = () => {
      listening.value = false;
    };
    try {
      recognizer.start();
      listening.value = true;
    } catch {
      error.value = "음성 인식을 시작하지 못했습니다. 글로 입력해 주세요.";
    }
  }

  function stop() {
    recognizer?.stop();
  }

  onBeforeUnmount(() => recognizer?.abort());

  return {
    /** 이 브라우저가 음성 인식을 지원한다. */
    supported: Recognizer !== undefined,
    listening,
    error,
    start,
    stop,
    toggle: () => (listening.value ? stop() : start()),
  };
}
