// Pieces shared by the manual payment screens (checkout, certificates).
import Icon from "../Icon";
import { supabase } from "../../lib/supabase";

export const MAX_PROOF = 5 * 1024 * 1024;
export const PROOF_TYPES = ["image/png", "image/jpeg", "image/webp", "application/pdf"];

export function Stepper({ steps, step }) {
  return (
    <ol className="st-pay-steps" aria-label="Payment steps">
      {steps.map((s, i) => (
        <li key={s} className={i < step ? "st-pay-step-done" : i === step ? "st-pay-step-on" : ""} aria-current={i === step ? "step" : undefined}>
          <span className="st-pay-step-num">{i < step ? <Icon name="check" size={12} /> : i + 1}</span>
          {s}
        </li>
      ))}
    </ol>
  );
}

export function CopyValue({ label, value, onCopied }) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      onCopied?.(label);
    } catch {
      /* clipboard blocked; the value is still selectable */
    }
  }
  return (
    <div className="st-pay-copy">
      <span className="st-pay-copy-label">{label}</span>
      <span className="st-pay-copy-value">{value}</span>
      <button type="button" className="adm-btn adm-btn-ghost adm-btn-icon" onClick={copy} aria-label={`Copy ${label.toLowerCase()}`} title="Copy">
        <Icon name="copy" size={15} />
      </button>
    </div>
  );
}

/** Checks a picked proof file; returns an error message or "". */
export function proofProblem(file) {
  if (!file) return "";
  if (!PROOF_TYPES.includes(file.type)) return "The proof must be a PNG, JPG, WebP image or a PDF.";
  if (file.size > MAX_PROOF) return "The proof must be 5 MB or smaller.";
  return "";
}

/** Uploads a proof to the private bucket; returns { path } or { error }. */
export async function uploadProof(userId, file) {
  if (!file) return { path: null };
  const ext = file.type === "application/pdf" ? "pdf" : file.type.split("/")[1].replace("jpeg", "jpg");
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("payment-proofs").upload(path, file, { contentType: file.type });
  return error ? { error } : { path };
}
