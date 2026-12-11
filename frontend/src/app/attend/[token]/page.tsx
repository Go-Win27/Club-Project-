"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { firstError, publicApi } from "@/lib/api";
import { PublicChrome } from "@/components/public/PublicChrome";

export default function AttendPage() {
  const { token } = useParams<{ token: string }>();
  const [info, setInfo] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    publicApi.attendanceLookup(token).then((r) => setInfo(r.data)).catch((err) => setError(firstError(err)));
  }, [token]);

  useEffect(() => {
    const video = videoRef.current;
    navigator.mediaDevices?.getUserMedia({ video: { facingMode: "user" } }).then((stream) => {
      if (video) video.srcObject = stream;
    }).catch(() => undefined);
    return () => {
      const stream = video?.srcObject as MediaStream | undefined;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  async function mark(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 10000 }),
      );
      const fd = new FormData();
      fd.append("lat", String(pos.coords.latitude));
      fd.append("lng", String(pos.coords.longitude));
      fd.append("accuracy", String(pos.coords.accuracy));
      const canvas = canvasRef.current;
      const video = videoRef.current;
      if (canvas && video) {
        canvas.width = video.videoWidth || 640;
        canvas.height = video.videoHeight || 480;
        canvas.getContext("2d")?.drawImage(video, 0, 0);
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
        if (blob) fd.append("selfie", blob, "selfie.jpg");
      }
      await publicApi.attendanceMark(token, fd);
      setMessage("Attendance marked.");
    } catch (err) {
      setError(firstError(err));
    }
  }

  const event = (info?.event as { title?: string; venue?: string }) ?? {};

  return (
    <PublicChrome>
      <main className="mx-auto max-w-md px-5 py-12">
        <h1 className="text-3xl font-extrabold">Mark attendance</h1>
        <p className="mt-2 text-sm text-muted">{String(info?.participant_name ?? "")} · {event.title} · {event.venue}</p>
        <form onSubmit={mark} className="mt-6 grid gap-3">
          <video ref={videoRef} autoPlay playsInline className="w-full rounded-2xl bg-black" />
          <canvas ref={canvasRef} className="hidden" />
          {error ? <p className="text-sm text-red-600">{error}</p> : null}
          {message ? <p className="text-sm text-green-700">{message}</p> : null}
          <button className="btn-primary">Use location + camera</button>
        </form>
      </main>
    </PublicChrome>
  );
}
