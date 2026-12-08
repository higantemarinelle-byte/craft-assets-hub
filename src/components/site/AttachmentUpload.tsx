import { useRef } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Paperclip, FileImage, Loader2, CheckCircle2, AlertTriangle } from "lucide-react";
import type { CartAttachment } from "@/lib/cart";
import { supabase } from "@/integrations/supabase/client";
import { createProjectUploadUrl } from "@/lib/project-uploads.functions";
import {
  MAX_PROJECT_FILE_BYTES,
  PROJECT_UPLOAD_BUCKET,
  attachmentUploadState,
  checkProjectUpload,
} from "@/lib/project-uploads";
import { toast } from "sonner";

const MAX_PREVIEW_BYTES = 2 * 1024 * 1024; // 2MB inline preview

// Files picked in this browser session, kept in memory so a failed upload
// can be retried without choosing the file again. Lost on reload.
const pickedFiles = new Map<string, File>();
// Uploads the customer replaced or removed; their late results are ignored.
const superseded = new Set<string>();

function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

async function toDataUrl(file: File): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = () => rej(r.error);
    r.readAsDataURL(file);
  });
}

export function AttachmentUpload({
  label,
  accept,
  value,
  onChange,
  helper,
}: {
  label: string;
  accept?: string;
  value?: CartAttachment;
  onChange: (a: CartAttachment | undefined) => void;
  helper?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const requestUploadUrl = useServerFn(createProjectUploadUrl);

  const upload = async (file: File, base: CartAttachment) => {
    const uploadId = base.uploadId;
    if (!uploadId) return;
    pickedFiles.set(uploadId, file);
    onChange({ ...base, storage_path: undefined, uploadStatus: "uploading" });
    try {
      const { path, token, contentType } = await requestUploadUrl({
        data: { name: file.name, size: file.size, type: file.type },
      });
      const { error } = await supabase.storage
        .from(PROJECT_UPLOAD_BUCKET)
        .uploadToSignedUrl(path, token, file, { contentType });
      if (error) throw error;
      if (superseded.has(uploadId)) return;
      pickedFiles.delete(uploadId);
      onChange({ ...base, storage_path: path, uploadStatus: "done" });
    } catch (err) {
      console.error("[AttachmentUpload] upload failed", err);
      if (superseded.has(uploadId)) return;
      onChange({ ...base, storage_path: undefined, uploadStatus: "failed" });
    }
  };

  const onFile = async (file: File) => {
    const check = checkProjectUpload({ name: file.name, size: file.size, type: file.type });
    if (!check.ok) {
      toast.error("We can't accept that file", {
        description: `${check.message} Max ${formatBytes(MAX_PROJECT_FILE_BYTES)}.`,
      });
      return;
    }
    if (value?.uploadId) superseded.add(value.uploadId);
    const isImage = file.type.startsWith("image/");
    let dataUrl: string | undefined;
    if (isImage && file.size <= MAX_PREVIEW_BYTES) {
      try { dataUrl = await toDataUrl(file); } catch {}
    }
    await upload(file, {
      name: file.name,
      size: file.size,
      type: file.type,
      dataUrl,
      uploadId: crypto.randomUUID(),
    });
  };

  const state = value ? attachmentUploadState(value) : null;
  const retryFile = value?.uploadId ? pickedFiles.get(value.uploadId) : undefined;

  const retry = () => {
    if (value && retryFile) void upload(retryFile, value);
    else inputRef.current?.click();
  };

  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-widest">{label}</span>
        {value && (
          <button
            type="button"
            onClick={() => {
              if (value.uploadId) { superseded.add(value.uploadId); pickedFiles.delete(value.uploadId); }
              onChange(undefined);
              if (inputRef.current) inputRef.current.value = "";
            }}
            className="text-xs text-muted-foreground hover:text-destructive"
          >
            Remove
          </button>
        )}
      </div>

      {value ? (
        <div className="flex items-center gap-3 rounded-md border-2 border-ink bg-cream p-2">
          <div className="h-14 w-14 shrink-0 overflow-hidden rounded border-2 border-ink bg-white">
            {value.dataUrl ? (
              <img src={value.dataUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-ink/60">
                <FileImage className="h-6 w-6" />
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1 text-sm">
            <div className="truncate font-semibold">{value.name}</div>
            <div className="text-xs text-muted-foreground">{formatBytes(value.size)}</div>
            <div className="mt-0.5 text-xs font-semibold" role="status" aria-live="polite">
              {state === "uploading" && (
                <span className="inline-flex items-center gap-1 text-ink/70">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Uploading…
                </span>
              )}
              {state === "done" && (
                <span className="inline-flex items-center gap-1 text-ink">
                  <CheckCircle2 className="h-3.5 w-3.5 text-magenta" /> Uploaded
                </span>
              )}
              {state === "failed" && (
                <span className="inline-flex items-center gap-1 text-destructive">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {retryFile ? "Upload failed" : "Not uploaded — please choose the file again"}
                </span>
              )}
            </div>
          </div>
          {state === "failed" ? (
            <button
              type="button"
              onClick={retry}
              className="rounded-md border-2 border-ink bg-yellow px-3 py-1 text-xs font-bold hover:bg-magenta hover:text-cream"
            >
              {retryFile ? "Retry" : "Choose file"}
            </button>
          ) : (
            <button
              type="button"
              disabled={state === "uploading"}
              onClick={() => inputRef.current?.click()}
              className="rounded-md border-2 border-ink px-3 py-1 text-xs font-bold hover:bg-yellow disabled:opacity-50"
            >
              Replace
            </button>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex w-full items-center justify-center gap-2 rounded-md border-2 border-dashed border-ink/60 bg-cream/50 px-3 py-4 text-sm font-semibold text-ink/70 hover:border-magenta hover:text-magenta"
        >
          <Paperclip className="h-4 w-4" /> Upload {label.toLowerCase()}
        </button>
      )}

      {helper && <p className="mt-1 text-xs text-muted-foreground">{helper}</p>}

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        aria-label={`${label} file`}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void onFile(f);
        }}
      />
    </div>
  );
}
