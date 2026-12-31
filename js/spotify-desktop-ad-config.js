// 2026.12.31 电脑端 ads/v2/config：把免费档的广告位清单裁成会员档那份
// 免费档多出 stream / leaderboard / preroll / embedded-npv / embedded-playlist /
// sponsored-playlist / stream-user-actions 这些 slot；会员档只剩 hpto + podcast-*。
// 客户端按这份清单决定要不要去要广告，裁掉之后就不会再发 /ads/v3/ads 的请求。
(function () {
    let result = {};
    try {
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
        if (!data || typeof data !== "object" || Array.isArray(data)) { $done({}); return; }
        const kept = {};
        const dropped = [];
        for (const key of Object.keys(data)) {
            if (key === "hpto" || key.indexOf("podcast-") === 0) kept[key] = data[key];
            else dropped.push(key);
        }
        if (!dropped.length) { $done({}); return; }
        result = { body: JSON.stringify(kept) };
        console.log(`[spotify-dadcfg] dropped ${dropped.join(",")}`);
    } catch (e) {
        console.log("[spotify-dadcfg] passthrough: " + (e && e.message));
        result = {};
    }
    $done(result);
})();
