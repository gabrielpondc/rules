// 2026.12.30 兜底：清空 ad-logic/prefetch 与 ads/v3/ads 返回的广告 pod
// 免费档启动时仍会请求这两个接口：/ad-logic/prefetch 返回
// {"pod":{"stream":[...]},...}，/ads/v3/ads?slots=preroll 返回 {"pod":{"preroll":[...]}}。
// 属性改写生效后客户端不该再要广告；这里把有内容的 pod 换成服务端本来就会返回的空形态。
(function () {
    let result = {};
    try {
        const url = $request.url;
        const status = Number($response.status || $response.statusCode);
        let body = $response.body;
        if (status !== 200 || !body) { $done({}); return; }
        if (typeof body !== "string") {
            const bytes = new Uint8Array(body);
            let text = "";
            for (let i = 0; i < bytes.length; i += 8192) {
                text += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
            }
            body = text;
        }
        const data = JSON.parse(body);
        if (!data || typeof data !== "object" || !data.pod || typeof data.pod !== "object") {
            $done({});
            return;
        }
        const slots = Object.keys(data.pod);
        if (!slots.length) { $done({}); return; }
        const hasAd = slots.some(function (slot) {
            const value = data.pod[slot];
            return Array.isArray(value) ? value.length > 0 : !!value;
        });
        if (!hasAd) { $done({}); return; }

        if (/\/ad-logic\/prefetch/.test(url)) {
            result = { body: JSON.stringify({
                next_request: data.next_request || "100",
                fallback_decision: data.fallback_decision || { max_length_seconds: 5, max_ads: 0 },
                realtime_decision: data.realtime_decision || { max_length_seconds: 5, max_ads: 0 },
                pod: {}
            }) };
        } else {
            // 服务端自己没广告时返回 {"pod":{"marquee":[]}}，保留 slot 键更贴近原生形态
            const emptyPod = {};
            for (let i = 0; i < slots.length; i++) emptyPod[slots[i]] = [];
            result = { body: JSON.stringify({ pod: emptyPod }) };
        }
        console.log(`[spotify-ad] cleared ${slots.join(",")}`);
    } catch (e) {
        console.log("[spotify-ad] passthrough: " + (e && e.message));
        result = {};
    }
    $done(result);
})();
