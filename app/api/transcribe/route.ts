import { NextResponse } from "next/server";
import { nanoid } from "nanoid";
import type { Word } from "@/lib/types";

const OPENAI_MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
const OPENAI_REQUEST_TIMEOUT_MS = 55_000;
const OPENAI_SUPPORTED_EXTENSIONS = new Set([
  "mp3",
  "mp4",
  "mpeg",
  "mpga",
  "m4a",
  "wav",
  "webm",
]);
const OPENAI_SUPPORTED_MIME_TYPES = new Set([
  "audio/mpeg",
  "audio/mp4",
  "audio/mpga",
  "audio/wav",
  "audio/webm",
  "audio/x-m4a",
  "audio/x-wav",
  "video/mp4",
  "video/mpeg",
  "video/webm",
]);

class HttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function getExtension(name: string): string {
  const idx = name.lastIndexOf(".");
  return idx === -1 ? "" : name.slice(idx + 1).toLowerCase();
}

function isSupportedFile(file: File): boolean {
  if (file.type && OPENAI_SUPPORTED_MIME_TYPES.has(file.type)) {
    return true;
  }
  return OPENAI_SUPPORTED_EXTENSIONS.has(getExtension(file.name));
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const audioFile = formData.get("audio") as File | null;
    const apiKey = process.env.OPENAI_API_KEY;

    if (!audioFile) {
      return NextResponse.json({ error: "No audio file provided" }, { status: 400 });
    }
    if (!apiKey) {
      return NextResponse.json(
        { error: "Server is missing OPENAI_API_KEY" },
        { status: 500 }
      );
    }
    if (audioFile.size > OPENAI_MAX_UPLOAD_BYTES) {
      throw new HttpError(
        400,
        "File is too large for transcription. OpenAI supports files up to 25MB."
      );
    }
    if (!isSupportedFile(audioFile)) {
      throw new HttpError(
        400,
        "Unsupported file format for transcription. Use mp3, mp4, mpeg, mpga, m4a, wav, or webm."
      );
    }

    return await handleWhisper(audioFile, apiKey);
  } catch (err) {
    if (err instanceof HttpError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    const message = err instanceof Error ? err.message : "Transcription failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

async function handleWhisper(audioFile: File, apiKey: string) {
  const form = new FormData();
  form.append("file", audioFile);
  form.append("model", "whisper-1");
  form.append("response_format", "verbose_json");
  form.append("timestamp_granularities[]", "word");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), OPENAI_REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: form,
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new HttpError(
        504,
        "Transcription request timed out after 55 seconds. Try a shorter clip or smaller file."
      );
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    const text = await response.text();
    let message = text;
    try {
      const parsed = JSON.parse(text) as { error?: { message?: string } };
      message = parsed.error?.message ?? text;
    } catch {
      // Keep plain text response when upstream does not return JSON.
    }
    throw new HttpError(
      response.status,
      `OpenAI API error (${response.status}): ${message.slice(0, 500)}`
    );
  }

  const data = await response.json() as {
    duration?: number;
    words?: Array<{ word: string; start: number; end: number }>;
  };

  if (!data.words?.length) {
    throw new HttpError(422, "No words detected in the audio");
  }

  const words: Word[] = data.words.map(
    (w: { word: string; start: number; end: number }) => ({
      id: nanoid(),
      text: w.word,
      start: w.start,
      end: w.end,
      confidence: 1.0,
    })
  );

  return NextResponse.json({
    words,
    duration: data.duration ?? words[words.length - 1].end,
  });
}
