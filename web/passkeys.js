/* Passkeys, as pages get to use them: `navigator.credentials`. All that matters happens elsewhere, in
   host/passkeys.blood; here a page's wish is only written down, and the answer wrapped up. */
/** Whether nobody on the way can have changed the page. */
const isSafePage = () => { const u = $.url(document.URL); return !!u && (/^https:/.test(u[0]) || /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(u[0])); };
const to64 = (b) => { let s = ""; for (const x of new Uint8Array(b)) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const from64 = (t) => { t = str(t); if (!/^[\w-]*$/.test(t)) oops("EncodingError", "That isn't Base64 the way addresses have it."); const s = atob(t.replace(/-/g, "+").replace(/_/g, "/")), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b.buffer; };
const bufferOf = (v, name) => { if (!ArrayBuffer.isView(v) && !(v instanceof ArrayBuffer)) throw new TypeError(`'${name}' has to be a buffer.`); const b = bytesOf(v); return b.slice().buffer; };
const utf64 = (t) => to64(new TextEncoder().encode(t));
class Credential { constructor() { throw new TypeError("Illegal constructor"); } get id() { return of(this).id; } get type() { return of(this).type; } static isConditionalMediationAvailable() { return Promise.resolve(false); } }
class AuthenticatorResponse { constructor() { throw new TypeError("Illegal constructor"); } get clientDataJSON() { return of(this).client; } }
class AuthenticatorAttestationResponse extends AuthenticatorResponse {
  get attestationObject() { return of(this).whole; } getTransports() { return ["internal"]; } getAuthenticatorData() { return of(this).auth; } getPublicKey() { return of(this).open; } getPublicKeyAlgorithm() { return -7; }
}
class AuthenticatorAssertionResponse extends AuthenticatorResponse { get authenticatorData() { return of(this).auth; } get signature() { return of(this).sig; } get userHandle() { return of(this).user; } }
class PublicKeyCredential extends Credential {
  get rawId() { return of(this).raw; } get response() { return of(this).response; } get authenticatorAttachment() { return "platform"; } getClientExtensionResults() { return { ...of(this).more }; }
  toJSON() {
    const r = this.response, made = r instanceof AuthenticatorAttestationResponse, response = { clientDataJSON: to64(r.clientDataJSON), authenticatorData: to64(made ? r.getAuthenticatorData() : r.authenticatorData) };
    if (made) Object.assign(response, { transports: r.getTransports(), publicKey: to64(r.getPublicKey()), publicKeyAlgorithm: -7, attestationObject: to64(r.attestationObject) });
    else { response.signature = to64(r.signature); if (r.userHandle) response.userHandle = to64(r.userHandle); }
    return { id: this.id, rawId: this.id, response, authenticatorAttachment: "platform", clientExtensionResults: this.getClientExtensionResults(), type: this.type };
  }
  static isUserVerifyingPlatformAuthenticatorAvailable() { return Promise.resolve($.far()); }
  static isConditionalMediationAvailable() { return Promise.resolve(false); }
  static getClientCapabilities() { const have = $.far(); return Promise.resolve({ conditionalCreate: false, conditionalGet: false, hybridTransport: false, passkeyPlatformAuthenticator: have, relatedOrigins: false, signalAllAcceptedCredentials: false, signalCurrentUserDetails: false, signalUnknownCredential: false, userVerifyingPlatformAuthenticator: have }); }
  static parseCreationOptionsFromJSON(o) { return { ...o, challenge: from64(o.challenge), user: { ...o.user, id: from64(o.user.id) }, excludeCredentials: (o.excludeCredentials ?? []).map((c) => ({ ...c, id: from64(c.id) })) }; }
  static parseRequestOptionsFromJSON(o) { return { ...o, challenge: from64(o.challenge), allowCredentials: (o.allowCredentials ?? []).map((c) => ({ ...c, id: from64(c.id) })) }; }
}
const madeOf = (c, fields) => Object.assign(of(c), fields) && c;
const FAULTS = { 400: ["SecurityError", "This page can't ask for passkeys of that domain."], 403: ["NotAllowedError", "The user didn't allow it, or took too long."], 409: ["InvalidStateError", "There is a passkey for this account already."], 429: ["OperationError", "Another request is still waiting for its answer."] };
/** Hands a wish on and waits for what comes of it. */
const wishFor = (how, fields, o) => new Promise((yes, no) => {
  const signal = o.signal, stop = () => { drop(); no(signal.reason); };
  let done = false, id = 0, a = null; const list = [], drop = () => { if (done) return; done = true; clearTimeout(timer); signal?.removeEventListener("abort", stop); if (asks.delete(id)) askParts("DROP", "passkey:", [], null, { head() { }, piece() { }, over() { } }, false); };
  const fail = (code) => { drop(); no(new DOMException(...(FAULTS[code] ?? FAULTS[403]).toReversed())); };
  const wait = Math.min(Math.max(Number(o.publicKey.timeout ?? 300000) || 300000, 30000), 600000), timer = setTimeout(() => fail(403), wait);
  signal?.addEventListener("abort", stop);
  if (!$.far()) { fail(403); return; }
  id = askParts(how, "passkey:", [], new TextEncoder().encode(fields.join("\n")).buffer, {
    head(h) { a = h; }, piece(b) { list.push(new Uint8Array(b)); },
    over(why) {
      if (done) return;
      if (why || a?.status !== 200) { fail(a?.status ?? 403); return; }
      drop(); yes(new TextDecoder().decode(list.length ? joinBytes(list) : new Uint8Array(0)).split("\n").map(from64));
    },
  }, false);
});
const wishes = (list, name) => [...(list ?? [])].filter((c) => str(c.type) === "public-key").map((c) => to64(bufferOf(c.id, name))).join(",");
const mayAsk = (o) => {
  o.signal?.throwIfAborted();
  if (!isSafePage()) oops("SecurityError", "Passkeys work only over safe connections.");
  if (window !== window.top) oops("NotAllowedError", "Only the page itself may ask for passkeys, not one inside of it.");
};
class CredentialsContainer {
  constructor() { throw new TypeError("Illegal constructor"); }
  async create(o = {}) {
    if (!o?.publicKey) oops("NotSupportedError", "Only passkeys can be made here.");
    const p = o.publicKey, challenge = bufferOf(p.challenge, "challenge"), user = bufferOf(p.user?.id, "user.id"), name = str(p.user.name), kinds = [...p.pubKeyCredParams], pick = p.authenticatorSelection ?? {};
    if (p.rp?.name === undefined || p.user.displayName === undefined) throw new TypeError("The names of the site and the user are missing.");
    if (user.byteLength < 1 || user.byteLength > 64) throw new TypeError("The user's id has to have 1 to 64 bytes.");
    mayAsk(o);
    if (kinds.length && !kinds.some((k) => str(k.type) === "public-key" && Number(k.alg) === -7)) oops("NotSupportedError", "None of these kinds of keys can be made here.");
    const ids = wishes(p.excludeCredentials, "id"), sure = pick.userVerification ?? "preferred";
    if (pick.authenticatorAttachment === "cross-platform") oops("NotAllowedError", "Keys on other devices can't be used yet.");
    const [id, client, whole, auth, open] = await wishFor("MAKE", [p.rp.id === undefined ? "" : str(p.rp.id), to64(challenge), sure === "discouraged" ? "0" : "1", ids, to64(user), utf64(name || str(p.user.displayName))], o);
    const more = p.extensions?.credProps ? { credProps: { rk: true } } : {};
    return madeOf(Object.create(PublicKeyCredential.prototype), { id: to64(id), type: "public-key", raw: id, more, response: madeOf(Object.create(AuthenticatorAttestationResponse.prototype), { client, whole, auth, open }) });
  }
  async get(o = {}) {
    if (!o?.publicKey) { o?.signal?.throwIfAborted(); return null; }
    const p = o.publicKey, challenge = bufferOf(p.challenge, "challenge"), ids = wishes(p.allowCredentials, "id");
    mayAsk(o);
    if (o.mediation === "conditional") oops("NotSupportedError", "Passkeys are asked for in a window of their own here.");
    if (o.mediation === "silent") return null;
    const [id, client, auth, sig, user] = await wishFor("SIGN", [p.rpId === undefined ? "" : str(p.rpId), to64(challenge), p.userVerification === "discouraged" ? "0" : "1", ids], o);
    return madeOf(Object.create(PublicKeyCredential.prototype), { id: to64(id), type: "public-key", raw: id, more: {}, response: madeOf(Object.create(AuthenticatorAssertionResponse.prototype), { client, auth, sig, user: user.byteLength ? user : null }) });
  }
  async store(c) { oops("NotSupportedError", "Passwords are kept by Float itself."); }
  async preventSilentAccess() { }
}
const credentials = Object.create(CredentialsContainer.prototype);
