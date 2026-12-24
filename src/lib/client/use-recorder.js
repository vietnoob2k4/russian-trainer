"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { peaksOf } from "./chat-media";

const MEASURE_MS = 100;
export const MAX_SECONDS = 600;
const TYPES = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"];

/** Measures how loud a stream is, from 0 to 1. */
function meterOf(stream) {
  const context = new AudioContext();
  const analyser = context.createAnalyser();
  analyser.fftSize = 512;
  context.createMediaStreamSource(stream).connect(analyser);
  const samples = new Float32Array(analyser.fftSize);
  return {
    read() {
      analyser.getFloatTimeDomainData(samples);
      const sum = samples.reduce((total, value) => total + value * value, 0);
      return Math.sqrt(sum / samples.length);
    },
    close: () => context.close(),
  };
}

/**
 * Records a voice message. `recording` is null or its length and loudness so
 * far; `stop` resolves to a file for `uploadFile`.
 */
export function useRecorder() {
  const [recording, setRecording] = useState(null);
  const session = useRef(null);

  const cancel = useCallback(() => {
    const current = session.current;
    session.current = null;
    if (!current) return;
    current.end();
    setRecording(null);
  }, []);
  useEffect(() => cancel, [cancel]);

  const start = useCallback(async () => {
    const own = { end() {} };
    session.current = own;
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const release = () => {
      for (const track of stream.getTracks()) track.stop();
    };
    // Left, or asked again, while the browser was still asking.
    if (session.current !== own) return release();
    const recorder = new MediaRecorder(stream, {
      mimeType: TYPES.find((type) => MediaRecorder.isTypeSupported(type)),
    });
    const meter = meterOf(stream);
    const levels = [];
    const pieces = [];
    const startedAt = performance.now();
    let seconds = 0;
    const stopped = new Promise((resolve) => {
      recorder.onstop = resolve;
    });
    recorder.ondataavailable = (e) => pieces.push(e.data);
    const timer = setInterval(() => {
      seconds = (performance.now() - startedAt) / 1000;
      levels.push(meter.read());
      setRecording({ seconds, levels: levels.slice(-40) });
      if (seconds >= MAX_SECONDS) end();
    }, MEASURE_MS);
    function end() {
      clearInterval(timer);
      if (recorder.state !== "inactive") recorder.stop();
      release();
      void meter.close().catch(() => {});
    }
    Object.assign(own, {
      end,
      async finish() {
        seconds = Math.max(seconds, 1);
        end();
        await stopped;
        const type = recorder.mimeType.split(";")[0];
        return {
          blob: new Blob(pieces, { type }),
          name: `voice.${type.split("/")[1]}`,
          details: { seconds, peaks: peaksOf(levels) },
        };
      },
    });
    recorder.start();
    setRecording({ seconds: 0, levels: [] });
  }, []);

  const stop = useCallback(async () => {
    const current = session.current;
    session.current = null;
    const file = await current?.finish();
    setRecording(null);
    return file;
  }, []);

  return { recording, start, stop, cancel };
}
