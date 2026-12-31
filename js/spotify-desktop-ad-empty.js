// 2026.12.31 电脑端兜底：清空 ad-logic/prefetch 与 ads/v3/ads 返回的广告 pod
// 只动 pod 字段，其余字段(ad_decision_tree 等)原样保留：
//   /ad-logic/prefetch 空形态: {"next_request":"100","fallback_decision":{...},"realtime_decision":{...},"ad_decision_tree":{"stream":["-","#","#"]},"pod":{}}
//   /ads/v3/ads 空形态:      {"pod":{"hpto":[]}} / {"pod":{}}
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
            data.pod = {};
        } else {
            for (let i = 0; i < slots.length; i++) data.pod[slots[i]] = [];
        }
        result = { body: JSON.stringify(data) };
        console.log(`[spotify-dadem] cleared ${slots.join(",")}`);
    } catch (e) {
        console.log("[spotify-dadem] passthrough: " + (e && e.message));
        result = {};
    }
    $done(result);
})();
