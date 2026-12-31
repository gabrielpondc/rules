// 2026.12.31 电脑端 remote-config-resolver/v3/configuration 里的 desktop-ui 广告开关
// 免费档抓包多出这些 desktop-ui 布尔开关（会员档同一份返回里没有）：
//   enableLyricsUpsell(歌词页 upsell) / enableCanvasAds(Canvas 广告) /
//   allowSwitchingBetweenHomeAdsAndHpto / enableEsperantoMigrationLeaderboard /
//   enableLeaderboardCrossOriginIframe / embeddedAdsPrioritizeCanvas /
//   enableEmbeddedAdsCarousel / enableSponsoredPlaylistV2 /
//   enableSponsoredPlaylistV2ScrollCard / enable_ad_feedback_milestone_1
// 其余桌面端开关原样保留。
(function () {
    const OFF = [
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
        const values = data && data.configuration && data.configuration.assignedValues;
        if (!Array.isArray(values)) { $done({}); return; }
        const changed = [];
        for (let i = 0; i < values.length; i++) {
            const item = values[i];
            const pid = item && item.propertyId;
            if (!pid || pid.scope !== "desktop-ui" || OFF.indexOf(pid.name) < 0) continue;
            if (!item.boolValue) continue;
            if (item.boolValue.value !== false) {
                item.boolValue.value = false;
                changed.push(pid.name);
            }
        }
        if (!changed.length) { $done({}); return; }
        result = { body: JSON.stringify(data) };
        console.log(`[spotify-drc] switched off ${changed.join(",")}`);
    } catch (e) {
        console.log("[spotify-drc] passthrough: " + (e && e.message));
        result = {};
    }
    $done(result);
})();
