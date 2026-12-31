// 2026.12.31 电脑端 device-capabilities 改写
// 免费档: license=tft, effective_license=tft, audio_quality=HIGH, supports_hifi{fully_supported:false,user_eligible:false}
// 会员档: license=tft, effective_license=premium, audio_quality=HIFI_24, supports_hifi{true,true}
// 电脑端的档位开关是 effective_license；会员档的 license 同样是 tft，所以不要动 license。
// 音质字段(audio_quality / supports_hifi)不改：改高之后客户端会去要 HIFI 流，服务端不给会播放失败。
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
        if (!data || typeof data !== "object" || !("effective_license" in data)) { $done({}); return; }
        if (data.effective_license === "premium") { $done({}); return; }
        const before = data.effective_license;
        data.effective_license = "premium";
        result = { body: JSON.stringify(data) };
        console.log(`[spotify-dcaps] effective_license ${before} -> premium (${url.split("?")[0]})`);
    } catch (e) {
        console.log("[spotify-dcaps] passthrough: " + (e && e.message));
        result = {};
    }
    $done(result);
})();
