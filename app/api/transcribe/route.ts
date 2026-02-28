import { NextResponse } from "next/server";
import { nanoid } from "nanoid";
import type { Word } from "@/lib/types";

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

    return await handleWhisper(audioFile, apiKey);
  } catch (err) {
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

  const response = await fetch(
    "https://api.openai.com/v1/audio/transcriptions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: form,
    }
  );

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`OpenAI API error (${response.status}): ${text}`);
  }

  const data = await response.json();

  if (!data.words?.length) {
    throw new Error("No words detected in the audio");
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
