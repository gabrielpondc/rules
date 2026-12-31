// 2026.12.30 pendragon FetchMessageList：清掉站内信里的 Premium 内推
// 响应是没被 gRPC 帧包住的 protobuf（content-type 写着 application/grpc，body 是裸 proto）：
//   field 1 (repeated) = ClientMessage，一条一个内推弹窗（标题/正文/按钮/触发 key）
//   field 2 (repeated) = { 1: 状态, 2: "key" }，每个触发 key 的展示状态
// 内推消息里必定带 "Premium" / "upsell" / "pdp:" / "download_button" 这些标记，
// 命中的 field 1 整条丢掉，field 2 里同 key 的状态也一起删掉；其它消息原样保留。
(function () {
    const MARK = /premium|upsell|pdp:|download_button/i;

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

    function asciiText(bytes) {
        let s = "";
        for (let i = 0; i < bytes.length; i += 4096) {
            s += String.fromCharCode.apply(null, bytes.subarray(i, i + 4096));
        }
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

    function rewrite(buf) {
        const chunks = [];
        let pos = 0, dropped = 0, droppedStates = 0;
        while (pos < buf.length) {
            const start = pos;
            const head = readVarint(buf, pos);
            const tag = head[0];
            const p1 = head[1];
            const field = Math.floor(tag / 8);
            const wire = tag % 8;
            if (wire === 2) {
                const len = readVarint(buf, p1);
                const p2 = len[1];
                const end = p2 + len[0];
                if (end > buf.length) throw new Error("truncated field");
                if (field === 1 && MARK.test(asciiText(buf.subarray(p2, end)))) {
                    dropped++;
                    pos = end;
                    continue;
                }
                if (field === 2 && MARK.test(asciiText(buf.subarray(p2, end)))) {
                    droppedStates++;
                    pos = end;
                    continue;
                }
                pos = end;
            } else if (wire === 0) pos = readVarint(buf, p1)[1];
            else if (wire === 1) pos = p1 + 8;
            else if (wire === 5) pos = p1 + 4;
            else throw new Error("unsupported wire type " + wire);
            if (pos > buf.length) throw new Error("truncated field");
            chunks.push(buf.subarray(start, pos));
        }
        return { out: concat(chunks), dropped: dropped, droppedStates: droppedStates };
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
        if (!res.dropped && !res.droppedStates) { $done({}); return; }
        console.log(`[spotify-pendragon] ${src.length} -> ${res.out.length} bytes, drop ${res.dropped} msgs / ${res.droppedStates} states`);
        result = isQuanX
            ? { bodyBytes: res.out.buffer.slice(res.out.byteOffset, res.out.byteOffset + res.out.byteLength) }
            : { body: res.out };
    } catch (e) {
        console.log("[spotify-pendragon] passthrough: " + (e && e.message));
        result = {};
    }
    $done(result);
})();
