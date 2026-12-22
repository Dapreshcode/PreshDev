"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { startWhatsAppPayment, submitPayment } from "./actions";
import { uploadPaymentProofs } from "@/lib/upload-project-files";
import { whatsappLink } from "@/lib/admin/format";

const ALLOWED = ["image/png", "image/jpeg", "image/webp", "application/pdf"];
const MAX_SIZE = 10 * 1024 * 1024;

type Account = {
  id: string;
  label: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  instructions: string | null;
  extraDetails: string | null;
};

type Method = "WHATSAPP" | "BANK" | "OTHER";

const inputClass =
  "w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-text-primary outline-none focus:border-accent focus:ring-1 focus:ring-accent";

function parseExtra(text: string | null) {
  return (text ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const i = line.indexOf(":");
      return i > 0
        ? { label: line.slice(0, i).trim(), value: line.slice(i + 1).trim() }
        : { label: "Detail", value: line };
    })
    .filter((row) => row.value);
}

function CopyValue({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs text-text-muted">{label}</p>
        <p className="break-all text-sm font-medium text-text-primary">{value}</p>
      </div>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          } catch {
            /* ignore */
          }
        }}
        className="shrink-0 rounded-lg border border-border px-3 py-1.5 text-xs text-text-primary hover:border-accent hover:text-accent"
      >
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

