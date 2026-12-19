import { useState, useRef, useEffect, useLayoutEffect } from "react";
import { createRoot } from "react-dom/client";
import { motion, MotionConfig } from "motion/react";
import {
  Link,
  ArrowUpRight,
  Clipboard,
  RotateCcw,
  Download,
  Check,
  Link2,
} from "lucide-react";
import "@fontsource-variable/inter/latin.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import QRCode from "qrcode-terminal/vendor/QRCode/index.js";
import {
  blank,
  build,
  errors,
  inspect,
  sizeOf,
  zats,
  type Draft,
} from "./request";
import "./style.css";

function Header({
  checking,
  change,
}: {
  checking: boolean;
  change: (next: boolean) => void;
}) {
  return (
    <header className="bg-white">
      <div className="wrap toolbar">
        <div className="brand flex items-center gap-2.5">
          <span>
            <Link size={22} strokeWidth={3} />
          </span>
          Zlink
        </div>
        <nav className="flex gap-1" aria-label="Payment tools">
          {["Create", "Inspect"].map((name, i) => (
            <button
              key={name}
              aria-pressed={checking === !!i}
              onClick={() => change(!!i)}
            >
              {i === 0 && <Link2 size={18} />}
              {name}
            </button>
          ))}
        </nav>
        <a href="https://zips.z.cash/zip-0321" target="_blank" rel="noreferrer">
          <ArrowUpRight size={17} />
          ZIP 321
        </a>
      </div>
    </header>
  );
}

function Code({
  uri,
  canvas,
}: {
  uri: string;
  canvas: { current: HTMLCanvasElement | null };
}) {
  useLayoutEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const qr = new QRCode(-1, 0);
    qr.addData(uri);
    qr.make();
    const unit = 10;
    el.width = el.height = (qr.modules.length + 8) * unit;
    const ctx = el.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, el.width, el.height);
    ctx.fillStyle = "#191a17";
    qr.modules.forEach((row, y) =>
      row.forEach((bit, x) => {
        if (bit) ctx.fillRect((x + 4) * unit, (y + 4) * unit, unit, unit);
      }),
    );
  }, [uri, canvas]);
  return (
    <canvas
      ref={canvas}
      role="img"
      aria-label="QR code for this Zcash request"
    />
  );
}
const compact = (s: string) => s.slice(0, 13) + "…" + s.slice(-6);
function Ticket({ uri, data }: { uri: string; data: Draft | null }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const link = useRef<HTMLTextAreaElement>(null);
  const [feedback, setFeedback] = useState("");
  useEffect(() => {
    setFeedback("");
  }, [uri]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(uri);
      setFeedback("Link copied");
    } catch {
      link.current?.focus();
      link.current?.select();
      setFeedback("Link selected. Copy manually.");
    }
  }
  function save() {
    if (!canvas.current) return;
    const a = document.createElement("a");
    a.href = canvas.current.toDataURL("image/png");
    a.download = "zlink.png";
    a.click();
  }
  return (
    <motion.aside
      aria-label="Payment ticket"
      className="ticket"
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
    >
      <div className="ticketHead flex items-center justify-between">
        <span>ZCASH</span>
        <span>{uri ? "✓ ZIP 321" : "DRAFT"}</span>
      </div>
      {uri && data ? (
        <>
          <Code uri={uri} canvas={canvas} />
          <div className="value">
            <strong>{data.amount} ZEC</strong>
            <span>{compact(data.address)}</span>
          </div>
        </>
      ) : (
        <div className="empty">
          <Link size={40} />
          <strong>QR preview</strong>
          <p>Enter a Sapling address and an amount to generate a QR code.</p>
        </div>
      )}
      <div className="tear" aria-hidden="true">
        <span />
      </div>
      <div className="exports">
        <div className="flex items-center justify-between">
          <label htmlFor="result">Payment URI</label>
          <span role="status">{feedback}</span>
        </div>
        <textarea
          id="result"
          ref={link}
          value={uri}
          placeholder="Waiting for a valid request"
          readOnly
          rows={3}
          spellCheck={false}
          onFocus={(e) => e.currentTarget.select()}
        />
        <div className="actions">
          <button disabled={!uri} onClick={copy}>
            {feedback === "Link copied" ? (
              <>
                <Check size={17} />
                Copied
              </>
            ) : (
              "Copy link"
            )}
          </button>
          <button disabled={!uri} onClick={save}>
            <Download size={17} />
            Save QR
          </button>
        </div>
      </div>
    </motion.aside>
  );
}

