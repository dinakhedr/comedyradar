"use client";

import { useEffect, useRef, useState } from "react";
import { errorCls } from "@/components/auth/fields";
import type { FormEvent } from "react";
import { missingPosters, POSTER_FILES, postersNeeded, shrinkTo, TALL_SIZE, WIDE_SIZE } from "@/lib/posters";

type PosterErrors = { poster?: string; poster_tall?: string };

/**
 * Checks both posters in the browser before a publish is sent (Dina, 2026-12-20), so a missing one
 * is named at once and the poster already picked is not lost on a round trip. The server checks again.
 */
export function usePosterCheck(start: { wide: string | null; tall: string | null }, opts: { admin: boolean; onTour: boolean }) {
  const [posters, setPosters] = useState(start);
  const [missing, setMissing] = useState<PosterErrors>({});
  const onPosters = (p: { wide: string | null; tall: string | null }) => {
    setPosters(p);
    setMissing((m) => ({ ...(p.wide ? {} : m.poster ? { poster: m.poster } : {}), ...(p.tall ? {} : m.poster_tall ? { poster_tall: m.poster_tall } : {}) }));
  };
  const onSubmit = (ev: FormEvent<HTMLFormElement>) => {
    const by = (ev.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const status = new FormData(ev.currentTarget).get("status");
    const intent = by?.name === "intent" ? by.value : "publish";
    if (!postersNeeded({ admin: opts.admin, intent, status: typeof status === "string" ? status : "", onTour: opts.onTour })) return setMissing({});
    const miss = missingPosters({ wide: !!posters.wide, tall: !!posters.tall });
    setMissing(miss);
    if (miss.poster || miss.poster_tall) {
      ev.preventDefault();
      ev.currentTarget.querySelector("[data-posters]")?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };
  const errors = (server: PosterErrors): PosterErrors => ({ poster: missing.poster ?? server.poster, poster_tall: missing.poster_tall ?? server.poster_tall });
  return { onPosters, onSubmit, errors, both: !!posters.wide && !!posters.tall };
}

/**
 * The two poster boxes on the show and tour forms (Dina, 2026-11-27):
 * wide (1376 × 768, used everywhere) and tall (896 × 1200, 3:4, used only on the single page).
 * Both required to publish (Dina, 2026-12-20, option C: sizes as plain text, and written large
 * inside each empty box). A tour date may leave them empty: it uses the tour's posters.
 * Sends `poster` / `poster_tall` files, and `poster_remove` / `poster_tall_remove`
 * when an existing poster is taken off.
 */
export function PosterFields({
  wide,
  tall,
  errors,
  page,
  required = true,
  onChange,
}: {
  wide: string | null;
  tall: string | null;
  errors?: { poster?: string; poster_tall?: string };
  /** "show" or "tour": which single page the tall poster is for. */
  page: "show" | "tour";
  /** False for a tour date: it may use the tour's posters. */
  required?: boolean;
  onChange?: (posters: { wide: string | null; tall: string | null }) => void;
}) {
  const [w, setW] = useState(wide);
  const [t, setT] = useState(tall);
  const report = useRef(onChange);
  useEffect(() => {
    report.current = onChange;
  });
  useEffect(() => {
    report.current?.({ wide: w, tall: t });
  }, [w, t]);

  return (
    <div data-posters className="flex flex-col gap-3">
      <div>
        <p className="font-extrabold">
          Posters {required && <span className="text-sm font-extrabold text-[#b3124e]">Both required</span>}
        </p>
        <p className="text-sm text-radar-purple/75">
          {required ? "Add a wide and a tall poster, each at its own size." : "Optional for a tour date: without its own posters it uses the tour's."}
        </p>
      </div>
      <div className="grid gap-5 sm:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] sm:items-start">
        <PosterBox
          name="poster"
          label="Wide poster"
          size={WIDE_SIZE}
          shape="Landscape"
          inside={{ size: WIDE_SIZE.replace(" px", ""), note: "pixels, landscape" }}
          required={required}
          where="homepage Spotlight, show cards, lists, search and tour banners"
          ratio="aspect-[1376/768]"
          url={w}
          setUrl={setW}
          error={errors?.poster}
        />
        <PosterBox
          name="poster_tall"
          label="Tall poster"
          size={TALL_SIZE}
          shape="Portrait 3:4"
          inside={{ size: TALL_SIZE.replace(" px", ""), note: "pixels, portrait 3:4" }}
          required={required}
          where={`the ${page} page only`}
          ratio="aspect-[3/4]"
          url={t}
          setUrl={setT}
          error={errors?.poster_tall}
        />
      </div>
      <p className="text-sm text-radar-purple/75">Tip: keep the show name and date away from the edges.</p>
    </div>
  );
}

function PosterBox({
  name,
  label,
  size,
  shape,
  inside,
  required,
  where,
  ratio,
  url,
  setUrl,
  error,
}: {
  name: string;
  label: string;
  size: string;
  shape: string;
  inside: { size: string; note: string };
  required: boolean;
  where: string;
  ratio: string;
  url: string | null;
  setUrl: (v: string | null) => void;
  error?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [removed, setRemoved] = useState(false);
  const [over, setOver] = useState(false);
  const id = `${name}-file`;
  const guideId = `${name}-guide`;
  const errId = `${name}-error`;

  useEffect(() => () => {
    if (url?.startsWith("blob:")) URL.revokeObjectURL(url);
  }, [url]);

  const [busy, setBusy] = useState(false);

  // Big posters are shrunk here before sending, so two of them fit in one save.
  const pick = async (files: FileList | null) => {
    const f = files?.[0];
    if (!f) return;
    setRemoved(false);
    setUrl(URL.createObjectURL(f));
    if (!f.type.startsWith("image/")) return;
    setBusy(true);
    try {
      const small = await shrink(f);
      if (small && input.current) {
        const dt = new DataTransfer();
        dt.items.add(small);
        input.current.files = dt.files;
      }
    } catch {
      // Keep the original file; the server still checks its type and size.
    } finally {
      setBusy(false);
    }
  };

  const smallBtn =
    "flex min-h-9 items-center rounded-[10px] bg-white px-3 text-[13px] font-extrabold text-radar-purple shadow-[0_1px_4px_rgba(0,0,0,0.2)] hover:bg-lavender cursor-pointer";

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div>
        <label htmlFor={id} className="font-extrabold">
          {label}{" "}
          {required ? (
            <span className="text-[#b3124e]" aria-hidden="true">
              *
            </span>
          ) : (
            <span className="text-sm font-bold text-radar-purple/60">(optional)</span>
          )}
        </label>
        <p id={guideId} className="flex flex-col leading-snug">
          <strong className="text-[17px] font-black text-radar-purple">{size}</strong>
          <span className="text-[15px] font-semibold text-radar-purple/80">
            {shape}. {POSTER_FILES}
          </span>
        </p>
      </div>
      <input
        ref={input}
        id={id}
        name={name}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        aria-describedby={error ? `${guideId} ${errId}` : guideId}
        aria-invalid={error ? true : undefined}
        aria-required={required || undefined}
        onChange={(ev) => void pick(ev.target.files)}
        className="sr-only"
      />
      {removed && <input type="hidden" name={`${name}_remove`} value="1" />}
      {url ? (
        <div className={`relative overflow-hidden rounded-2xl bg-lavender ${ratio}`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- local preview or Supabase Storage */}
          <img src={url} alt={`${label} preview`} className="h-full w-full object-cover" />
          <div className="absolute top-2.5 right-2.5 flex gap-1.5">
            <label htmlFor={id} className={smallBtn}>
              Change
            </label>
            <button
              type="button"
              className={smallBtn}
              onClick={() => {
                if (input.current) input.current.value = "";
                setRemoved(true);
                setUrl(null);
              }}
            >
              Remove
            </button>
          </div>
        </div>
      ) : (
        <label
          htmlFor={id}
          onDragOver={(ev) => {
            ev.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(ev) => {
            ev.preventDefault();
            setOver(false);
            if (input.current && ev.dataTransfer.files.length) {
              input.current.files = ev.dataTransfer.files;
              void pick(ev.dataTransfer.files);
            }
          }}
          className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-3 text-center text-[15px] font-bold text-radar-purple/75 ${ratio} ${
            over ? "border-radar-purple bg-lavender" : error ? "border-[#b3124e] bg-[#fff4f8] hover:bg-lavender" : "border-[#b9a3d8] bg-[#faf7fe] hover:bg-lavender"
          }`}
        >
          <span className="text-[28px] leading-none font-black tracking-wide text-radar-purple sm:text-[34px]">{inside.size}</span>
          <span className="text-sm font-extrabold text-radar-purple/75">{inside.note}</span>
          <span className="mt-1 rounded-[10px] border-2 border-radar-purple bg-white px-4 py-2 font-extrabold text-radar-purple">Choose image</span>
          <span>or drop it here</span>
        </label>
      )}
      {busy && (
        <p role="status" className="text-[13px] font-bold text-radar-purple/75">
          Getting the poster ready…
        </p>
      )}
      {error && (
        <p id={errId} className={errorCls}>
          {error}
        </p>
      )}
      <p className="text-[13px] text-radar-purple/75">
        Shown on: <strong className="text-radar-purple">{where}</strong>
      </p>
    </div>
  );
}

/** Shrinks a big poster to a JPG of at most 2000 px on its long side; null = it is fine as it is. */
async function shrink(file: File): Promise<File | null> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const size = shrinkTo(img.naturalWidth, img.naturalHeight, file.size);
    if (!size) return null;
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#ffffff"; // transparent PNGs get a white background
    ctx.fillRect(0, 0, size.width, size.height);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, size.width, size.height);
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.88));
    if (!blob || blob.size >= file.size) return null;
    const base = file.name.replace(/\.[^.]+$/, "") || "poster";
    return new File([blob], `${base}.jpg`, { type: "image/jpeg" });
  } finally {
    URL.revokeObjectURL(url);
  }
}
