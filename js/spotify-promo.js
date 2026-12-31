// 2026.12.30 剩下两处 JSON 推广位
// 1) GET /sponsoredplaylist/v1/sponsored —— 赞助歌单（T-Mobile / Credit Karma 之类）
//    {"sponsorships":[{...,"advertiser":"T-Mobile",...}]} -> {"sponsorships":[]}
// 2) GET /vanilla/v1/views/hub2/nft/recommendations-in-free-tier-playlist —— 免费档在歌单页插的
//    "Only available for Spotify Premium Subscribers" 卡片，从 body 里剔掉那一张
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
        let changed = 0;

        if (/\/sponsoredplaylist\/v1\/sponsored/.test(url)) {
            if (Array.isArray(data.sponsorships) && data.sponsorships.length) {
                changed = data.sponsorships.length;
                data.sponsorships = [];
            }
        } else if (/\/vanilla\/v1\/views\/hub2\/nft\/recommendations-in-free-tier-playlist/.test(url)) {
            if (Array.isArray(data.body)) {
                const kept = data.body.filter(function (card) {
                    const text = JSON.stringify([
                        card && card.text,
                        card && card.custom && card.custom.accessibility
                    ]);
                    return !/premium/i.test(text);
                });
                changed = data.body.length - kept.length;
                data.body = kept;
            }
        }

        if (!changed) { $done({}); return; }
        result = { body: JSON.stringify(data) };
        console.log(`[spotify-promo] ${url.split("?")[0]} removed ${changed}`);
    } catch (e) {
        console.log("[spotify-promo] passthrough: " + (e && e.message));
        result = {};
    }
    $done(result);
})();