function App() {
  const [draft, setDraft] = useState<Draft>(blank);
  const [checking, setChecking] = useState(false);
  const [raw, setRaw] = useState("");
  const [notice, setNotice] = useState("");
  const [dirty, setDirty] = useState(false);
  const first = useRef<HTMLTextAreaElement>(null);
  const parsed = checking ? inspect(raw) : null;
  const data = checking ? (parsed?.data ?? null) : draft;
  const uri = checking ? (data ? raw : "") : build(draft);
  const problems = errors(draft);
  const count = zats(draft.amount);
  function change(next: boolean) {
    if (next === checking) return;
    if (next) setRaw(build(draft));
    else setDraft(parsed?.data ?? (raw ? blank : draft));
    setChecking(next);
    setNotice("");
    setDirty(false);
  }
  function update(value: string) {
    setNotice("");
    if (checking) setRaw(value.trim());
    else setDraft((d) => ({ ...d, address: value.trim() }));
  }
  async function paste() {
    try {
      update(await navigator.clipboard.readText());
    } catch {
      first.current?.focus();
      setNotice("Clipboard unavailable. Paste into the field manually.");
    }
  }
  const empty = checking
    ? !raw
    : !draft.address && !draft.amount && !draft.memo;
  const issue = checking
    ? raw
      ? parsed?.error
      : ""
    : draft.address || dirty
      ? problems.address
      : "";
  const missing =
    !checking && draft.address && !draft.amount
      ? "Enter an amount to finish the request."
      : "";
  const amountError = dirty || draft.amount ? problems.amount : "";
  function reset() {
    setRaw("");
    setDraft(blank);
    setDirty(false);
    setNotice("");
    first.current?.focus();
  }
  return (
    <>
      <Header checking={checking} change={change} />
      <main className="wrap">
        <section className="editor" aria-labelledby="title">
          <div>
            <h1 id="title">
              {checking ? "Inspect a link" : "Payment link builder"}
            </h1>
            <p className="subtitle">
              {checking
                ? "Decode a Zcash request and check its fields."
                : "Create a Zcash payment request."}
            </p>
          </div>
          <div className="field">
            <div className="cap">
              <label htmlFor="first">
                {checking ? "Payment URI" : "Recipient address"}
              </label>
              <button onClick={paste}>
                <Clipboard size={16} />
                Paste
              </button>
            </div>
            <textarea
              id="first"
              className={checking ? "inspect" : "address"}
              ref={first}
              spellCheck={false}
              autoCapitalize="none"
              aria-describedby="hint"
              aria-invalid={!!issue}
              placeholder={checking ? "zcash:zs1…?amount=0.25" : "zs1…"}
              value={checking ? raw : draft.address}
              onChange={(e) => update(e.currentTarget.value)}
            />
            <div
              id="hint"
              aria-live="polite"
              className={issue ? "error" : "hint"}
            >
              {issue ||
                (!checking && draft.address
                  ? "✓  Sapling address checksum passed"
                  : empty
                    ? "Use a Sapling address starting with zs1."
                    : "")}
              {notice && <p className="error">{notice}</p>}
            </div>
          </div>
          {checking ? (
            <dl>
              {data &&
                Object.entries({
                  Address: data.address,
                  Amount: data.amount + " ZEC",
                  Memo: data.memo || "None",
                  Encoding: data.memo ? "Base64url" : "—",
                }).map(([name, value]) => (
                  <div key={name}>
                    <dt>{name}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
            </dl>
          ) : (
            <>
              <div className="field">
                <div className="cap">
                  <label htmlFor="amount">Amount</label>
                  <span>
                    {count
                      ? count.toLocaleString("en-US") + " zats"
                      : "Up to 8 decimals"}
                  </span>
                </div>
                <div className="money">
                  <input
                    id="amount"
                    inputMode="decimal"
                    placeholder="0.00"
                    aria-invalid={!!amountError}
                    aria-describedby="amountHint"
                    value={draft.amount}
                    onChange={(e) =>
                      setDraft({ ...draft, amount: e.currentTarget.value })
                    }
                    onBlur={() => setDirty(!!draft.amount || !!draft.address)}
                  />
                  <b>ZEC</b>
                </div>
                <div
                  id="amountHint"
                  className={amountError ? "error" : "hint"}
                  aria-live="polite"
                >
                  {amountError || missing}
                </div>
              </div>
              <div className="field">
                <div className="cap">
                  <label htmlFor="memo">Memo (optional)</label>
                  <span>{sizeOf(draft.memo)} / 512 bytes</span>
                </div>
                <textarea
                  id="memo"
                  placeholder="Add a note"
                  aria-invalid={!!problems.memo}
                  aria-describedby="memoHint privacy"
                  value={draft.memo}
                  onChange={(e) =>
                    setDraft({ ...draft, memo: e.currentTarget.value })
                  }
                />
                <div role="status" className="error" id="memoHint">
                  {problems.memo}
                </div>
              </div>
            </>
          )}
          <div className="privacy flex items-center justify-between gap-2">
            <p id="privacy">Anyone with the link can read the memo.</p>
            <button onClick={reset} disabled={empty}>
              <RotateCcw size={16} />
              Clear
            </button>
          </div>
        </section>
        <Ticket uri={uri} data={data} />
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <MotionConfig reducedMotion="user">
    <App />
  </MotionConfig>,
);
