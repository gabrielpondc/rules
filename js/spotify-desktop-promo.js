// 2026.12.31 电脑端赞助歌单：GET /sponsoredplaylist/v1/sponsored
// {"sponsorships":[{...,"advertiser":"T-Mobile",...}]} -> {"sponsorships":[]}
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
        if (!data || typeof data !== "object" || !Array.isArray(data.sponsorships) || !data.sponsorships.length) {
            $done({});
            return;
        }
        const removed = data.sponsorships.length;
        data.sponsorships = [];
        result = { body: JSON.stringify(data) };
        console.log(`[spotify-dpromo] ${url.split("?")[0]} removed ${removed}`);
    } catch (e) {
        console.log("[spotify-dpromo] passthrough: " + (e && e.message));
        result = {};
    }
    $done(result);
})();
