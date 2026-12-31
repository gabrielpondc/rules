// 2026.12.31 电脑端 remote-config-resolver/v3/configuration 里的 desktop-ui 广告开关
// 免费档抓包多出这些 desktop-ui 布尔开关（会员档同一份返回里没有）：
//   enableLyricsUpsell(歌词页 upsell) / enableCanvasAds(Canvas 广告) /
//   allowSwitchingBetweenHomeAdsAndHpto / enableEsperantoMigrationLeaderboard /
//   enableLeaderboardCrossOriginIframe / embeddedAdsPrioritizeCanvas /
//   enableEmbeddedAdsCarousel / enableSponsoredPlaylistV2 /
//   enableSponsoredPlaylistV2ScrollCard / enable_ad_feedback_milestone_1
// 新版桌面客户端(131403042)会按 Accept 协商成 protobuf：
//   ResolveResponse{ 1: Configuration{ 1: assignmentId, 2: fetchTimeMillis, 3: repeated AssignedValue } }
//   AssignedValue{ 1: Identifier{ 1: scope, 2: name }, 2: Metadata, 3: BoolValue{ 1: bool } }
// CEF 里的网页请求(UA 带 Chrome)仍然回 JSON，所以这里两种都处理。
(function () {
    const OFF_NAMES = [
        "enableLyricsUpsell",
        "enableCanvasAds",
        "allowSwitchingBetweenHomeAdsAndHpto",
        "enableEsperantoMigrationLeaderboard",
        "enableLeaderboardCrossOriginIframe",
        "embeddedAdsPrioritizeCanvas",
        "enableEmbeddedAdsCarousel",
        "enableSponsoredPlaylistV2",
        "enableSponsoredPlaylistV2ScrollCard",
        "enable_ad_feedback_milestone_1"
    ];
    const OFF = {};
    OFF_NAMES.forEach(function (name) { OFF[name] = true; });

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

    function concat(chunks) {
        let total = 0;
        for (let i = 0; i < chunks.length; i++) total += chunks[i].length;
        const out = new Uint8Array(total);
        let p = 0;
        for (let i = 0; i < chunks.length; i++) { out.set(chunks[i], p); p += chunks[i].length; }
        return out;
    }

    function parseFields(buf) {
        const list = [];
        let pos = 0;
        while (pos < buf.length) {
            const start = pos;
            const head = readVarint(buf, pos);
            const tag = head[0];
            const p1 = head[1];
            const field = Math.floor(tag / 8);
            const wire = tag % 8;
            let end, payload = null;
            if (wire === 0) end = readVarint(buf, p1)[1];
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

    function u8ToString(bytes) {
        if (typeof TextDecoder !== "undefined") {
            try { return new TextDecoder("utf-8").decode(bytes); } catch (e) {}
        }
        let s = "";
        for (let i = 0; i < bytes.length; i += 8192) {
            s += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
        }
        return s;
    }

    function decodeBase64(str) {
        const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        const out = [];
        let acc = 0, bits = 0;
        for (let i = 0; i < str.length; i++) {
            const c = str.charAt(i);
            if (c === "=") break;
            const v = ALPHABET.indexOf(c);
            if (v < 0) continue;
            acc = ((acc << 6) | v) & 0xffffff;
            bits += 6;
            if (bits >= 8) {
                bits -= 8;
                out.push((acc >> bits) & 0xff);
            }
        }
        return new Uint8Array(out);
    }

    function isJsonBytes(bytes) {
        for (let i = 0; i < bytes.length; i++) {
            const b = bytes[i];
            if (b === 32 || b === 9 || b === 10 || b === 13) continue;
            return b === 0x7b; // {
        }
        return false;
    }

    function patchJsonObject(data) {
        const values = data && data.configuration && data.configuration.assignedValues;
        if (!Array.isArray(values)) return [];
        const changed = [];
        for (let i = 0; i < values.length; i++) {
            const item = values[i];
            const pid = item && item.propertyId;
            if (!pid || !OFF[pid.name] || !item.boolValue) continue;
            if (item.boolValue.value !== false) {
                item.boolValue.value = false;
                changed.push(pid.name);
            }
        }
        return changed;
    }

    function rewriteAssignedValue(payload) {
        const fields = parseFields(payload);
        let name = null;
        let boolIndex = -1;
        let hasOtherValue = false;
        for (let i = 0; i < fields.length; i++) {
            const f = fields[i];
            if (f.field === 1 && f.wire === 2) {
                try {
                    const id = parseFields(f.payload);
                    for (let j = 0; j < id.length; j++) {
                        if (id[j].field === 2 && id[j].wire === 2) name = ascii(id[j].payload);
                    }
                } catch (e) {}
            } else if (f.field === 3 && f.wire === 2) {
                boolIndex = i;
            } else if ((f.field === 4 || f.field === 5) && f.wire === 2) {
                hasOtherValue = true;
            }
        }
        if (!name || !OFF[name]) return null;
        let alreadyFalse = false;
        if (boolIndex >= 0) {
            const bf = parseFields(fields[boolIndex].payload);
            if (!bf.length) alreadyFalse = true;
            else if (bf.length === 1 && bf[0].field === 1 && bf[0].wire === 0) {
                const v = fields[boolIndex].payload[1];
                alreadyFalse = (v === 0);
            }
        }
        if (alreadyFalse && !hasOtherValue) return null;
        const parts = [];
        for (let i = 0; i < fields.length; i++) {
            if (fields[i].field === 4 || fields[i].field === 5) continue;
            if (fields[i].field === 3 && fields[i].wire === 2) continue;
            parts.push(fields[i].raw);
        }
        // BoolValue{ value: false } 的规范编码就是空消息 1a 00
        parts.push(new Uint8Array([0x1a, 0x00]));
        return { out: concat(parts), name: name };
    }

    function looksLikeConfiguration(bytes) {
        try {
            const fields = parseFields(bytes);
            for (let i = 0; i < fields.length; i++) {
                if (fields[i].field === 3 && fields[i].wire === 2) return true;
            }
        } catch (e) {}
        return false;
    }

    function rewriteConfiguration(buf) {
        const fields = parseFields(buf);
        const chunks = [];
        const changed = [];
        for (let i = 0; i < fields.length; i++) {
            const f = fields[i];
            if (f.field === 3 && f.wire === 2) {
                const res = rewriteAssignedValue(f.payload);
                if (res) {
                    chunks.push(new Uint8Array([0x1a].concat(encodeVarint(res.out.length))), res.out);
                    changed.push(res.name);
                    continue;
                }
            } else if (f.field === 1 && f.wire === 2 && looksLikeConfiguration(f.payload)) {
                const res = rewriteConfiguration(f.payload);
                if (res.changed.length) {
                    chunks.push(new Uint8Array([0x0a].concat(encodeVarint(res.out.length))), res.out);
                    for (let j = 0; j < res.changed.length; j++) changed.push(res.changed[j]);
                    continue;
                }
            }
            chunks.push(f.raw);
        }
        return { out: concat(chunks), changed: changed };
    }

    let result = {};
    try {
        const status = Number($response.status || $response.statusCode);
        if (status !== 200) { $done({}); return; }
        const isQuanX = typeof $task !== "undefined";
        const raw = isQuanX ? $response.bodyBytes : $response.body;
        if (!raw) { $done({}); return; }

        let text = null;
        let bytes = null;
        if (typeof raw === "string") {
            const trimmed = raw.trim();
            if (trimmed.charAt(0) === "{") text = raw;
            else bytes = decodeBase64(trimmed);
        } else {
            bytes = toU8(raw);
            if (!bytes || !bytes.length) { $done({}); return; }
            if (isJsonBytes(bytes)) text = u8ToString(bytes);
        }

        if (text !== null) {
            const data = JSON.parse(text);
            const changed = patchJsonObject(data);
            if (!changed.length) { $done({}); return; }
            result = { body: JSON.stringify(data) };
            console.log(`[spotify-drc] switched off ${changed.join(",")}`);
        } else {
            const res = rewriteConfiguration(bytes);
            if (!res.changed.length) { $done({}); return; }
            result = isQuanX
                ? { bodyBytes: res.out.buffer.slice(res.out.byteOffset, res.out.byteOffset + res.out.byteLength) }
                : { body: res.out };
            console.log(`[spotify-drc] protobuf switched off ${res.changed.join(",")}`);
        }
    } catch (e) {
        console.log("[spotify-drc] passthrough: " + (e && e.message));
        result = {};
    }
    $done(result);
})();
