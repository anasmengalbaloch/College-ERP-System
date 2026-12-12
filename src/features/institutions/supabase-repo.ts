import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabaseEnvConfig } from "@/lib/supabase/config";
import type { InstitutionStatus } from "@/types/erp";
import type { UpdateInstitutionSettingsInput } from "./schemas";

const LOGO_BUCKET = "institution-logos";

export interface LiveSyncResult {
  mode: "supabase" | "local_demo";
  ok: boolean;
  error?: string;
}

/**
 * Uploads a college logo to Supabase Storage (`institution-logos` bucket) when configured,
 * or returns a browser-safe Data URL in local demo mode.
 */
export async function uploadCollegeLogo(
  institutionId: string,
  file: File,
): Promise<{ ok: boolean; url?: string; error?: string }> {
  const maxBytes = 2 * 1024 * 1024;
  if (file.size > maxBytes) {
    return { ok: false, error: "Logo file must be 2 MB or smaller." };
  }
  if (!file.type.startsWith("image/")) {
    return { ok: false, error: "Please select a valid PNG, JPG, or SVG image." };
  }

  const { isConfigured } = getSupabaseEnvConfig();
  if (!isConfigured) {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Unable to read image file."));
      reader.readAsDataURL(file);
    });
    return { ok: true, url: dataUrl };
  }

  const ext = file.name.split(".").pop()?.toLowerCase() ?? "png";
  const path = `${institutionId}/logo-${Date.now()}.${ext}`;
  const supabase = createSupabaseBrowserClient();

  const { error: uploadError } = await supabase.storage
    .from(LOGO_BUCKET)
    .upload(path, file, { upsert: true, contentType: file.type });

  if (uploadError) {
    return { ok: false, error: uploadError.message };
  }

  const { data } = supabase.storage.from(LOGO_BUCKET).getPublicUrl(path);
  return { ok: true, url: data.publicUrl };
}

export async function syncInstitutionStatusToSupabase(
  institutionId: string,
  status: InstitutionStatus,
): Promise<LiveSyncResult> {
  if (!getSupabaseEnvConfig().isConfigured) {
    return { mode: "local_demo", ok: true };
  }
  const numericId = Number(institutionId);
  if (!Number.isFinite(numericId)) {
    return { mode: "local_demo", ok: true };
  }

  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase
    .from("institutions")
    .update({ status })
    .eq("id", numericId);

  if (error) {
    return { mode: "supabase", ok: false, error: error.message };
  }
  return { mode: "supabase", ok: true };
}

export async function syncInstitutionSettingsToSupabase(
  institutionId: string,
  input: UpdateInstitutionSettingsInput,
): Promise<LiveSyncResult> {
  if (!getSupabaseEnvConfig().isConfigured) {
    return { mode: "local_demo", ok: true };
  }
  const numericId = Number(institutionId);
  if (!Number.isFinite(numericId)) {
    return { mode: "local_demo", ok: true };
  }

  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase.from("institution_settings").upsert(
    {
      institution_id: numericId,
      active_session_label: input.activeSession,
      grading_scale_name: input.scaleName,
      passing_percentage: input.passingPercentage,
      min_attendance_percentage: input.minAttendancePercentage,
      include_transfer_credits_in_cgpa: input.includeTransferCreditsInCgpa,
      policy_confirmed_by_college: true,
    },
    { onConflict: "institution_id" },
  );

  if (error) {
    return { mode: "supabase", ok: false, error: error.message };
  }
  return { mode: "supabase", ok: true };
}
