// pam-view-service 套餐行改写（2026.12.30）
// 之前这一路用 URL-REGEX REJECT 丢弃响应（只能把 Free 藏起来）。其实响应只是一小段 protobuf：
//   field 3  = "Spotify Free"        （套餐名）
//   field 4  = "#B3B3B3"             （徽标颜色）
//   field 12 = { 1: "查看可用套餐" }   （副标题/按钮）
//   field 16 = bool 1
//   field 18 = "Spotify Free"        （套餐名，另一处）
// 按 wire format 把 "Spotify Free" 换成 "Spotify Premium"，其余字段原样保留。
(function () {
    const FROM = "Spotify Free";
    const TO = "Spotify Premium";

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
            list.push({
                field: field,
                wire: wire,
                tagBytes: buf.subarray(start, p1),
                payload: payload,
                raw: buf.subarray(start, end)
            });
            pos = end;
        }
        return list;
    }

    // 递归处理：字符串 "Spotify Free" 直接替换，嵌套消息继续往下找，解析不了的原样保留
    function walk(buf) {
        const fields = parseFields(buf);
        const chunks = [];
        let changed = 0;
        for (let i = 0; i < fields.length; i++) {
            const f = fields[i];
            if (f.wire !== 2) { chunks.push(f.raw); continue; }
            if (ascii(f.payload) === FROM) {
                const b = toBytes(TO);
                chunks.push(f.tagBytes, new Uint8Array(encodeVarint(b.length)), b);
                changed++;
                continue;
            }
            let nested = null;
            try { nested = walk(f.payload); } catch (e) { nested = null; }
            if (nested && nested.changed > 0) {
                chunks.push(f.tagBytes, new Uint8Array(encodeVarint(nested.out.length)), nested.out);
                changed += nested.changed;
            } else {
                chunks.push(f.raw);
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
        const res = walk(src);
        if (!res.changed) { $done({}); return; }
        console.log(`[spotify-pam] ${src.length} -> ${res.out.length} bytes, ${res.changed} strings`);
        result = isQuanX
            ? { bodyBytes: res.out.buffer.slice(res.out.byteOffset, res.out.byteOffset + res.out.byteLength) }
            : { body: res.out };
    } catch (e) {
        console.log("[spotify-pam] passthrough: " + (e && e.message));
        result = {};
    }
    $done(result);
})();
