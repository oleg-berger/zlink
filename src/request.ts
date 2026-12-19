export type Draft = { address: string; amount: string; memo: string };
export const blank: Draft = { address: "", amount: "", memo: "" };
export const sizeOf = (s: string) => new TextEncoder().encode(s).length;

// Original Bech32 checksum for a 43-byte Sapling receiver. Does not establish ownership.
export function validAddress(s: string) {
  const prefix = "zs";
  if (!s.startsWith(prefix + "1") || s.length !== prefix.length + 1 + 69 + 6)
    return false;
  const digits = [...s.slice(prefix.length + 1)].map((c) =>
    "qpzry9x8gf2tvdw0s3jn54khce6mua7l".indexOf(c),
  );
  if (digits.includes(-1) || (digits[68] & 1) !== 0) return false;
  const hrp = [...prefix].map((c) => c.charCodeAt(0));
  const generators = [
    0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3,
  ];
  let check = 1;
  for (const v of [
    ...hrp.map((x) => x >> 5),
    0,
    ...hrp.map((x) => x & 31),
    ...digits,
  ]) {
    const hi = check >>> 25;
    check = ((check & 0x1ffffff) << 5) ^ v;
    for (let i = 0; i < 5; i++) if ((hi >>> i) & 1) check ^= generators[i];
  }
  return check === 1;
}
export function zats(value: string) {
  if (!/^\d{1,16}(?:\.\d{1,8})?$/.test(value)) return null;
  const [whole, decimal = ""] = value.split(".");
  const n = BigInt(whole) * 100000000n + BigInt(decimal.padEnd(8, "0"));
  return n > 0n && n <= 2100000000000000n ? n : null;
}
function encode(text: string) {
  return btoa(String.fromCharCode(...new TextEncoder().encode(text)))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}
export function errors(d: Draft) {
  return {
    address: validAddress(d.address)
      ? ""
      : "Use a Sapling address starting with zs1. Check the length and checksum.",
    amount: zats(d.amount)
      ? ""
      : "Enter 0.00000001 to 21000000 ZEC with up to 8 decimal places.",
    memo:
      sizeOf(d.memo) > 512
        ? "Shorten the memo to 512 UTF-8 bytes or less."
        : /[\u0000\r]/.test(d.memo)
          ? "Use plain text with standard line breaks."
          : "",
  };
}
export function build(d: Draft) {
  if (Object.values(errors(d)).some(Boolean)) return "";
  return (
    "zcash:" +
    d.address +
    "?amount=" +
    d.amount +
    (d.memo ? "&memo=" + encode(d.memo) : "")
  );
}
export function inspect(uri: string): { data: Draft | null; error: string } {
  const fail = (error: string) => ({ data: null, error });
  if (uri.length > 1200)
    return fail("This link is too long for a single payment request.");
  const match = /^zcash:([^?&\s#]*)\?([^?#\s]+)$/.exec(uri);
  if (!match) return fail("Paste a zcash: link with an amount in ZEC.");
  const fields = new Map<string, string>();
  if (match[1]) fields.set("address", match[1]);
  for (const param of match[2].split("&")) {
    const pos = param.indexOf("="),
      key = param.slice(0, pos);
    if (pos < 1 || !["address", "amount", "memo"].includes(key))
      return fail(
        "Only address, amount and memo are supported for one recipient.",
      );
    if (fields.has(key)) return fail("Remove the duplicate " + key + " field.");
    fields.set(key, param.slice(pos + 1));
  }
  const raw = fields.get("memo") || "";
  let memo = "";
  try {
    if (!/^[A-Za-z0-9_-]*$/.test(raw))
      return fail("Use unpadded Base64url for the memo.");
    const bytes = Uint8Array.from(
      atob(raw.replaceAll("-", "+").replaceAll("_", "/")),
      (c) => c.charCodeAt(0),
    );
    memo = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
      bytes,
    );
    if (encode(memo) !== raw) return fail("Check the memo encoding.");
  } catch {
    return fail("Use a UTF-8 text memo encoded as Base64url.");
  }
  const data = {
    address: fields.get("address") || "",
    amount: fields.get("amount") || "",
    memo,
  };
  const error = Object.values(errors(data)).find(Boolean);
  return error ? fail(error) : { data, error: "" };
}