export default function PaymentForm({
  token,
  installmentId,
  label,
  planLabel,
  amountText,
  reference,
  accounts,
  whatsappPhone,
  email,
  companyName,
  projectName,
  quotationNumber,
  clientName,
}: {
  token: string;
  installmentId: string;
  label: string;
  planLabel: string;
  amountText: string;
  reference: string;
  accounts: Account[];
  whatsappPhone: string | null;
  email: string | null;
  companyName: string;
  projectName: string;
  quotationNumber: string;
  clientName: string;
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const hasWhatsApp = Boolean(whatsappPhone);

  const [method, setMethod] = useState<Method>(hasWhatsApp ? "WHATSAPP" : "BANK");
  const [accountId, setAccountId] = useState<string | null>(accounts[0]?.id ?? null);
  const [payerName, setPayerName] = useState("");
  const [note, setNote] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const account = accounts.find((a) => a.id === accountId) ?? null;
  const planPart = label === planLabel ? planLabel : `${planLabel}, ${label}`;

  const waMessage = [
    `Hello ${companyName}, I'd like to pay for my project.`,
    `Name: ${clientName}`,
    `Project: ${projectName}`,
    `Quotation: ${quotationNumber}`,
    `Payment: ${planPart}`,
    `Amount: ${amountText}`,
    `Reference: ${reference}`,
    account ? `Account: ${account.bankName} (${account.label})` : null,
    "I'll send my receipt here after paying.",
  ]
    .filter(Boolean)
    .join("\n");
  const waHref = whatsappLink(whatsappPhone, waMessage);

  const recordWhatsApp = () => {
    // The link opens WhatsApp immediately; this just records that the payment has been started
    startTransition(async () => {
      await startWhatsAppPayment(token, installmentId, accountId);
      router.refresh();
    });
  };

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    setError(null);
    const accepted: File[] = [];
    for (const f of Array.from(list)) {
      if (!ALLOWED.includes(f.type)) {
        setError(`"${f.name}" isn't supported. Use an image or PDF.`);
        continue;
      }
      if (f.size > MAX_SIZE) {
        setError(`"${f.name}" is larger than 10 MB.`);
        continue;
      }
      accepted.push(f);
    }
    if (files.length + accepted.length > 5) {
      setError("You can attach up to 5 files.");
      return;
    }
    setFiles((prev) => [...prev, ...accepted]);
  };

  const submitProof = () => {
    setError(null);
    startTransition(async () => {
      try {
        const proofs = await uploadPaymentProofs(files);
        const result = await submitPayment(token, { installmentId, accountId, payerName, note, files: proofs });
        if (!result.ok) {
          setError(result.error);
          return;
        }
        router.refresh();
      } catch {
        setError("Something went wrong while sending. Please try again.");
      }
    });
  };

  const accountSection =
    accounts.length === 0 ? (
      <p className="text-sm text-text-muted">
        Our account details will be shared with you on request. Please contact us using the options below.
      </p>
    ) : (
      <div className="space-y-3">
        {accounts.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {accounts.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setAccountId(a.id)}
                className={`rounded-xl border px-4 py-2 text-sm ${accountId === a.id ? "border-accent bg-accent/10 text-accent" : "border-border text-text-muted"}`}
              >
                {a.label}
              </button>
            ))}
          </div>
        )}
        {account && (
          <div className="space-y-3 rounded-xl border border-border p-4">
            <CopyValue label="Bank" value={account.bankName} />
            <CopyValue label="Account name" value={account.accountName} />
            <CopyValue label="Account number" value={account.accountNumber} />
            {parseExtra(account.extraDetails).map((row) => (
              <CopyValue key={row.label + row.value} label={row.label} value={row.value} />
            ))}
            {account.instructions && <p className="text-xs text-text-muted">{account.instructions}</p>}
          </div>
        )}
        <div className="rounded-xl border border-accent/30 bg-accent/10 p-4">
          <CopyValue label="Use this as your transfer reference / narration" value={reference} />
        </div>
      </div>
    );

  const methods: { id: Method; text: string }[] = [
    ...(hasWhatsApp ? [{ id: "WHATSAPP" as Method, text: "WhatsApp" }] : []),
    { id: "BANK", text: "Bank transfer" },
    { id: "OTHER", text: "Another way" },
  ];

  return (
    <section className="space-y-5 rounded-2xl border border-border bg-surface p-6">
      <div>
        <h2 className="text-lg font-semibold text-text-primary">{label}</h2>
        <p className="mt-1 text-2xl font-semibold text-text-primary">{amountText}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {methods.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => {
              setMethod(m.id);
              setError(null);
            }}
            className={`rounded-xl border px-4 py-2 text-sm ${method === m.id ? "border-accent bg-accent/10 text-accent" : "border-border text-text-muted"}`}
          >
            {m.text}
          </button>
        ))}
      </div>

      {method === "WHATSAPP" && (
        <div className="space-y-4">
          <p className="text-sm text-text-muted">
            We'll open a WhatsApp chat with us that already contains your project, plan and amount. Pay using the details
            below, then send your receipt in the chat and we'll confirm it.
          </p>
          {accountSection}
          {waHref && (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={recordWhatsApp}
              className="inline-block rounded-xl bg-accent px-6 py-3 font-semibold text-background transition hover:opacity-90"
            >
              Continue on WhatsApp
            </a>
          )}
        </div>
      )}

      {method === "BANK" && (
        <div className="space-y-5">
          {accountSection}

          {accounts.length > 0 && (
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-text-primary">After you've paid</h3>

              <div>
                <label className="mb-2 block text-sm text-text-secondary">Name on the payment</label>
                <input value={payerName} onChange={(e) => setPayerName(e.target.value)} className={inputClass} />
              </div>

              <div>
                <label className="mb-2 block text-sm text-text-secondary">Note (optional)</label>
                <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} className={inputClass} />
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="rounded-xl border border-dashed border-border px-4 py-3 text-sm text-text-muted hover:border-accent"
                >
                  Attach proof of payment (screenshot or PDF)
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  multiple
                  accept="image/png,image/jpeg,image/webp,application/pdf"
                  className="hidden"
                  onChange={(e) => {
                    addFiles(e.target.files);
                    e.target.value = "";
                  }}
                />
                {files.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {files.map((f, i) => (
                      <li key={`${f.name}-${i}`} className="flex items-center justify-between text-xs text-text-muted">
                        <span className="truncate">{f.name}</span>
                        <button type="button" onClick={() => setFiles((prev) => prev.filter((_, j) => j !== i))} className="ml-3 hover:text-red-400">
                          Remove
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {error && <p className="text-sm text-red-400">{error}</p>}

              <button
                type="button"
                disabled={pending}
                onClick={submitProof}
                className="rounded-xl bg-accent px-6 py-3 font-semibold text-background transition hover:opacity-90 disabled:opacity-50"
              >
                {pending ? "Sending..." : "Submit payment"}
              </button>
            </div>
          )}
        </div>
      )}

      {method === "OTHER" && (
        <div className="space-y-3 text-sm text-text-muted">
          <p>Prefer another method, or paying from abroad? Contact us and we'll arrange it with you.</p>
          <div className="flex flex-wrap gap-3">
            {waHref && (
              <a href={waHref} target="_blank" rel="noopener noreferrer" className="rounded-xl bg-accent px-5 py-3 font-semibold text-background">
                Message us on WhatsApp
              </a>
            )}
            {email && (
              <a href={`mailto:${email}`} className="rounded-xl border border-border px-5 py-3 text-text-primary hover:border-accent">
                Email us
              </a>
            )}
          </div>
        </div>
      )}
    </section>
  );
}