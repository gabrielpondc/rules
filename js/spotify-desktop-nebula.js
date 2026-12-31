// 2026.12.31 电脑端 nebula/v1/configuration/attributes 属性改写
// 新版桌面客户端(Spotify/131403042)不再请求 customize，启动时从这里取 account attributes，
// 结构与手机端 nebula 相同（AccountAttributesResponse: repeated 1 { 1=name, 2=AccountAttribute }）。
// AccountAttribute（oneof: 2=boolValue, 3=longValue, 4=stringValue）。
// 免费档: catalogue=free / type=free / name="Spotify Free" / player-license=mft /
//         on-demand=false / smart-shuffle=FORCED / streaming-rules="shuffle-mode"
// 会员档对照(desktop primum.trace): unrestricted=true / shuffle=false / smart-shuffle=AVAILABLE
// xpui 的 product state 还看 ad/catalogue/type/name/unrestricted/streaming 这些字段(SpotX 的
// product_state 补丁同款)，所以除服务端下发的外，缺的补上 product=premium / streaming=true。
// 按 wire format 直接改写，不引 protobuf 描述；未知字段原样保留。
(function () {
    const SET_BOOL = {
        "ads": false,
        "allow-advertising-id-transmission": false,
        "restrict-advertising-id-transmission": true,
        "can_use_superbird": true,
        "offline": true,
        "on-demand": true,
        "social-session": true,
        "social-session-free-tier": false,
        "shuffle-eligible": true,
        "shuffle": false,
        "pick-and-shuffle": false,
        "unrestricted": true,
        "streaming": true
    };
    const SET_STRING = {
        "catalogue": "premium",
        "type": "premium",
        "name": "Spotify Premium",
        "player-license": "premium",
        "financial-product": "pr:premium,tc:0",
        "smart-shuffle": "AVAILABLE",
        "streaming-rules": "",
        "nft-disabled": "1",
        "product": "premium"
    };
    const DELETE = {};
    [
        "ad-use-adlogic", "ad-catalogues",
        "ad-session-persistence", "ad-formats-preroll-video",
        "on-demand-trial", "on-demand-trial-in-progress",
        "at-signal", "feature-set-id-masked", "strider-key",
        "payment-state", "last-premium-activation-date",
        "is-eligible-for-trial", "is-eligible-for-upsell", "upsell-state"
    ].forEach(function (name) { DELETE[name] = true; });
    DELETE["is-premium-eligible"] = true;
    for (let i = 1; i <= 100; i++) DELETE["is-premium-eligible-v" + i] = true;

    function encodeVarint(value) {
        const out = [];
        let n = Math.max(0, Math.floor(value));
        do {
            let b = n % 128;
            n = Math.floor(n / 128);
            if (n > 0) b |= 0x80;
            out.push(b);
        } while (n > 0);
        return out;
    }

    function readVarint(buf, pos) {
        let value = 0, mul = 1;
        for (let i = 0; i < 10; i++) {
            if (pos >= buf.length) throw new Error("truncated varint");
            const b = buf[pos++];
            value += (b & 0x7f) * mul;
            if (!(b & 0x80)) return [value, pos];
            mul *= 128;
        }
        throw new Error("varint too long");
    }

    function ascii(bytes) {
        let s = "";
        for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
        return s;
    }

    function toBytes(str) {
        const out = [];
        for (let i = 0; i < str.length; i++) out.push(str.charCodeAt(i) & 0xff);
        return new Uint8Array(out);
    }

    function concat(chunks) {
        let total = 0;
        for (let i = 0; i < chunks.length; i++) total += chunks[i].length;
        const out = new Uint8Array(total);
        let p = 0;
        for (let i = 0; i < chunks.length; i++) { out.set(chunks[i], p); p += chunks[i].length; }
        return out;
    }

    // Loon/Surge 的 binary-body-mode 给 Uint8Array，QuanX 的 bodyBytes 是 ArrayBuffer
    function toU8(raw) {
        if (!raw || typeof raw === "string") return null;
        if (raw instanceof Uint8Array) return raw;
        if (typeof ArrayBuffer !== "undefined") {
            if (raw instanceof ArrayBuffer) return new Uint8Array(raw);
            if (ArrayBuffer.isView(raw)) return new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength);
        }
        if (Array.isArray(raw)) return new Uint8Array(raw);
        return null;
    }

    function parseFields(buf) {
        const list = [];
        let pos = 0;
        while (pos < buf.length) {
            const start = pos;
            const head = readVarint(buf, pos);
            const tag = head[0];
            let p1 = head[1];
            const field = Math.floor(tag / 8);
            const wire = tag % 8;
            let end, payload = null;
            if (wire === 0) { end = readVarint(buf, p1)[1]; }
            else if (wire === 1) end = p1 + 8;
            else if (wire === 5) end = p1 + 4;
            else if (wire === 2) {
                const len = readVarint(buf, p1);
                const p2 = len[1];
                end = p2 + len[0];
                if (end > buf.length) throw new Error("truncated field");
                payload = buf.subarray(p2, end);
            } else throw new Error("unsupported wire type " + wire);
            if (end > buf.length) throw new Error("truncated field");
            list.push({ field: field, wire: wire, raw: buf.subarray(start, end), payload: payload });
            pos = end;
        }
        return list;
    }

    // 返回 null = 整条删除，undefined = 原样保留，否则 = 改写后的 entry 字节
    function rewriteEntry(payload, seen) {
        const fields = parseFields(payload);
        let name = null, valueIndex = -1;
        for (let i = 0; i < fields.length; i++) {
            if (fields[i].field === 1 && fields[i].wire === 2) name = ascii(fields[i].payload);
            if (fields[i].field === 2 && fields[i].wire === 2) valueIndex = i;
        }
        if (name === null) return undefined;
        seen[name] = true;
        if (DELETE[name]) return null;

        let encoded = null;
        if (Object.prototype.hasOwnProperty.call(SET_BOOL, name)) {
            encoded = new Uint8Array([0x10, SET_BOOL[name] ? 1 : 0]);
        } else if (Object.prototype.hasOwnProperty.call(SET_STRING, name)) {
            const bytes = toBytes(SET_STRING[name]);
            encoded = concat([new Uint8Array([0x22].concat(encodeVarint(bytes.length))), bytes]);
        }
        if (!encoded || valueIndex < 0) return undefined;
        // entry 的 field 2 本身是一个 length-delimited 的 AccountAttribute
        const wrapped = concat([new Uint8Array([0x12].concat(encodeVarint(encoded.length))), encoded]);

        const parts = [];
        for (let i = 0; i < fields.length; i++) {
            if (i === valueIndex) parts.push(wrapped);
            else parts.push(fields[i].raw);
        }
        return concat(parts);
    }

    function buildEntry(name, boolValue) {
        const nameBytes = toBytes(name);
        const inner = new Uint8Array([0x10, boolValue ? 1 : 0]);
        return concat([
            new Uint8Array([0x0a].concat(encodeVarint(nameBytes.length))), nameBytes,
            new Uint8Array([0x12, inner.length]), inner
        ]);
    }

    function buildStringEntry(name, value) {
        const nameBytes = toBytes(name);
        const valBytes = toBytes(value);
        const inner = concat([new Uint8Array([0x22].concat(encodeVarint(valBytes.length))), valBytes]);
        return concat([
            new Uint8Array([0x0a].concat(encodeVarint(nameBytes.length))), nameBytes,
            new Uint8Array([0x12].concat(encodeVarint(inner.length))), inner
        ]);
    }

    // 回读改写后的 body，把关键字段打出来 -> 日志里直接能看到是否已经变成会员档
    const CHECK = ["catalogue", "type", "name", "product", "streaming", "unrestricted",
        "ads", "on-demand", "offline", "shuffle", "smart-shuffle", "streaming-rules"];
    function valuesOf(buf) {
        const vals = {};
        const top = parseFields(buf);
        for (let i = 0; i < top.length; i++) {
            if (top[i].field !== 1 || top[i].wire !== 2) continue;
            const ent = parseFields(top[i].payload);
            let name = null, attr = null;
            for (let j = 0; j < ent.length; j++) {
                if (ent[j].field === 1 && ent[j].wire === 2) name = ascii(ent[j].payload);
                if (ent[j].field === 2 && ent[j].wire === 2) attr = ent[j].payload;
            }
            if (name === null || attr === null) continue;
            const vf = parseFields(attr);
            for (let k = 0; k < vf.length; k++) {
                const f = vf[k];
                if (f.wire === 0) {
                    const n = readVarint(f.raw, readVarint(f.raw, 0)[1])[0];
                    if (f.field === 2) vals[name] = n !== 0;
                    else if (f.field === 3) vals[name] = n;
                } else if (f.field === 4 && f.wire === 2) {
                    vals[name] = ascii(f.payload);
                }
            }
        }
        return vals;
    }

    function rewrite(buf) {
        const chunks = [];
        const seen = {};
        let pos = 0, changed = 0;
        while (pos < buf.length) {
            const start = pos;
            const head = readVarint(buf, pos);
            const tag = head[0];
            let p1 = head[1];
            const field = Math.floor(tag / 8);
            const wire = tag % 8;
            if (wire === 2) {
                const len = readVarint(buf, p1);
                const p2 = len[1];
                const end = p2 + len[0];
                if (end > buf.length) throw new Error("truncated field");
                if (field === 1) {
                    const entry = rewriteEntry(buf.subarray(p2, end), seen);
                    if (entry === null) { changed++; pos = end; continue; }
                    if (entry !== undefined) {
                        chunks.push(new Uint8Array([0x0a].concat(encodeVarint(entry.length))), entry);
                        changed++;
                        pos = end;
                        continue;
                    }
                }
                pos = end;
            } else if (wire === 0) { pos = readVarint(buf, p1)[1]; }
            else if (wire === 1) pos = p1 + 8;
            else if (wire === 5) pos = p1 + 4;
            else throw new Error("unsupported wire type " + wire);
            chunks.push(buf.subarray(start, pos));
        }
        // 服务端没下发但客户端会查的属性，补上
        for (const name in SET_BOOL) {
            if (!seen[name]) {
                const entry = buildEntry(name, SET_BOOL[name]);
                chunks.push(new Uint8Array([0x0a].concat(encodeVarint(entry.length))), entry);
                changed++;
            }
        }
        for (const name in SET_STRING) {
            if (!seen[name]) {
                const entry = buildStringEntry(name, SET_STRING[name]);
                chunks.push(new Uint8Array([0x0a].concat(encodeVarint(entry.length))), entry);
                changed++;
            }
        }
        return { out: concat(chunks), changed: changed };
    }

    let result = {};
    try {
        const status = Number($response.status || $response.statusCode);
        const isQuanX = typeof $task !== "undefined";
        const raw = isQuanX ? $response.bodyBytes : $response.body;
        if (status !== 200) throw new Error("status " + status);
        const src = toU8(raw);
        if (!src || !src.length) throw new Error("non-binary body (check binary-body-mode)");
        const res = rewrite(src);
        const vals = valuesOf(res.out);
        const shown = CHECK.map(function (n) {
            if (!Object.prototype.hasOwnProperty.call(vals, n)) return n + "=?";
            return n + "=" + (typeof vals[n] === "string" ? JSON.stringify(vals[n]) : vals[n]);
        }).join(" ");
        console.log(`[spotify-dnebula] ${src.length} -> ${res.out.length} bytes, ${res.changed} attrs | ${shown}`);
        if (vals.catalogue !== "premium" || vals.type !== "premium") {
            console.log("[spotify-dnebula] WARN catalogue/type 还是 " + vals.catalogue + "/" + vals.type + "，客户端仍会按免费档处理");
        }
        result = isQuanX
            ? { bodyBytes: res.out.buffer.slice(res.out.byteOffset, res.out.byteOffset + res.out.byteLength) }
            : { body: res.out };
    } catch (e) {
        console.log("[spotify-dnebula] passthrough: " + (e && e.message));
        result = {};
    }
    $done(result);
})();
